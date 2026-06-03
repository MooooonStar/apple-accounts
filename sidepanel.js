// ---- Elements shared ----
const tabUrlEl = document.getElementById('tabUrl');
const logEl = document.getElementById('log');

// ---- Payment tab elements ----
const generateCheckoutButton = document.getElementById('generateCheckoutButton');
const phoneInputEl = document.getElementById('phoneInput');
const otpInputEl = document.getElementById('otpInput');
const pinInputEl = document.getElementById('pinInput');

// ---- Registration tab elements ----
const regEmailEl = document.getElementById('regEmail');
const regNameEl = document.getElementById('regName');
const regPasswordEl = document.getElementById('regPassword');
const regPasswordHint = document.getElementById('regPasswordHint');
const regPasswordGenBtn = document.getElementById('regPasswordGenBtn');
const regVerifyEl = document.getElementById('regVerify');

let pollTimer = null;
let currentTab = 'register';

// ---- Password generation ----
function randomPassword() {
  var chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  var s = '';
  for (var i = 0; i < 16; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

function updatePasswordDisplay() {
  if (!regPasswordEl.value) {
    regPasswordEl.value = randomPassword();
    regPasswordHint.textContent = '(已生成)';
  }
}

// ---- Logging ----
function log(message) {
  const time = new Date().toLocaleTimeString();
  logEl.textContent = `[${time}] ${sanitizeLogMessage(message)}\n` + logEl.textContent;
}

function clearLog() {
  logEl.textContent = '';
}

function sanitizeLogMessage(message) {
  return String(message).replace(/https?:\/\/[^\s]+/gi, function (url) {
    return displayUrl(url);
  });
}

function displayUrl(rawUrl) {
  if (!rawUrl) return '未找到当前标签页';
  try {
    const url = new URL(rawUrl);
    return `${url.origin}${url.pathname}`;
  } catch (error) {
    return rawUrl;
  }
}

// ---- Tab ----
async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}

async function refreshTabInfo() {
  const tab = await getActiveTab();
  tabUrlEl.textContent = displayUrl(tab && tab.url);
}

function assertRunnableTab(tab) {
  if (!tab || !tab.id) throw new Error('未找到当前标签页');
  const url = tab.url || '';
  if (url.startsWith('chrome://') || url.startsWith('chrome-extension://') || url.startsWith('devtools://')) {
    throw new Error('不能在 Chrome 内部页面执行脚本，请切换到网页标签页。');
  }
}

// ---- Tab switching ----
function switchTab(tabId) {
  currentTab = tabId;
  document.querySelectorAll('.tab-btn').forEach(function (btn) {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-content').forEach(function (el) {
    el.style.display = el.id === 'tab-' + tabId ? '' : 'none';
  });
  clearLog();
  clearInputHighlights();
  // Re-evaluate state for the active tab
  pollPageState();
}

// ---- Payment config injection ----
function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '').replace(/^62/, '');
}

function normalizeOtp(value) {
  return String(value || '').replace(/\D/g, '');
}

function normalizePin(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 6);
}

async function injectScriptConfig(tabId, allFrames) {
  const phone = normalizePhone(phoneInputEl && phoneInputEl.value);
  const otp = normalizeOtp(otpInputEl && otpInputEl.value);
  const pin = normalizePin(pinInputEl && pinInputEl.value);
  await chrome.scripting.executeScript({
    target: allFrames ? { tabId, allFrames: true } : { tabId },
    world: 'MAIN',
    args: [phone, otp, pin],
    func: function (phoneValue, otpValue, pinValue) {
      window.__CHECKOUT_HELPER_PHONE__ = phoneValue || '';
      window.__CHECKOUT_HELPER_OTP__ = otpValue || '';
      window.__CHECKOUT_HELPER_PIN__ = pinValue || '';
    }
  });
  return { phone, otp, pin };
}

