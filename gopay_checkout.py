#!/usr/bin/env python3
"""
GoPay checkout automation via HTTP.

Loads a browser session JSON (from Chrome extension export) and completes the
ChatGPT Plus GoPay checkout flow through direct API / form-submission calls.
Prompts for phone, OTP, and PIN on stdin when needed.

Usage:
    python gopay_checkout.py session.json [checkout_url]

The session JSON must contain cookie jar entries in Chrome
chrome.cookies.getJSON / export-cookies format.

Dependencies: httpx, beautifulsoup4, lxml
    pip install httpx beautifulsoup4 lxml
"""

from __future__ import annotations

import json
import os
import re
import sys
import time
import uuid
from dataclasses import dataclass, field
from typing import Any, Optional
from urllib.parse import parse_qs, urljoin, urlparse

import httpx
from bs4 import BeautifulSoup

# ---------------------------------------------------------------------------
# Data types
# ---------------------------------------------------------------------------

@dataclass
class Session:
    cookies: list[dict[str, Any]] = field(default_factory=list)
    checkout_url: str = ""
    stripe_pk: str = ""
    client_secret: str = ""
    cs_session_id: str = ""
    snap_token: str = ""
    snap_redirect_url: str = ""
    gopay_token: str = ""
    order_id: str = ""
    linking_token: str = ""
    linking_redirect_url: str = ""
    linking_consent_url: str = ""
    linking_otp_url: str = ""
    linking_pin_url: str = ""
    linking_pay_url: str = ""

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def eprint(*args: Any, **kwargs: Any) -> None:
    kwargs.setdefault("file", sys.stderr)
    print(*args, **kwargs)


def prompt(label: str, secret: bool = False) -> str:
    """Prompt user for input on /dev/tty."""
    import getpass
    if secret:
        return getpass.getpass(f">>> {label}: ")
    if sys.stdin.isatty():
        return input(f">>> {label}: ")
    print(f">>> {label}: ", end="", file=sys.stderr)
    return sys.stdin.readline().strip()


def new_session() -> httpx.Client:
    return httpx.Client(
        verify=True,
        timeout=30.0,
        follow_redirects=True,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/125.0.0.0 Safari/537.36"
            ),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.5",
        },
    )


def load_json(path: str) -> dict[str, Any]:
    with open(path) as f:
        return json.load(f)


def load_cookies_into(client: httpx.Client, data: dict[str, Any], domain_filter: str | None = None) -> None:
    """Import browser cookies (from Chrome JSON export) into the httpx session."""
    entries = data if isinstance(data, list) else data.get("cookies", data.get("cookie", []))
    if isinstance(entries, dict):
        entries = [entries]
    for c in entries:
        if not isinstance(c, dict):
            continue
        domain = c.get("domain", "")
        if domain_filter and domain_filter not in domain:
            continue
        name = c.get("name", "")
        value = c.get("value", "")
        if not name:
            continue
        client.cookies.set(
            name,
            value,
            domain=domain.lstrip("."),
            path=c.get("path", "/"),
        )


def find_in_html(html: str, pattern: str, group: int = 1) -> str | None:
    m = re.search(pattern, html)
    return m.group(group) if m else None


def find_all_in_html(html: str, pattern: str) -> list[str]:
    return re.findall(pattern, html)


def raise_for_status(resp: httpx.Response, context: str = "") -> None:
    try:
        resp.raise_for_status()
    except httpx.HTTPStatusError as e:
        eprint(f"[!] HTTP {resp.status_code} {context}")
        eprint(f"    Body (first 2KB): {resp.text[:2000]}")
        raise


# ---------------------------------------------------------------------------
# Step 0: load session + parse checkout URL
# ---------------------------------------------------------------------------

def load_session_from_json(path: str, checkout_url_arg: str | None = None) -> Session:
    data = load_json(path)
    s = Session()
    s.cookies = data if isinstance(data, list) else data.get("cookies", data.get("cookie", []))
    s.checkout_url = checkout_url_arg or _extract_url(data)
    return s


def _extract_url(data: Any) -> str:
    if isinstance(data, dict):
        for k in ("url", "link", "checkout_url", "checkoutUrl"):
            v = data.get(k, "")
            if isinstance(v, str) and v.startswith("http"):
                return v
        for v in data.values():
            if isinstance(v, str) and v.startswith("http"):
                return v
            if isinstance(v, dict):
                r = _extract_url(v)
                if r:
                    return r
    return ""


