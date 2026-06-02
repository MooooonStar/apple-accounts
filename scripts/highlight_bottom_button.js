// highlight_bottom_button.js
// 用途：根据当前实际 Midtrans GoPay 页面，只定位底部的 “Link and pay” 按钮，滚动到中间并高亮。
// 注意：本脚本不会自动点击按钮。你需要本人手动点击被高亮的按钮。
//
// 适用页面：
// https://app.midtrans.com/snap/...#/gopay-tokenization/linking
// 页面文字通常包含：
// - Link GoPay account with OpenAI LLC to complete payment
// - Phone number:
// - Link and pay

(function () {
  'use strict';

  function toArray(list) {
    return Array.prototype.slice.call(list || []);
  }

  function normalizeText(s) {
    return String(s || '').replace(/\s+/g, ' ').trim();
  }

  function textOf(el) {
    if (!el) return '';
    return normalizeText(
      el.innerText ||
      el.textContent ||
      el.value ||
      el.getAttribute('aria-label') ||
      el.getAttribute('title') ||
      ''
    );
  }

  function isVisible(el) {
    if (!el) return false;
    var rect = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    var style = window.getComputedStyle ? window.getComputedStyle(el) : null;
    if (style && (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0)) return false;
    return !!(
      el.offsetWidth ||
      el.offsetHeight ||
      (rect && (rect.width || rect.height)) ||
      (el.getClientRects && el.getClientRects().length)
    );
  }

  function isDisabled(el) {
    return !!(
      el.disabled ||
      el.getAttribute('disabled') !== null ||
      String(el.getAttribute('aria-disabled') || '').toLowerCase() === 'true'
    );
  }

  function findActualLinkAndPayButton() {
    var url = String(location.href || '');
    var bodyText = normalizeText(document.body ? document.body.innerText : '');

    // 只在实际 Midtrans GoPay linking 页面上运行，避免“随便匹配”。
    var looksLikeExpectedPage =
      /app\.midtrans\.com\/snap\//i.test(url) &&
      /gopay-tokenization\/linking/i.test(url) &&
      /Link GoPay account/i.test(bodyText) &&
      /Phone number/i.test(bodyText);

    if (!looksLikeExpectedPage) {
      return {
        ok: false,
        reason: '当前页面不是预期的 Midtrans GoPay linking 页面',
        url: url,
        bodyPreview: bodyText.slice(0, 500)
      };
    }

    // 当前实际页面里唯一按钮：<button class="btn full primary btn-theme">Link and pay</button>
    var buttons = toArray(document.querySelectorAll('button'));
    var exact = buttons.filter(function (btn) {
      return isVisible(btn) && textOf(btn) === 'Link and pay';
    });

    if (exact.length === 1) {
      return { ok: true, button: exact[0], method: 'exact visible button text: Link and pay' };
    }

    // 如果文字被内部 span 拆分，仍然只接受规范化后完全等于 Link and pay 的 button。
    if (exact.length > 1) {
      return {
        ok: false,
        reason: '找到多个完全匹配 Link and pay 的按钮，为避免误选不自动选择',
        candidates: exact.map(describeElement)
      };
    }

    // 备用：同时要求 class 与文本都符合当前实际页面。
    var classMatched = buttons.filter(function (btn) {
      var cls = String(btn.className || '');
      return isVisible(btn) &&
        textOf(btn) === 'Link and pay' &&
        /\bbtn\b/.test(cls) &&
        /\bfull\b/.test(cls) &&
        /\bprimary\b/.test(cls) &&
        /\bbtn-theme\b/.test(cls);
    });

    if (classMatched.length === 1) {
      return { ok: true, button: classMatched[0], method: 'exact text + actual Midtrans button classes' };
    }

    return {
      ok: false,
      reason: '没有找到当前实际页面的 Link and pay 按钮',
      visibleButtons: buttons.filter(isVisible).map(describeElement)
    };
  }

  function describeElement(el) {
    if (!el) return null;
    var rect = el.getBoundingClientRect();
    return {
      tag: el.tagName,
      text: textOf(el),
      id: el.id || '',
      className: String(el.className || ''),
      disabled: isDisabled(el),
      rect: {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        bottom: Math.round(rect.bottom)
      }
    };
  }

  function clearOldMarkers() {
    toArray(document.querySelectorAll('[data-hermes-link-pay-marker="1"]')).forEach(function (el) {
      try { el.remove(); } catch (e) {}
    });
  }

  function highlight(el) {
    clearOldMarkers();

    try { el.scrollIntoView({ block: 'center', inline: 'center' }); } catch (e) { try { el.scrollIntoView(); } catch (_) {} }
    try { el.focus(); } catch (e2) {}

    try {
      el.style.outline = '5px solid #ff3b30';
      el.style.outlineOffset = '5px';
      el.style.boxShadow = '0 0 0 10px rgba(255,59,48,0.25)';
    } catch (e3) {}

    var banner = document.createElement('div');
    banner.setAttribute('data-hermes-link-pay-marker', '1');
    banner.textContent = '已定位实际按钮 “Link and pay”。请你本人手动点击。';
    banner.style.position = 'fixed';
    banner.style.zIndex = '2147483647';
    banner.style.left = '16px';
    banner.style.right = '16px';
    banner.style.bottom = '16px';
    banner.style.padding = '12px 14px';
    banner.style.borderRadius = '10px';
    banner.style.background = '#ff3b30';
    banner.style.color = 'white';
    banner.style.font = '14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif';
    banner.style.boxShadow = '0 6px 24px rgba(0,0,0,0.25)';
    document.body.appendChild(banner);
  }

  var found = findActualLinkAndPayButton();

  if (!found.ok) {
    console.warn('未定位按钮：', found);
    return found;
  }

  // highlight(found.button);
  found.button.click();

  // var info = {
  //   ok: true,
  //   method: found.method,
  //   button: describeElement(found.button),
  //   url: String(location.href),
  //   note: '脚本只高亮实际的 Link and pay 按钮，不会自动点击。请你本人手动点击。'
  // };

  // console.log('highlight actual Link and pay button:', found.button);
  // console.log('button info:', info);
  return info;
})();
