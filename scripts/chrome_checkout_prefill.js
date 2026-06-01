// chrome_checkout_prefill.js
// 先确认/选择 payment method GoPay，再填写账单信息。
// 不自动勾选条款；不自动点击 Subscribe。
(async function run() {
  var DATA = {
    name: 'Indah Permata',
    address1: '37221 W 11th Street',
    city: 'Inesville',
    province: /Nusa Tenggara Timur|East Nusa Tenggara/i,
    country: /^Indonesia$/i,
    postal: '15310',
    phone: '87869604055'
  };

  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  function arr(x) { return Array.prototype.slice.call(x || []); }
  function text(el) {
    return String((el && (
      el.innerText ||
      el.textContent ||
      el.value ||
      el.placeholder ||
      el.getAttribute('aria-label') ||
      el.getAttribute('title') ||
      el.name ||
      el.id
    )) || '').replace(/\s+/g, ' ').trim();
  }
  function visible(el) {
    if (!el) return false;
    var rect = el.getBoundingClientRect();
    var style = getComputedStyle(el);
    return style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      Number(style.opacity) !== 0 &&
      !!(rect.width || rect.height || el.getClientRects().length);
  }
  function ev(el, type) {
    try {
      el.dispatchEvent(/^(pointer|mouse|click)/.test(type)
        ? new MouseEvent(type, { bubbles: true, cancelable: true, view: window, button: 0 })
        : new Event(type, { bubbles: true, cancelable: true }));
    } catch (error) {}
  }
  function click(el) {
    if (!el) return false;
    try { el.scrollIntoView({ block: 'center', inline: 'center' }); } catch (error) {}
    try { el.focus(); } catch (error2) {}
    ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(function (type) { ev(el, type); });
    try { el.click(); } catch (error3) {}
    return true;
  }
  function setVal(el, value) {
    if (!el) return false;
    var proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    var descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
    try {
      descriptor && descriptor.set ? descriptor.set.call(el, value) : (el.value = value);
    } catch (error) {
      el.value = value;
    }
    ev(el, 'input');
    ev(el, 'change');
    return true;
  }
  function banner(message, color) {
    var el = document.getElementById('checkout-helper-status');
    if (!el) {
      el = document.createElement('div');
      el.id = 'checkout-helper-status';
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.style.cssText = 'position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:' +
      (color || '#007aff') + ';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)';
  }
  function mark(el, message) {
    if (!el) return;
    try { el.scrollIntoView({ block: 'center', inline: 'center' }); } catch (error) {}
    el.style.outline = '4px solid #ff3b30';
    el.style.outlineOffset = '4px';
    console.log(message, el);
  }
  function nearestClickable(el) {
    var cur = el;
    while (cur && cur !== document.body) {
      var tag = (cur.tagName || '').toLowerCase();
      var role = cur.getAttribute && cur.getAttribute('role');
      if (tag === 'button' || tag === 'label' || role === 'button' || role === 'radio') return cur;
      cur = cur.parentElement;
    }
    return el;
  }
  function findGoPayRadio() {
    return document.querySelector(
      '#payment-method-accordion-item-title-gopay,' +
      'input[type="radio"][value*="gopay" i],' +
      'input[type="radio"][id*="gopay" i],' +
      'input[type="radio"][name*="gopay" i]'
    );
  }
  function isGoPaySelected() {
    var radio = findGoPayRadio();
    if (radio && radio.checked) return true;
    return arr(document.querySelectorAll('[aria-checked="true"],[aria-selected="true"],.selected,.is-selected,[data-selected="true"]'))
      .some(function (el) { return /\bGoPay\b/i.test(text(el)); });
  }
  function goPayTargets() {
    var out = [];
    function add(el) {
      if (el && visible(el) && out.indexOf(el) === -1) out.push(el);
    }
    var radio = findGoPayRadio();
    add(radio);
    if (radio && radio.id) {
      add(document.querySelector('label[for="' + (window.CSS && CSS.escape ? CSS.escape(radio.id) : radio.id) + '"]'));
    }
    if (radio) add(nearestClickable(radio));
    arr(document.querySelectorAll('button,[role="button"],[role="radio"],label')).forEach(function (el) {
      if (/\bGoPay\b|Pay with GoPay/i.test(text(el))) {
        add(el);
        add(nearestClickable(el));
      }
    });
    return out;
  }
  async function requireGoPaySelected() {
    if (isGoPaySelected()) return true;
    var targets = goPayTargets();
    if (!targets.length) {
      var paymentText = arr(document.querySelectorAll('button,[role="radio"],label,div,span'))
        .filter(visible)
        .map(text)
        .filter(function (value) { return /Card|PayPal|GoPay|payment method/i.test(value); })
        .slice(0, 8)
        .join(' / ');
      var message = '当前 checkout 页面没有 GoPay 选项。截图里是 PayPal 页，多半是第 0 步生成了 US/USD checkout；请重新加载扩展后用第 0 步生成 ID/IDR 链接。' +
        (paymentText ? ' 当前可见支付项：' + paymentText : '');
      banner(message, '#ff3b30');
      return { ok: false, message: message };
    }
    for (var i = 0; i < targets.length; i++) {
      click(targets[i]);
      await sleep(250);
      if (isGoPaySelected()) return true;
    }
    var message2 = '找到了 GoPay 元素，但无法确认 GoPay 已选中，已停止预填以避免填错支付方式。';
    banner(message2, '#ff3b30');
    return { ok: false, message: message2 };
  }
  function findInput(patterns) {
    return arr(document.querySelectorAll('input,textarea')).filter(visible).find(function (el) {
      var haystack = [
        el.id,
        el.name,
        el.placeholder,
        el.autocomplete,
        el.getAttribute('aria-label'),
        text(el)
      ].join(' ');
      return patterns.some(function (pattern) { return pattern.test(haystack); });
    });
  }
  async function fillInput(patterns, value, label) {
    var el = findInput(patterns);
    if (!el) {
      console.warn('未找到字段：' + label);
      return false;
    }
    try { el.scrollIntoView({ block: 'center', inline: 'center' }); } catch (error) {}
    el.focus();
    setVal(el, '');
    await sleep(50);
    setVal(el, value);
    el.blur();
    return true;
  }
  async function selectNative(patterns, optionPattern, label) {
    var select = arr(document.querySelectorAll('select')).filter(visible).find(function (el) {
      var haystack = [el.id, el.name, el.getAttribute('aria-label'), text(el)].join(' ');
      return patterns.some(function (pattern) { return pattern.test(haystack); });
    });
    if (!select) return false;
    var option = arr(select.options).find(function (opt) { return optionPattern.test(opt.textContent || ''); });
    if (!option) {
      console.warn('未找到选项：' + label);
      return false;
    }
    setVal(select, option.value);
    option.selected = true;
    ev(select, 'input');
    ev(select, 'change');
    await sleep(100);
    return true;
  }
  async function selectCustom(patterns, optionPattern, label) {
    var control = arr(document.querySelectorAll(
      'button,[role="combobox"],[aria-haspopup="listbox"],[aria-haspopup="menu"],div'
    )).filter(visible).find(function (el) {
      var haystack = [
        el.id,
        el.getAttribute('aria-label'),
        el.getAttribute('data-testid'),
        text(el)
      ].join(' ');
      return patterns.some(function (pattern) { return pattern.test(haystack); });
    });
    if (!control) return false;
    click(control);
    await sleep(150);
    var option = arr(document.querySelectorAll(
      '[role="option"],[role="menuitem"],li,button,div'
    )).filter(visible).find(function (el) {
      return optionPattern.test(text(el));
    });
    if (!option) {
      console.warn('未找到自定义下拉选项：' + label);
      return false;
    }
    click(option);
    await sleep(100);
    return true;
  }
  async function selectOption(patterns, optionPattern, label) {
    return await selectNative(patterns, optionPattern, label) ||
      await selectCustom(patterns, optionPattern, label);
  }

  var goPay = await requireGoPaySelected();
  if (goPay && goPay.ok === false) return goPay;

  await sleep(400);
  var filled = [];
  if (await fillInput([/billingName|name/i], DATA.name, 'name')) filled.push('name');
  if (await selectOption([/billingCountry|country/i], DATA.country, 'country')) filled.push('country');
  if (await fillInput([/billingAddressLine1|address.?line.?1|address-line1/i], DATA.address1, 'address line 1')) filled.push('address1');
  if (await fillInput([/billingLocality|city|locality/i], DATA.city, 'city')) filled.push('city');
  if (await selectOption([/billingAdministrativeArea|province|state|region/i], DATA.province, 'province')) filled.push('province');
  if (await fillInput([/billingPostalCode|postal|zip/i], DATA.postal, 'postal code')) filled.push('postal');
  var phone = findInput([/phone|mobile|tel|msisdn|nomor|ponsel|telepon|handphone/i]);
  if (phone) setVal(phone, DATA.phone);

  mark(document.querySelector('#termsOfServiceConsentCheckbox,input[name="termsOfServiceConsentCheckbox"]'), '请手动勾选条款');
  mark(arr(document.querySelectorAll('button[type="submit"],button')).filter(function (button) {
    return /subscribe/i.test(text(button));
  })[0], '请手动点击 Subscribe');

  var doneMessage = filled.length
    ? 'GoPay 已确认，已预填字段：' + filled.join(', ') + '。请手动勾选条款并点击 Subscribe。'
    : 'GoPay 已确认，但没有匹配到账单输入框。请检查页面字段是否已变更。';
  banner(doneMessage, filled.length ? '#34c759' : '#ff9500');
  return { ok: !!filled.length, message: doneMessage };
})();