# ---------------------------------------------------------------------------
# Step 1: Stripe checkout — fetch page, find client_secret, submit GoPay
# ---------------------------------------------------------------------------

STRIPE_API = "https://api.stripe.com"


def stripe_fetch_checkout_page(client: httpx.Client, url: str) -> str:
    eprint(f"[1] Fetching Stripe checkout page: {url}")
    resp = client.get(url)
    raise_for_status(resp, "fetch checkout page")
    html = resp.text
    s = Session()

    s.cs_session_id = find_in_html(html, r'cs_live_[a-zA-Z0-9_]+(?:_[a-zA-Z0-9_]+)?') or ""
    s.client_secret = find_in_html(html, r'client_secret["\']?\s*[:=]\s*["\']([^"\']+)["\']') or ""
    s.stripe_pk = find_in_html(html, r'pk_live_[a-zA-Z0-9]+') or ""
    s.checkout_url = url

    if not s.client_secret:
        m = re.search(r'(pi_[a-zA-Z0-9]+)_secret_([a-zA-Z0-9]+)', html)
        if m:
            s.client_secret = f"{m.group(1)}_secret_{m.group(2)}"

    eprint(f"    Checkout Session: {s.cs_session_id or '(not found)'}")
    eprint(f"    Client secret: {s.client_secret[:40] if s.client_secret else '(not found)'}...")
    eprint(f"    Stripe PK: {s.stripe_pk or '(not found)'}")
    return html


def stripe_get_payment_intent(client: httpx.Client, s: Session) -> dict[str, Any]:
    if not s.client_secret or not s.stripe_pk:
        eprint("[!] Need client_secret and stripe_pk to query PaymentIntent")
        return {}

    pi_id = s.client_secret.split("_secret_")[0]
    url = f"{STRIPE_API}/v1/payment_intents/{pi_id}"
    auth = s.client_secret

    eprint(f"[1b] Fetching PaymentIntent: {pi_id}")
    resp = client.get(
        url,
        auth=(auth, ""),
        headers={
            "Authorization": f"Bearer {auth}",
            "X-Stripe-Client-User-Agent": '{"lang": "python"}',
        },
    )
    raise_for_status(resp, "get payment intent")
    data = resp.json()
    eprint(f"    Amount: {data.get('amount', '?')} {data.get('currency', '?')}")
    eprint(f"    Status: {data.get('status', '?')}")
    eprint(f"    Payment method types: {data.get('payment_method_types', [])}")
    return data


def stripe_confirm_gopay(client: httpx.Client, s: Session) -> dict[str, Any]:
    """
    Confirm the PaymentIntent with GoPay as payment method.
    Returns the response with next_action / redirect URL.
    """
    if not s.client_secret:
        eprint("[!] No client_secret, cannot confirm")
        return {}

    pi_id = s.client_secret.split("_secret_")[0]
    url = f"{STRIPE_API}/v1/payment_intents/{pi_id}/confirm"

    eprint("[1c] Confirming PaymentIntent with GoPay...")

    payment_method_id = f"pm_{uuid.uuid4().hex[:24]}"

    data = {
        "payment_method": payment_method_id,
        "payment_method_data[type]": "gopay",
        "payment_method_data[billing_details][name]": "Budi Pratama",
        "payment_method_data[billing_details][address][line1]": "Jalan Merpati No. 7",
        "payment_method_data[billing_details][address][city]": "Jakarta",
        "payment_method_data[billing_details][address][country]": "ID",
        "payment_method_data[billing_details][address][postal_code]": "10110",
        "return_url": "https://pay.openai.com/checkout/success",
    }

    resp = client.post(
        url,
        auth=(s.client_secret, ""),
        headers={
            "Authorization": f"Bearer {s.client_secret}",
            "Content-Type": "application/x-www-form-urlencoded",
        },
        data=data,
    )

    if resp.status_code == 200:
        result = resp.json()
        eprint(f"    Status: {result.get('status', '?')}")
        next_action = result.get("next_action", {})
        if next_action.get("type") == "redirect_to_url":
            redirect_url = next_action.get("redirect_to_url", {}).get("url", "")
            s.snap_redirect_url = redirect_url
            eprint(f"    Redirect URL: {redirect_url[:100]}")
        return result
    else:
        eprint(f"[!] Confirm failed: {resp.status_code}")
        eprint(f"    {resp.text[:1000]}")
        return {}