// ---- Registration config injection ----
async function injectRegisterConfig(tabId) {
  const email = String(regEmailEl && regEmailEl.value || '').trim();
  const name = String(regNameEl && regNameEl.value || '').trim();
  const password = String(regPasswordEl && regPasswordEl.value || '');
  const verifyCode = String(regVerifyEl && regVerifyEl.value || '').replace(/\D/g, '');
  await chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    args: [email, name, password, verifyCode],
    func: function (emailValue, nameValue, passwordValue, verifyValue) {
      window.__REGISTER_EMAIL__ = emailValue || '';
      window.__REGISTER_NAME__ = nameValue || '';
      window.__REGISTER_PASSWORD__ = passwordValue || '';
      window.__REGISTER_VERIFY_CODE__ = verifyValue || '';
    }
  });
  return { email, name, password, verifyCode };
}

// ---- Input highlights ----
function updateInputHighlights(state) {
  function apply(el, waiting) {
    if (waiting && !el.value.trim()) {
      el.classList.add('input-error');
      el.classList.remove('input-success');
    } else if (waiting && el.value.trim()) {
      el.classList.remove('input-error');
      el.classList.add('input-success');
    } else {
      el.classList.remove('input-error');
      el.classList.remove('input-success');
    }
  }
  // Payment states
  apply(phoneInputEl, state === 'phone_waiting');
  apply(otpInputEl, state === 'otp_waiting');
  apply(pinInputEl, state === 'pin_waiting');
  // Registration states
  apply(regEmailEl, state === 'reg_email_waiting');
  apply(regNameEl, state === 'reg_namepass_waiting' || state === 'reg_name_waiting');
  apply(regPasswordEl, state === 'reg_namepass_waiting' || state === 'reg_password_waiting');
  apply(regVerifyEl, state === 'reg_verify_waiting');
}

function clearInputHighlights() {
  [phoneInputEl, otpInputEl, pinInputEl, regEmailEl, regNameEl, regPasswordEl, regVerifyEl].forEach(function (el) {
    if (el) {
      el.classList.remove('input-error', 'input-success');
    }
  });
}

// ---- Page state polling ----
async function pollPageState() {
  const tab = await getActiveTab();
  if (!tab || !tab.id) return;
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      world: 'MAIN',
      func: detectPageState
    });
    var state = '';
    if (results) {
      for (var i = 0; i < results.length; i++) {
        var r = results[i] && results[i].result;
        if (r === 'phone_waiting' || r === 'otp_waiting' || r === 'pin_waiting' ||
            r === 'reg_email_waiting' || r === 'reg_namepass_waiting' || r === 'reg_verify_waiting') {
          state = r;
          break;
        }
      }
      if (!state) {
        for (var j = 0; j < results.length; j++) {
          var r2 = results[j] && results[j].result;
          if (r2) { state = r2; break; }
        }
      }
    }
    updateInputHighlights(state);
  } catch (e) {
    // tab not available, ignore
  }
}

