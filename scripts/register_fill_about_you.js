(function run() {
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
  function randomName() {
    return pick(['Alex', 'Jordan', 'Morgan', 'Riley', 'Casey', 'Avery', 'Quinn', 'Hayden', 'Parker', 'Reese']) +
      ' ' + pick(['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Wilson', 'Taylor']);
  }
  function randomAge() { return Math.floor(Math.random() * 40) + 18; }
  function arr(x) { return Array.prototype.slice.call(x || []); }
  function vis(el) {
    if (!el) return false;
    try {
      var r = el.getBoundingClientRect(), s = getComputedStyle(el);
      return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity !== 0 && !!(r.width || r.height || el.getClientRects().length);
    } catch (e) { return false; }
  }
  function text(el) {
    return String(el && (el.innerText || el.textContent || el.value || el.placeholder || el.getAttribute('aria-label') || el.getAttribute('title') || el.name || el.id) || '').replace(/\s+/g, ' ').trim();
  }
  function fieldText(el) {
    var labels = '';
    try { labels = arr(el.labels).map(text).join(' '); } catch (e) {}
    return [el.type, el.name, el.id, el.placeholder, el.autocomplete, el.getAttribute('aria-label') || '', labels].join(' ').toLowerCase();
  }
  function setVal(el, value) {
    if (!el) return false;
    var p = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    var d = Object.getOwnPropertyDescriptor(p, 'value');
    try { el.focus(); } catch (e) {}
    try { d && d.set ? d.set.call(el, value) : el.value = value; } catch (e2) { el.value = value; }
    try { el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value })); } catch (e3) { el.dispatchEvent(new Event('input', { bubbles: true })); }
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
    return true;
  }
  function click(el) {
    if (!el) return false;
    try { el.scrollIntoView({ block: 'center', inline: 'center' }); } catch (e) {}
    try { el.focus(); } catch (e2) {}
    try { el.click(); } catch (e3) {}
    return true;
  }

  if (!/auth\.openai\.com\/about-you/i.test(location.href)) {
    return { ok: false, message: 'Not about-you page: ' + location.href };
  }

  var inputs = arr(document.querySelectorAll('input')).filter(function (el) {
    return vis(el) && !el.disabled && !el.readOnly && el.type !== 'hidden';
  });
  var nameInput = inputs.find(function (el) { return /(^|\b)name\b|full.?name|display.?name|全名|姓名|名字/.test(fieldText(el)); }) ||
    inputs.find(function (el) { return el.type === 'text' && !/age|年龄|code|otp|verify|验证码/i.test(fieldText(el)); });
  var ageInput = inputs.find(function (el) { return /(^|\b)age\b|年龄/.test(fieldText(el)); }) ||
    inputs.find(function (el) { return el.type === 'number' || el.inputMode === 'numeric'; });

  var name = String(window.__REGISTER_NAME__ || '').trim() || randomName();
  var age = String(window.__REGISTER_AGE__ || '').replace(/\D/g, '') || String(randomAge());

  if (nameInput && !nameInput.value) setVal(nameInput, name);
  if (ageInput && !ageInput.value) setVal(ageInput, age);

  if (!nameInput || !ageInput) {
    window.__HERMES_PAGE_STATE__ = 'reg_name_waiting';
    return { ok: false, message: 'Missing about-you fields: name=' + !!nameInput + ', age=' + !!ageInput };
  }
  if (!nameInput.value || !ageInput.value) {
    window.__HERMES_PAGE_STATE__ = 'reg_name_waiting';
    return { ok: false, message: 'About-you fields still empty' };
  }

  window.__HERMES_PAGE_STATE__ = 'reg_name_ready';
  var buttons = arr(document.querySelectorAll('button')).filter(vis);
  var submit = buttons.find(function (button) { return /完成帐户创建|完成账户创建|Create account|Finish|Continue|继续/i.test(text(button)); }) ||
    document.querySelector('button[type="submit"]');
  if (submit) {
    setTimeout(function () { click(submit); }, 300);
    return { ok: true, message: 'About you filled: ' + name + ', ' + age };
  }
  return { ok: true, message: 'About you filled, submit button not found: ' + name + ', ' + age };
})();