# ---------------------------------------------------------------------------
# Step 2: follow redirect to Midtrans Snap, extract snap_token
# ---------------------------------------------------------------------------

def midtrans_extract_snap(client: httpx.Client, redirect_url: str) -> str:
    eprint(f"[2] Following redirect to Midtrans: {redirect_url[:100]}...")
    resp = client.get(redirect_url)
    raise_for_status(resp, "midtrans redirect")
    html = resp.text

    snap_token = find_in_html(html, r'snapToken["\']?\s*[:=]\s*["\']([^"\']+)["\']') or \
                 find_in_html(html, r'token["\']?\s*[:=]\s*["\']([^"\']+)["\']') or ""
    if not snap_token:
        snap_token = find_in_html(html, r'[?&]token=([a-zA-Z0-9_.-]+)') or ""

    eprint(f"    Snap token: {snap_token or '(not found)'}")
    return html


# ---------------------------------------------------------------------------
# Step 2b: call Midtrans Snap API to get redirect URL
# ---------------------------------------------------------------------------

MIDTRANS_API = "https://app.midtrans.com/snap/v1"


def midtrans_get_redirect_url(client: httpx.Client, snap_token: str) -> str:
    url = f"{MIDTRANS_API}/transactions/{snap_token}/redirect_url"
    eprint(f"[2b] Fetching Midtrans redirect URL...")
    resp = client.get(url)
    if resp.status_code != 200:
        eprint(f"    Midtrans API returned {resp.status_code}, trying parse fallback")
        return ""
    data = resp.json()
    redirect_url = data.get("redirect_url", "")
    eprint(f"    Redirect URL: {redirect_url[:100] if redirect_url else '(none)'}")
    return redirect_url


# ---------------------------------------------------------------------------
# Step 3: GoPay linking - phone submission
# ---------------------------------------------------------------------------

def gopay_linking_page(client: httpx.Client, session: Session, snap_token: str) -> None:
    """
    Midtrans Snap loads GoPay linking in an iframe. We try to find the
    linking URL from the Snap page or call the Snap API to get the GoPay URL.
    """
    linking_url = ""

    # Try the known GoPay linking pattern
    if snap_token:
        linking_url = f"https://app.midtrans.com/snap/v4/v2/gopay-tokenization/linking?token={snap_token}"

    if not linking_url:
        eprint("[!] No linking URL found")
        return

    eprint(f"[3] Fetching GoPay linking page: {linking_url}")
    resp = client.get(linking_url)
    raise_for_status(resp, "gopay linking page")
    html = resp.text

    session.linking_token = snap_token
    session.linking_redirect_url = linking_url

    phone = prompt("Phone number (without 62 prefix, e.g. 83194203092)")
    phone = re.sub(r"\D", "", phone).lstrip("0")

    _gopay_submit_phone(client, session, phone)


def _gopay_submit_phone(client: httpx.Client, session: Session, phone: str) -> None:
    """Submit phone to GoPay linking form and handle redirect."""
    eprint(f"[3b] Submitting phone: {phone}")

    # The phone submission goes to Midtrans Snap backend, which proxies to GoPay
    submit_url = f"https://app.midtrans.com/snap/v4/v2/gopay-tokenization/linking"
    data = {
        "token": session.linking_token,
        "phone": phone,
    }

    resp = client.post(submit_url, data=data)
    raise_for_status(resp, "submit phone")

    final_url = str(resp.url)
    eprint(f"    Final URL: {final_url[:120]}")

    if "consent" in final_url or "hubungkan" in final_url:
        _gopay_consent(client, session, final_url)
    else:
        session.linking_redirect_url = final_url
        eprint("    (unexpected page, saved URL)")