function detectPageState() {
  var s = window.__HERMES_PAGE_STATE__ || '';
  if (s) return s;
  var url = String(location.href || '');
  var body = String(document.body && document.body.innerText || '');
  var inputs = Array.prototype.slice.call(document.querySelectorAll('input,textarea'));

  function vis(el) {
    if (!el) return false;
    try { var r = el.getBoundingClientRect(), st = getComputedStyle(el); return st.display !== 'none' && st.visibility !== 'hidden' && +st.opacity !== 0 && !!(r.width || r.height || el.getClientRects().length); } catch (e) { return false; }
  }

  function text(el) { return String(el && (el.innerText || el.textContent || el.value || el.placeholder || el.getAttribute('aria-label') || el.getAttribute('title') || el.name || el.id) || '').replace(/\s+/g, ' ').trim(); }

  // ChatGPT signup detection
  if (/chatgpt\.com/i.test(url) || /chat\.openai\.com/i.test(url) || /auth\.openai\.com/i.test(url)) {
    var dialog = document.querySelector('[role="dialog"]');
    var root = dialog || document.body;

    // auth.openai.com/email-verification — full page
    if (/auth\.openai\.com\/email-verification/i.test(url)) {
      var verifyInputs = inputs.filter(vis).filter(function (el) { return !el.disabled && !el.readOnly && el.type !== 'hidden'; });
      // Check for verification code input
      for (var vi = 0; vi < verifyInputs.length; vi++) {
        var hh = [verifyInputs[vi].name, verifyInputs[vi].id, verifyInputs[vi].placeholder, verifyInputs[vi].getAttribute('aria-label') || ''].join(' ').toLowerCase();
        if (/code|otp|verify|confirm/i.test(hh) && !verifyInputs[vi].value) return 'reg_verify_waiting';
      }
      // Digit inputs
      var digits = verifyInputs.filter(function (el) {
        var ml = parseInt(el.getAttribute('maxlength'), 10) || el.maxLength || 0;
        var sz = parseInt(el.getAttribute('size'), 10) || 0;
        return (ml === 1 || sz === 1) && !el.value;
      });
      if (digits.length >= 4) return 'reg_verify_waiting';
      // If no code input and no digits, maybe email just sent — show waiting
      var bodyText = text(document.body);
      if (/verify|check.*email|sent.*code|verification/i.test(bodyText)) return 'reg_verify_waiting';
      // If there's a password input, it's the name+password page
      if (root.querySelector('input[type="password"]')) return 'reg_namepass_waiting';
    }

    if (dialog) {
      var heading = dialog.querySelector('h1, h2, h3');
      var headingText = heading ? text(heading) : '';
      var emailInput = dialog.querySelector('input[type="email"]');
      var passInput = dialog.querySelector('input[type="password"]');

      if (emailInput && !passInput && !emailInput.value && /email|登录|注册|Log in|Sign up/i.test(headingText)) {
        return 'reg_email_waiting';
      }
      if (passInput && /Password|密码|Create|创建/i.test(headingText)) {
        return 'reg_namepass_waiting';
      }
      // Verification: check for code-related input
      var visibleInputs = inputs.filter(vis).filter(function (el) { return !el.disabled && !el.readOnly; });
      var hasCodeInput = visibleInputs.some(function (el) {
        var h = [el.name, el.id, el.placeholder, el.getAttribute('aria-label') || '', el.autocomplete].join(' ').toLowerCase();
        return /code|otp|verify|confirm|验证码/i.test(h) && !el.value;
      });
      if (hasCodeInput) return 'reg_verify_waiting';
      // Digit inputs (6 boxes)
      var digitInputs = visibleInputs.filter(function (el) {
        var ml = parseInt(el.getAttribute('maxlength'), 10) || el.maxLength || 0;
        var sz = parseInt(el.getAttribute('size'), 10) || 0;
        return (ml === 1 || sz === 1) && !el.value;
      });
      if (digitInputs.length >= 4) return 'reg_verify_waiting';
    }
  }

  // Payment: Midtrans linking (phone detection)
  if (/app\.midtrans\.com\/snap\//i.test(url) && /gopay-tokenization\/linking/i.test(url) && /link gopay account/i.test(body)) {
    var visibleInputs2 = inputs.filter(vis);
    var phoneFields = visibleInputs2.filter(function (el) {
      var all = [el.type, el.name, el.id, el.placeholder, el.getAttribute('aria-label'), el.autocomplete].join(' ').toLowerCase();
      return /phone|mobile|tel|msisdn|nomor|ponsel/i.test(all);
    });
    if (phoneFields.length > 0) return 'phone_waiting';
  }
  if (/merchants-gws-app\.gopayapi\.com\/linking\/otp/i.test(url)) {
    return 'otp_waiting';
  }
  if (/pin-web-client\.gopayapi\.com\/auth\/pin\/verify/i.test(url)) {
    return 'pin_waiting';
  }
  if (/gopay-tokenization\/pay/i.test(url) && /Pay now/i.test(body)) {
    return 'pay_ready';
  }
  return '';
}

function startStatePolling() {
  stopStatePolling();
  pollTimer = setInterval(pollPageState, 2000);
}

function stopStatePolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

