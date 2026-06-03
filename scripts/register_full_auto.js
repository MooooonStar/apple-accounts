(function run() {
  var email = String(window.__REGISTER_EMAIL__ || '').trim();
  if (!email) return { ok: false, message: 'No email configured' };

  var STATE = window.__HERMES_AUTO_STATE__ || 'init';
  if (STATE === 'done') return { ok: true, message: 'Already completed' };

  function status(msg) {
    var el = document.getElementById('hermes-register-status');
    if (el && el.parentNode) el.parentNode.removeChild(el);
    try { console.log('[register_full_auto] ' + msg); } catch (e) {}
  }

  function setVal(el, v) {
    if (!el) return;
    var p = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    var d = Object.getOwnPropertyDescriptor(p, 'value');
    el.focus();
    try { d && d.set ? d.set.call(el, v) : el.value = v; } catch (e) { el.value = v; }
    try { el.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: v, bubbles: true, composed: true })); } catch (e) { el.dispatchEvent(new Event('input', { bubbles: true })); }
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  function vis(el) {
    if (!el) return false;
    try { var r = el.getBoundingClientRect(), s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity !== 0 && !!(r.width || r.height || el.getClientRects().length); } catch (e) { return false; }
  }

  function randomName() {
    var first = ['Alex', 'Jordan', 'Morgan', 'Riley', 'Casey', 'Avery', 'Quinn', 'Hayden', 'Parker', 'Reese', 'Skyler', 'Sage', 'Rowan', 'Drew', 'Finley', 'Harper', 'Emerson', 'Blake', 'Cameron', 'Dakota'];
    var last = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Wilson', 'Taylor', 'Anderson', 'Thomas', 'Jackson', 'White', 'Harris', 'Martin', 'Thompson', 'Moore', 'Clark', 'Lewis'];
    return first[Math.floor(Math.random() * first.length)] + ' ' + last[Math.floor(Math.random() * last.length)];
  }

  function randomAge() { return Math.floor(Math.random() * 40) + 18; }
  function randomBirthdate() {
    var year = Math.floor(Math.random() * 25) + 1980;
    var month = Math.floor(Math.random() * 12) + 1;
    var day = Math.floor(Math.random() * 28) + 1;
    return {
      year: String(year),
      month: String(month),
      monthPadded: String(month).padStart(2, '0'),
      day: String(day),
      dayPadded: String(day).padStart(2, '0'),
      iso: year + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0')
    };
  }

  var name = window.__REGISTER_NAME__ || randomName();
  var age = window.__REGISTER_AGE__ || randomAge();
  var birthdate = window.__REGISTER_BIRTHDATE__ || randomBirthdate();
  var verifyCode = window.__REGISTER_VERIFY_CODE__ || '';

  function findContinueBtn() {
    var btn = document.querySelector('button[type="submit"]');
    if (btn) return btn;
    var buttons = document.querySelectorAll('button');
    var exact = null, any = null;
    for (var i = 0; i < buttons.length; i++) {
      var t = (buttons[i].textContent || '').trim();
      if (t === '继续' || t === 'Continue') { exact = buttons[i]; break; }
      if (/继续|Continue/i.test(t) && !any) any = buttons[i];
    }
    return exact || any;
  }

  function findSignupBtn() {
    var buttons = document.querySelectorAll('button, [role="button"]');
    var exact = null, any = null;
    for (var i = 0; i < buttons.length; i++) {
      if (!vis(buttons[i]) || buttons[i].disabled) continue;
      var t = (buttons[i].textContent || '').trim();
      if (t === '免费注册' || t === 'Sign up' || t === '注册') { exact = buttons[i]; break; }
      if (/免费注册|Sign up/i.test(t) && !any) any = buttons[i];
    }
    return exact || any;
  }

  function findAuthDialog() {
    var dialogs = document.querySelectorAll('[role="dialog"]');
    for (var i = 0; i < dialogs.length; i++) {
      var text = dialogs[i].textContent || '';
      if (dialogs[i].querySelector('input[type="email"]') || /登录或注册|Log in or sign up|Sign up|注册/i.test(text)) {
        return dialogs[i];
      }
    }
    return null;
  }

  function visibleButtons(root) {
    return Array.prototype.slice.call((root || document).querySelectorAll('button,[role="button"]')).filter(function (button) {
      return vis(button) && !button.disabled && button.getAttribute('aria-disabled') !== 'true';
    });
  }

  function clickOnboardingButton(root) {
    var buttons = visibleButtons(root);
    var patterns = [
      { re: /^(跳过|Skip)$/i, message: 'Skipped onboarding' },
      { re: /跳过|Skip/i, message: 'Skipped onboarding' },
      { re: /^(继续|Continue|下一步|Next)$/i, message: 'Continued onboarding' },
      { re: /^(好的|开始|Let.*go|Get.*started|Start)$/i, message: 'Started onboarding' },
      { re: /继续|Continue|下一步|Next|好的|开始|Let.*go|Get.*started|Start/i, message: 'Clicked onboarding action' }
    ];
    for (var p = 0; p < patterns.length; p++) {
      for (var i = 0; i < buttons.length; i++) {
        var text = (buttons[i].textContent || '').trim();
        if (patterns[p].re.test(text)) {
          try { buttons[i].scrollIntoView({ block: 'center', inline: 'center' }); } catch (e) {}
          buttons[i].click();
          return { ok: true, message: patterns[p].message + ': ' + text };
        }
      }
    }
    return null;
  }

  function stepLogin() {
    var emailInput = document.querySelector('input[type="email"]');
    if (emailInput && !emailInput.value) {
      setVal(emailInput, email);
      status('邮箱已填入: ' + email, '#007aff');
      setTimeout(function () { var btn = findContinueBtn(); if (btn) { btn.click(); status('已点击继续', '#34c759'); } }, 500);
      return { ok: true, message: 'Email filled, continuing...' };
    }
    if (emailInput && emailInput.value) {
      var btn = findContinueBtn();
      if (btn) { btn.click(); return { ok: true, message: 'Clicked continue' }; }
    }
    return { ok: false, message: 'No email input found' };
  }

  function stepVerify() {
    if (!verifyCode) {
      window.__HERMES_PAGE_STATE__ = 'reg_verify_waiting';
      status('等待验证码...', '#ff9f00');
      return { ok: false, message: 'Verification code needed' };
    }
    var inputs = Array.prototype.slice.call(document.querySelectorAll('input')).filter(vis).filter(function (el) { return !el.disabled && !el.readOnly && el.type !== 'hidden'; });
    var codeInput = null;
    for (var i = 0; i < inputs.length; i++) {
      var h = [inputs[i].name, inputs[i].id, inputs[i].placeholder, inputs[i].getAttribute('aria-label') || '', inputs[i].autocomplete].join(' ').toLowerCase();
      if (/code|otp|verify|验证码|confirmation/i.test(h) && inputs[i].type !== 'email') { codeInput = inputs[i]; break; }
    }
    if (codeInput && !codeInput.value) {
      setVal(codeInput, verifyCode);
      status('验证码已填入', '#34c759');
      setTimeout(function () { var btn = findContinueBtn(); if (btn) btn.click(); }, 500);
      window.__HERMES_PAGE_STATE__ = 'reg_verify_ready';
      return { ok: true, message: 'Verification code filled' };
    }
    var digits = inputs.filter(function (el) {
      var ml = parseInt(el.getAttribute('maxlength'), 10) || el.maxLength || 0;
      var sz = parseInt(el.getAttribute('size'), 10) || 0;
      return (ml === 1 || sz === 1) && !el.value;
    }).sort(function (a, b) { var ar = a.getBoundingClientRect(), br = b.getBoundingClientRect(); return ar.left - br.left || ar.top - br.top; });
    if (digits.length >= 4) {
      for (var k = 0; k < digits.length && k < verifyCode.length; k++) { setVal(digits[k], verifyCode.charAt(k)); }
      status('验证码已填入', '#34c759');
      return { ok: true, message: 'Verification digits filled' };
    }
    window.__HERMES_PAGE_STATE__ = 'reg_verify_waiting';
    status('等待验证码...', '#ff9f00');
    return { ok: false, message: 'Waiting for verification code input' };
  }

  function stepAboutYou() {
    window.__HERMES_PAGE_STATE__ = 'reg_name_waiting';
    function fieldText(el) {
      var labelText = '';
      try { labelText = Array.prototype.slice.call(el.labels || []).map(function (label) { return label.textContent || ''; }).join(' '); } catch (e) {}
      return [el.type, el.name, el.id, el.placeholder, el.autocomplete, el.getAttribute('aria-label') || '', labelText].join(' ').toLowerCase();
    }
    function inputs() {
      return Array.prototype.slice.call(document.querySelectorAll('input,select')).filter(function (el) {
        return vis(el) && !el.disabled && !el.readOnly && el.type !== 'hidden';
      });
    }
    function findField(patterns) {
      var list = inputs();
      for (var i = 0; i < list.length; i++) {
        var h = fieldText(list[i]);
        for (var j = 0; j < patterns.length; j++) {
          if (patterns[j].test(h)) return list[i];
        }
      }
      return null;
    }
    function selectVal(el, valuePatterns) {
      if (!el || !(el instanceof HTMLSelectElement)) return false;
      for (var i = 0; i < el.options.length; i++) {
        var opt = el.options[i];
        var value = String(opt.value || '');
        var text = String(opt.textContent || '');
        for (var j = 0; j < valuePatterns.length; j++) {
          if (valuePatterns[j].test(value) || valuePatterns[j].test(text)) {
            setVal(el, opt.value);
            opt.selected = true;
            return true;
          }
        }
      }
      return false;
    }

    var nameInput = findField([/name|full.?name|display.?name|姓名|名字/]);
    if (!nameInput) {
      var allInputs = document.querySelectorAll('input');
      for (var i = 0; i < allInputs.length; i++) {
        var el = allInputs[i];
        if (el.type === 'text' && vis(el) && !el.disabled && !el.value && !/day|month|year|birth|date|dob/i.test(fieldText(el))) { nameInput = el; break; }
      }
    }
    if (nameInput && !nameInput.value) setVal(nameInput, name);

    var ageInput = findField([/\bage\b|年龄/]);
    var birthdayInput = findField([/birth|birthday|birthdate|date.?of.?birth|dob|出生|生日/]);
    var monthField = findField([/month|birth.*month|月份|月/]);
    var dayField = findField([/day|birth.*day|日期|日/]);
    var yearField = findField([/year|birth.*year|年份|年/]);

    if (ageInput && ageInput !== nameInput && !ageInput.value) setVal(ageInput, String(age));
    if (birthdayInput && birthdayInput !== nameInput && !birthdayInput.value) setVal(birthdayInput, birthdate.iso);
    if (monthField && monthField !== nameInput && monthField !== birthdayInput && !monthField.value) {
      if (monthField instanceof HTMLSelectElement) selectVal(monthField, [new RegExp('^' + birthdate.month + '$'), new RegExp('^' + birthdate.monthPadded + '$'), new RegExp(birthdate.monthPadded)]);
      else setVal(monthField, birthdate.monthPadded);
    }
    if (dayField && dayField !== nameInput && dayField !== birthdayInput && !dayField.value) {
      if (dayField instanceof HTMLSelectElement) selectVal(dayField, [new RegExp('^' + birthdate.day + '$'), new RegExp('^' + birthdate.dayPadded + '$'), new RegExp(birthdate.dayPadded)]);
      else setVal(dayField, birthdate.dayPadded);
    }
    if (yearField && yearField !== nameInput && yearField !== birthdayInput && !yearField.value) {
      if (yearField instanceof HTMLSelectElement) selectVal(yearField, [new RegExp('^' + birthdate.year + '$')]);
      else setVal(yearField, birthdate.year);
    }

    var visibleEmptyRequired = inputs().filter(function (el) {
      if (el === nameInput || el === ageInput || el === birthdayInput || el === monthField || el === dayField || el === yearField) return false;
      var h = fieldText(el);
      return /birth|birthday|birthdate|date.?of.?birth|dob|month|day|year|\bage\b|出生|生日|月份|日期|年份|年龄/.test(h) && !el.value;
    });

    if ((!nameInput || nameInput.value) && (!ageInput || ageInput.value) && visibleEmptyRequired.length === 0) {
      var btn = findContinueBtn();
      if (!btn) {
        var buttons = document.querySelectorAll('button');
        for (var i = 0; i < buttons.length; i++) {
          if (/完成|Done|提交|Submit/i.test(buttons[i].textContent)) { btn = buttons[i]; break; }
        }
      }
      if (btn) { setTimeout(function () { btn.click(); }, 500); }
      window.__HERMES_PAGE_STATE__ = 'reg_name_ready';
      status('个人信息已填写: ' + name + ', ' + age, '#34c759');
      return { ok: true, message: 'About you filled: ' + name + ', ' + age };
    }
    return { ok: false, message: 'Waiting for about-you form' };
  }

  function stepOnboarding() {
    var dialog = findAuthDialog() || document.querySelector('[role="dialog"]');
    if (!dialog) {
      var pageAction = clickOnboardingButton(document);
      if (pageAction) return pageAction;
      window.__HERMES_AUTO_STATE__ = 'done';
      window.__HERMES_PAGE_STATE__ = '';
      return { ok: true, message: 'Registration complete!' };
    }

    var heading = dialog.querySelector('h1, h2, h3, [class*="heading"]');
    var headingText = heading ? (heading.textContent || '').trim() : '';
    var buttons = visibleButtons(dialog);

    if (/what.*bring.*you|促使|为什么.*使用/i.test(headingText)) {
      for (var i = 0; i < buttons.length; i++) {
        if (/跳过|Skip/i.test(buttons[i].textContent)) { buttons[i].click(); return { ok: true, message: 'Skipped purpose dialog' }; }
      }
    }

    if (/有问题|question|ask/i.test(headingText)) {
      for (var i = 0; i < buttons.length; i++) {
        if (/跳过|Skip/i.test(buttons[i].textContent)) { buttons[i].click(); return { ok: true, message: 'Skipped tour' }; }
      }
    }
    if (/准备就绪|ready|all set/i.test(headingText)) {
      for (var i = 0; i < buttons.length; i++) {
        if (/继续|Continue/i.test(buttons[i].textContent)) { buttons[i].click(); return { ok: true, message: 'Confirmed ready' }; }
      }
    }
    if (/好的|开始|let.*go|get.*started/i.test(headingText) || /入门技巧/i.test(document.body.innerText)) {
      for (var i = 0; i < buttons.length; i++) {
        if (/好的|开始|Let.*go|Get.*started/i.test(buttons[i].textContent)) { buttons[i].click(); return { ok: true, message: 'Started' }; }
      }
    }
    var dialogAction = clickOnboardingButton(dialog);
    if (dialogAction) return dialogAction;

    return { ok: false, message: 'Unknown dialog: ' + headingText };
  }

  var url = location.href;

  if (/chatgpt\.com\/auth\/login/.test(url) || /chat\.openai\.com\/auth\/login/.test(url)) {
    return stepLogin();
  }
  if (/auth\.openai\.com\/email-verification/.test(url)) {
    return stepVerify();
  }
  if (/auth\.openai\.com\/about-you/.test(url)) {
    return stepAboutYou();
  }
  if (/chatgpt\.com/.test(url) || /chat\.openai\.com/.test(url)) {
    var dialog = findAuthDialog();
    if (!dialog) {
      var pageOnboardingAction = clickOnboardingButton(document);
      if (pageOnboardingAction) return pageOnboardingAction;
      var signupBtn = null;
      signupBtn = findSignupBtn();
      if (signupBtn) {
        signupBtn.click();
        status('已点击注册按钮', '#007aff');
        return { ok: true, message: 'Clicked signup button' };
      }
      return stepOnboarding();
    }
    var emailInput = dialog.querySelector('input[type="email"]');
    if (emailInput) return stepLogin();
    return stepOnboarding();
  }

  status('未知页面: ' + url, '#ff3b30');
  return { ok: false, message: 'Unknown page: ' + url };
})();
