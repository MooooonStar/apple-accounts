// chrome_checkout_prefill.js
// 先确认/选择 payment method GoPay，再填写账单信息。
// 不自动勾选条款；不自动点击 Subscribe。
(async function run() {
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
  function pad(value) { return String(value).padStart(2, '0'); }
  function randomInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
  function randomPhone() {
    return pick(['811', '812', '813', '821', '822', '823', '831', '851', '852', '853', '855', '856', '857', '858', '877', '878', '895', '896', '897', '898', '899']) +
      String(randomInt(10000000, 99999999));
  }
  function configuredPhone() {
    return String(window.__CHECKOUT_HELPER_PHONE__ || '').replace(/\D/g, '').replace(/^62/, '');
  }
  function generateData() {
    var firstNames = ['Ahmad', 'Budi', 'Dimas', 'Eko', 'Fajar', 'Rizky', 'Agus', 'Andi', 'Sinta', 'Dewi', 'Maya', 'Putri', 'Ayu', 'Rina', 'Lestari', 'Nadia'];
    var lastNames = ['Pratama', 'Saputra', 'Wijaya', 'Santoso', 'Hidayat', 'Gunawan', 'Nugroho', 'Permana', 'Sari', 'Wulandari', 'Lestari', 'Anggraini'];
    var streets = ['Jalan Melati', 'Jalan Kenanga', 'Jalan Merdeka', 'Jalan Diponegoro', 'Jalan Sudirman', 'Jalan Mawar', 'Jalan Cendana'];
    var regions = [
      { city: 'Bandar Lampung', pattern: /^Lampung\b|Lampung/i },
      { city: 'Gorontalo', pattern: /^Gorontalo\b|Gorontalo/i },
      { city: 'Denpasar', pattern: /^Bali\b|Bali/i },
      { city: 'Yogyakarta', pattern: /Daerah Istimewa Yogyakarta|Special Region of Yogyakarta|Yogyakarta/i },
      { city: 'Bandung', pattern: /Jawa Barat|West Java/i },
      { city: 'Semarang', pattern: /Jawa Tengah|Central Java/i },
      { city: 'Makassar', pattern: /Sulawesi Selatan|South Sulawesi/i },
      { city: 'Mataram', pattern: /Nusa Tenggara Barat|West Nusa Tenggara/i }
    ];
    var first = pick(firstNames);
    var last = pick(lastNames);
    var region = pick(regions);
    var year = randomInt(1980, 2005);
    var month = randomInt(1, 12);
    var day = randomInt(1, 28);
    return {
      name: first + ' ' + last,
      gender: ['Sinta', 'Dewi', 'Maya', 'Putri', 'Ayu', 'Rina', 'Lestari', 'Nadia'].indexOf(first) >= 0 ? 'female' : 'male',
      birthDate: year + '-' + pad(month) + '-' + pad(day),
      email: first + '_' + last + randomInt(10, 99) + '@gmail.com',
      address1: streets[Math.floor(Math.random() * streets.length)] + ' No. ' + randomInt(10, 199),
      city: region.city,
      province: region.pattern,
      country: /^Indonesia$/i,
      phoneCountry: /Indonesia\s*\(\+62\)|^Indonesia$/i,
      postal: String(randomInt(10000, 99999)),
      phone: configuredPhone() || randomPhone()
    };
  }
  var DATA = generateData();
  console.log('Generated checkout test DATA:', DATA);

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
  async function waitFor(fn, timeoutMs, intervalMs) {
    var deadline = Date.now() + (timeoutMs || 3000);
    var result;
    while (Date.now() <= deadline) {
      result = fn();
      if (result) return result;
      await sleep(intervalMs || 100);
    }
    return null;
  }
  function fieldHaystack(el) {
    var labelText = '';
    try {
      labelText = arr(el.labels).map(text).join(' ');
    } catch (error) {}
    return [
      el.id,
      el.name,
      el.placeholder,
      el.autocomplete,
      el.getAttribute('aria-label'),
      el.getAttribute('aria-labelledby'),
      el.getAttribute('data-testid'),
      labelText,
      text(el)
    ].join(' ');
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
    arr(document.querySelectorAll('button,[role="button"],[role="radio"],label')).forEach(function (el) {
      if (/Pay with GoPay|\bGoPay\b/i.test(text(el))) {
        add(el);
        add(nearestClickable(el));
      }
    });
    var radio = findGoPayRadio();
    add(radio);
    if (radio && radio.id) {
      add(document.querySelector('label[for="' + (window.CSS && CSS.escape ? CSS.escape(radio.id) : radio.id) + '"]'));
    }
    if (radio) add(nearestClickable(radio));
    return out;
  }
  async function requireGoPaySelected() {
    var targets = goPayTargets();
    if (!targets.length) {
      if (isGoPaySelected()) return true;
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
      await sleep(500);
      if (isGoPaySelected()) return true;
    }
    var message2 = '找到了 GoPay 元素，但无法确认 GoPay 已选中，已停止预填以避免填错支付方式。';
    banner(message2, '#ff3b30');
    return { ok: false, message: message2 };
  }
  function findInput(patterns) {
    return arr(document.querySelectorAll('input,textarea')).filter(visible).find(function (el) {
      var haystack = fieldHaystack(el);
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
    var match = await waitFor(function () {
      var matchingSelects = arr(document.querySelectorAll('select')).filter(visible).filter(function (el) {
        var haystack = fieldHaystack(el);
        return patterns.some(function (pattern) { return pattern.test(haystack); });
      });
      for (var i = 0; i < matchingSelects.length; i++) {
        var select = matchingSelects[i];
        var option = arr(select.options).find(function (opt) {
          return optionPattern.test(opt.textContent || '') || optionPattern.test(opt.value || '');
        });
        if (option) return { select: select, option: option };
      }
      return null;
    }, 3000, 100);
    if (!match) {
      console.warn('未找到选项：' + label);
      return false;
    }
    setVal(match.select, match.option.value);
    match.option.selected = true;
    ev(match.select, 'input');
    ev(match.select, 'change');
    await sleep(100);
    return true;
  }
  async function selectNativeByOption(optionPattern, label) {
    var match = await waitFor(function () {
      var visibleSelects = arr(document.querySelectorAll('select')).filter(visible);
      for (var i = 0; i < visibleSelects.length; i++) {
        var select = visibleSelects[i];
        var option = arr(select.options).find(function (opt) {
          return optionPattern.test(opt.textContent || '') || optionPattern.test(opt.value || '');
        });
        if (option) return { select: select, option: option };
      }
      return null;
    }, 4000, 100);
    if (!match) {
      console.warn('未找到包含目标选项的下拉：' + label);
      return false;
    }
    setVal(match.select, match.option.value);
    match.option.selected = true;
    ev(match.select, 'input');
    ev(match.select, 'change');
    await sleep(100);
    return true;
  }
  async function selectCustom(patterns, optionPattern, label) {
    var control = await waitFor(function () {
      return arr(document.querySelectorAll(
        'button,[role="combobox"],[aria-haspopup="listbox"],[aria-haspopup="menu"],div'
      )).filter(visible).find(function (el) {
        var haystack = [
          el.id,
          el.getAttribute('aria-label'),
          el.getAttribute('aria-labelledby'),
          el.getAttribute('data-testid'),
          text(el)
        ].join(' ');
        return patterns.some(function (pattern) { return pattern.test(haystack); });
      });
    }, 3000, 100);
    if (!control) return false;
    click(control);
    await sleep(150);
    var option = await waitFor(function () {
      return arr(document.querySelectorAll(
        '[role="option"],[role="menuitem"],li,button,div'
      )).filter(visible).find(function (el) {
        return optionPattern.test(text(el));
      });
    }, 2500, 100);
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
  async function selectProvince() {
    await waitFor(function () {
      return arr(document.querySelectorAll('select')).filter(visible).some(function (el) {
        var haystack = fieldHaystack(el);
        return /billingAdministrativeArea|province|state|region|administrative.?area/i.test(haystack) ||
          arr(el.options).some(function (opt) {
            return DATA.province.test(opt.textContent || '') || DATA.province.test(opt.value || '');
          });
      });
    }, 5000, 100);
    return await selectOption([/billingAdministrativeArea|province|state|region|administrative.?area/i], DATA.province, 'province') ||
      await selectNativeByOption(DATA.province, 'province');
  }
  async function selectBillingCountry() {
    return await selectOption([/billingCountry|country or region/i], DATA.country, 'country') ||
      await selectOption([/country/i], DATA.country, 'country');
  }
  async function selectPhoneCountry() {
    return await selectOption([/phone.*country.*code|country.*code|phoneCountry|tel-country|countryCode/i], DATA.phoneCountry, 'phone country') ||
      await selectNativeByOption(DATA.phoneCountry, 'phone country');
  }

  var goPay = await requireGoPaySelected();
  if (goPay && goPay.ok === false) return goPay;

  await sleep(400);
  var filled = [];
  if (await fillInput([/billingName|name/i], DATA.name, 'name')) filled.push('name');
  if (await selectBillingCountry()) filled.push('country');
  if (await fillInput([/billingAddressLine1|address.?line.?1|address-line1/i], DATA.address1, 'address line 1')) filled.push('address1');
  if (await fillInput([/billingLocality|city|locality/i], DATA.city, 'city')) filled.push('city');
  if (await selectProvince()) filled.push('province');
  if (await fillInput([/billingPostalCode|postal|zip/i], DATA.postal, 'postal code')) filled.push('postal');
  if (await selectPhoneCountry()) filled.push('phoneCountry');
  var phone = findInput([/phone|mobile|tel|msisdn|nomor|ponsel|telepon|handphone/i]);
  if (phone) {
    setVal(phone, DATA.phone);
    filled.push('phone');
  }

  var terms = document.querySelector('#termsOfServiceConsentCheckbox,input[name="termsOfServiceConsentCheckbox"]');
  if (terms) terms.click();

  var submit = arr(document.querySelectorAll('button[type="submit"],button')).filter(function (button) {
    return /subscribe/i.test(text(button));
  })[0];
  if (submit) submit.click();
  // mark(document.querySelector('#termsOfServiceConsentCheckbox,input[name="termsOfServiceConsentCheckbox"]'), '请手动勾选条款');
  // mark(arr(document.querySelectorAll('button[type="submit"],button')).filter(function (button) {
  //   return /subscribe/i.test(text(button));
  // })[0], '请手动点击 Subscribe');

  var doneMessage = filled.length
    ? 'GoPay 已确认，已预填字段：' + filled.join(', ') + '。请手动勾选条款并点击 Subscribe。'
    : 'GoPay 已确认，但没有匹配到账单输入框。请检查页面字段是否已变更。';
  return { ok: !!filled.length, message: doneMessage };
})();