def _gopay_consent(client: httpx.Client, session: Session, consent_url: str) -> None:
    """Handle Hubungkan consent page."""
    eprint(f"[3c] Hubungkan consent page: {consent_url[:100]}...")
    resp = client.get(consent_url)
    raise_for_status(resp, "consent page")

    consent_token = find_in_html(resp.text, r'[?&]token=([a-zA-Z0-9_.-]+)') or ""
    if not consent_token:
        consent_token = find_in_html(resp.text, r'token["\']?\s*[:=]\s*["\']([^"\']+)["\']') or ""

    eprint(f"    Consent token: {consent_token or '(not found)'}")

    consent_api = consent_url.split("?")[0]
    payload = {"token": consent_token, "consent": "true"} if consent_token else {}

    confirm = client.post(consent_api, data=payload)
    raise_for_status(confirm, "consent confirm")
    eprint(f"    Consent result URL: {confirm.url}")

    session.linking_redirect_url = str(confirm.url)

    if "otp" in str(confirm.url).lower():
        _gopay_otp(client, session, str(confirm.url))
    elif "tokenization" in str(confirm.url):
        _gopay_otp(client, session, str(confirm.url))
    else:
        eprint("[!] Unexpected page after consent, trying OTP detection")


# ---------------------------------------------------------------------------
# Step 4: OTP verification
# ---------------------------------------------------------------------------

def _gopay_otp(client: httpx.Client, session: Session, otp_page_url: str) -> None:
    eprint(f"[4] OTP page: {otp_page_url[:100]}...")
    session.linking_otp_url = otp_page_url

    resp = client.get(otp_page_url)
    raise_for_status(resp, "otp page")

    otp = prompt("OTP from WhatsApp", secret=True)
    otp = re.sub(r"\D", "", otp)[:6]
    if len(otp) < 6:
        eprint("[!] OTP must be 6 digits")
        return

    otp_api = otp_page_url.split("?")[0]
    otp_token = find_in_html(resp.text, r'[?&]token=([a-zA-Z0-9_.-]+)') or ""

    data: dict[str, str] = {"otp": otp}
    if otp_token:
        data["token"] = otp_token

    eprint("    Submitting OTP...")
    confirm = client.post(otp_api, data=data)
    raise_for_status(confirm, "otp submit")

    eprint(f"    OTP result URL: {confirm.url}")
    final_url = str(confirm.url)

    if "pin" in final_url.lower() or "verify" in final_url.lower():
        _gopay_pin(client, session, final_url)
    elif "error" in final_url.lower() or "salah" in confirm.text.lower():
        eprint("[!] OTP was incorrect. Try again.")
        _gopay_otp(client, session, otp_page_url)
    else:
        session.linking_redirect_url = final_url
        eprint("    (after OTP, unexpected page)")
        _try_pin_or_pay(client, session, final_url)


# ---------------------------------------------------------------------------
# Step 5: PIN verification
# ---------------------------------------------------------------------------

def _gopay_pin(client: httpx.Client, session: Session, pin_page_url: str) -> None:
    eprint(f"[5] PIN page: {pin_page_url[:100]}...")
    session.linking_pin_url = pin_page_url

    resp = client.get(pin_page_url)
    raise_for_status(resp, "pin page")

    pin = prompt("GoPay PIN", secret=True)
    pin = re.sub(r"\D", "", pin)[:6]
    if len(pin) < 6:
        eprint("[!] PIN must be 6 digits")
        return

    pin_api = pin_page_url.split("?")[0]
    pin_token = find_in_html(resp.text, r'[?&]token=([a-zA-Z0-9_.-]+)') or \
                find_in_html(resp.text, r'token["\']?\s*[:=]\s*["\']([^"\']+)["\']') or ""

    data: dict[str, str] = {"pin": pin}
    if pin_token:
        data["token"] = pin_token

    eprint("    Submitting PIN...")
    confirm = client.post(pin_api, data=data)
    raise_for_status(confirm, "pin submit")

    eprint(f"    PIN result URL: {confirm.url}")
    final_url = str(confirm.url)

    if "pay" in final_url.lower() or "tokenization" in final_url.lower():
        _gopay_pay(client, session, final_url)
    elif "error" in final_url.lower() or "salah" in confirm.text.lower():
        eprint("[!] PIN was incorrect. Try again.")
        _gopay_pin(client, session, pin_page_url)
    else:
        _try_pin_or_pay(client, session, final_url)


# ---------------------------------------------------------------------------
# Step 6: Pay now
# ---------------------------------------------------------------------------