// ---- Script execution ----
async function runScriptFile(scriptPath, button) {
  clearLog();
  clearInputHighlights();
  log(`正在执行：${scriptPath}`);
  const tab = await getActiveTab();
  assertRunnableTab(tab);

  button.disabled = true;
  try {
    const shouldRunAllFrames = button.dataset.allFrames === 'true';
    // Inject config based on active tab
    if (currentTab === 'register') {
      const config = await injectRegisterConfig(tab.id);
      if (config.email) log(`邮箱：${config.email}`);
      if (config.name) log(`姓名：${config.name}`);
      if (config.password) log(`密码：${config.password.substring(0, 3)}****`);
      if (config.verifyCode) log(`验证码：${config.verifyCode}`);
    } else {
      const config = await injectScriptConfig(tab.id, shouldRunAllFrames);
      if (config.phone) log(`手机号：${config.phone}`);
      if (config.otp) log(`验证码：${config.otp}`);
      if (config.pin) log(`PIN：${config.pin}`);
    }

    const target = shouldRunAllFrames
      ? { tabId: tab.id, allFrames: true }
      : { tabId: tab.id };
    const results = await chrome.scripting.executeScript({
      target,
      files: [scriptPath],
      world: 'MAIN'
    });
    const result = results && (
      results.map(function (item) { return item && item.result; }).find(function (item) { return item && item.ok; }) ||
      results.map(function (item) { return item && item.result; }).find(function (item) { return item && item.message; }) ||
      results[0] && results[0].result
    );
    if (result && result.ok === false) {
      log(`执行未完成：${scriptPath}\n${result.message || '脚本返回失败'}`);
    } else if (result && result.message) {
      log(`已完成：${scriptPath}\n${result.message}`);
    } else {
      log(`已执行：${scriptPath}`);
    }
    startStatePolling();
  } catch (error) {
    log(`执行失败：${scriptPath}\n${error && error.message ? error.message : String(error)}`);
  } finally {
    button.disabled = false;
    refreshTabInfo().catch(function () {});
  }
}

// ---- Event listeners ----

// Tab switching
document.querySelectorAll('.tab-btn').forEach(function (btn) {
  btn.addEventListener('click', function () {
    switchTab(btn.dataset.tab);
  });
});

// Payment: generate checkout
generateCheckoutButton.addEventListener('click', function () {
  generateCheckoutLink(generateCheckoutButton);
});

// Payment: input highlights
[phoneInputEl, otpInputEl, pinInputEl].forEach(function (el) {
  if (!el) return;
  el.addEventListener('input', function () {
    if (this.value.trim()) {
      this.classList.add('input-success');
      this.classList.remove('input-error');
    } else {
      this.classList.remove('input-success');
    }
  });
});

// Registration: password generator
updatePasswordDisplay();
regPasswordGenBtn.addEventListener('click', function () {
  regPasswordEl.value = randomPassword();
  regPasswordHint.textContent = '(已重新生成)';
  regPasswordEl.classList.remove('input-success');
});

// Registration: input highlights
[regEmailEl, regNameEl, regPasswordEl, regVerifyEl].forEach(function (el) {
  if (!el) return;
  el.addEventListener('input', function () {
    if (this.value.trim()) {
      this.classList.add('input-success');
      this.classList.remove('input-error');
    } else {
      this.classList.remove('input-success');
    }
  });
});

// Script buttons
document.querySelectorAll('button[data-script]').forEach(function (button) {
  button.addEventListener('click', function () {
    runScriptFile(button.dataset.script, button);
  });
});

// ---- Tab lifecycle ----
chrome.tabs.onActivated.addListener(function () {
  refreshTabInfo().catch(function () {});
});

chrome.tabs.onUpdated.addListener(function (tabId, changeInfo) {
  if (changeInfo.url || changeInfo.status === 'complete') {
    refreshTabInfo().catch(function () {});
  }
});

refreshTabInfo().catch(function (error) {
  tabUrlEl.textContent = '读取失败';
  log(error && error.message ? error.message : String(error));
});

startStatePolling();
