# Agent Instructions

## JavaScript Page Automation

- When changing any JavaScript script that interacts with a web page, inspect the real page first. Do not rely only on local code, guessed field names, screenshots, or prior page layouts.
- Before editing selectors, autofill behavior, click behavior, waits, or page-state checks, open the actual URL or app screen provided by the user and read the live DOM/accessibility tree for relevant visible elements such as `input`, `select`, `button`, radio, checkbox, iframe, custom combobox, modal, toast, and navigation elements.
- Base selectors on fields observed on the real page. Record the concrete field names, ids, aria labels, values, and option text that the script depends on.
- For country-dependent fields, verify the dynamic behavior on the real page. Example: select `billingCountry = ID / Indonesia` first, then confirm whether `billingAdministrativeArea` / `Province` appears before adding province-selection logic.
- For later page steps, try to safely prefill known information and locate the next relevant action button. Scroll to it, focus it, and visibly highlight it so the user can continue manually.
- Do not click final, destructive, purchase, payment, subscription, delete, submit, or irreversible controls while inspecting the page unless the user explicitly asks for it. It is fine to interact with non-final form controls when needed to verify selectors and dynamic rendering.
- By default, do not auto-click continuation, confirmation, payment, subscription, linking, or final action buttons after prefilling. Find and highlight the button, then leave the actual click to the human user.
- After editing automation scripts, run a syntax check such as `node --check scripts/<file>.js`.