def _gopay_pay(client: httpx.Client, session: Session, pay_url: str) -> None:
    eprint(f"[6] Pay page: {pay_url[:100]}...")
    session.linking_pay_url = pay_url

    resp = client.get(pay_url)
    raise_for_status(resp, "pay page")

    pay_token = find_in_html(resp.text, r'[?&]token=([a-zA-Z0-9_.-]+)') or \
                find_in_html(resp.text, r'[?&]order_id=([a-zA-Z0-9_-]+)') or ""
    eprint(f"    Pay token/order: {pay_token}")

    pay_api = pay_url.split("?")[0]
    data: dict[str, str] = {}
    if pay_token:
        data["token"] = pay_token

    eprint("    Submitting payment...")
    confirm = client.post(pay_api, data=data)
    raise_for_status(confirm, "pay submit")

    eprint(f"    Pay result URL: {confirm.url}")
    eprint(f"    Response: {confirm.text[:500]}")

    if "success" in confirm.text.lower() or "paid" in confirm.text.lower():
        eprint("[✓] Payment succeeded!")
    elif "Failed to proceed" in confirm.text:
        eprint("[!] Payment failed: 'Failed to proceed to GoPay'")
        eprint("    This may be due to insufficient GoPay balance.")
    else:
        eprint("[?] Unknown payment result, check logs above.")


# ---------------------------------------------------------------------------
# Step: try to detect where we are (PIN or Pay)
# ---------------------------------------------------------------------------

def _try_pin_or_pay(client: httpx.Client, session: Session, url: str) -> None:
    if "pin" in url.lower() or "verify" in url.lower():
        _gopay_pin(client, session, url)
    elif "pay" in url.lower():
        _gopay_pay(client, session, url)
    else:
        eprint(f"[!] Don't know how to handle: {url[:100]}")


# ---------------------------------------------------------------------------
# Combined flow
# ---------------------------------------------------------------------------

def run_flow(s: Session, args: Any) -> None:
    client = new_session()
    load_cookies_into(client, s.cookies)

    # Step 1: Stripe checkout
    if not s.checkout_url:
        eprint("[!] No checkout URL in session")
        return
    html = stripe_fetch_checkout_page(client, s.checkout_url)

    # Extract client_secret and stripe_pk from HTML
    if not s.client_secret:
        s.client_secret = find_in_html(html, r'client_secret["\']?\s*[:=]\s*["\']([^"\']+)["\']') or ""
    if not s.stripe_pk:
        s.stripe_pk = find_in_html(html, r'pk_live_[a-zA-Z0-9]+') or ""

    if s.client_secret and args.stripe_confirm:
        result = stripe_confirm_gopay(client, s)
        if s.snap_redirect_url:
            midtrans_extract_snap(client, s.snap_redirect_url)
    elif args.skip_stripe:
        eprint("[*] Skipping Stripe (--skip-stripe)")
        snap_token = prompt("Midtrans snap token")
        if snap_token:
            gopay_linking_page(client, s, snap_token)

    # If we got a snap redirect URL, use it; otherwise try to find GoPay
    if hasattr(s, 'snap_redirect_url') and s.snap_redirect_url:
        gopay_linking_page(client, s, s.snap_token or "")

    eprint("\n[*] Flow complete.")


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def parse_args(argv: list[str]) -> Any:
    import argparse
    p = argparse.ArgumentParser(description="GoPay checkout automation")
    p.add_argument("session_json", help="Browser session JSON file")
    p.add_argument("checkout_url", nargs="?", help="Stripe checkout URL (overrides session)")
    p.add_argument("--skip-stripe", action="store_true", help="Skip Stripe confirmation, start from snap token")
    p.add_argument("--stripe-confirm", action="store_true", help="Attempt Stripe API confirmation (experimental)")
    return p.parse_args(argv[1:])


def main() -> None:
    args = parse_args(sys.argv)

    if not os.path.exists(args.session_json):
        eprint(f"[!] Session file not found: {args.session_json}")
        sys.exit(1)

    s = load_session_from_json(args.session_json, args.checkout_url)
    if not s.checkout_url:
        eprint("[!] No checkout URL in session; provide one as argument")
        sys.exit(1)

    run_flow(s, args)


if __name__ == "__main__":
    main()
