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
const regVerifyEl = document.getElementById('regVerify');
const regVerifyHint = document.getElementById('regVerifyHint');

let pollTimer = null;
let currentTab = 'register';
let autoRunInFlight = false;
let lastAutoKey = '';
let lastPauseKey = '';
let lastDetectedState = '';
let lastKnownTabUrl = '';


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
  const verifyCode = String(regVerifyEl && regVerifyEl.value || '').replace(/\D/g, '');
  await chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    args: [email, verifyCode],
    func: function (emailValue, verifyValue) {
      window.__REGISTER_EMAIL__ = emailValue || '';
      window.__REGISTER_VERIFY_CODE__ = verifyValue || '';
    }
  });
  return { email, verifyCode };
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
  apply(regVerifyEl, state === 'reg_verify_waiting');
}

function clearInputHighlights() {
  [phoneInputEl, otpInputEl, pinInputEl, regEmailEl, regVerifyEl].forEach(function (el) {
    if (el) {
      el.classList.remove('input-error', 'input-success');
    }
  });
}

function resetAutoFlowState() {
  lastAutoKey = '';
  lastPauseKey = '';
  lastDetectedState = '';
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
        if (r === 'phone_waiting' || r === 'otp_waiting' || r === 'otp_ready' ||
            r === 'pin_waiting' || r === 'pin_ready' || r === 'hubungkan_ready' ||
            r === 'checkout_prefill_waiting' || r === 'pay_ready' ||
            r === 'reg_email_waiting' || r === 'reg_namepass_waiting' ||
            r === 'reg_name_waiting' || r === 'reg_verify_waiting' ||
            r === 'reg_onboarding_waiting') {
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
    lastDetectedState = state;
    updateInputHighlights(state);
    handleAutoState(tab, state).catch(function (error) {
      log('自动执行失败：' + (error && error.message ? error.message : String(error)));
    });
  } catch (e) {
  }
}

function detectPageState() {
  var url = String(location.href || '');
  var body = String(document.body && document.body.innerText || '');
  var inputs = Array.prototype.slice.call(document.querySelectorAll('input,textarea'));

  function vis(el) {
    if (!el) return false;
    try { var r = el.getBoundingClientRect(), st = getComputedStyle(el); return st.display !== 'none' && st.visibility !== 'hidden' && +st.opacity !== 0 && !!(r.width || r.height || el.getClientRects().length); } catch (e) { return false; }
  }

  function text(el) { return String(el && (el.innerText || el.textContent || el.value || el.placeholder || el.getAttribute('aria-label') || el.getAttribute('title') || el.name || el.id) || '').replace(/\s+/g, ' ').trim(); }
  function hasVisibleButton(pattern) {
    return Array.prototype.slice.call(document.querySelectorAll('button,[role="button"]')).filter(vis).some(function (button) {
      return pattern.test(text(button));
    });
  }

  // URL-derived states must win over stale page variables left by SPA navigations.
  if (/auth\.openai\.com\/about-you/i.test(url)) return 'reg_name_waiting';
  if (/auth\.openai\.com\/email-verification/i.test(url)) {
    var verifyInputsForUrl = inputs.filter(vis).filter(function (el) { return !el.disabled && !el.readOnly && el.type !== 'hidden'; });
    var hasEmptyVerifyInput = verifyInputsForUrl.some(function (el) {
      var h = [el.name, el.id, el.placeholder, el.getAttribute('aria-label') || '', el.autocomplete].join(' ').toLowerCase();
      return /code|otp|verify|confirm|验证码/i.test(h) && !el.value;
    });
    if (hasEmptyVerifyInput) return 'reg_verify_waiting';
  }

  var s = window.__HERMES_PAGE_STATE__ || '';
  if (s) return s;

  // ChatGPT signup detection
  if (/chatgpt\.com/i.test(url) || /chat\.openai\.com/i.test(url) || /auth\.openai\.com/i.test(url)) {
    var dialogs = Array.prototype.slice.call(document.querySelectorAll('[role="dialog"]')).filter(vis);
    var dialog = dialogs.find(function (el) {
      var dialogText = text(el);
      return el.querySelector('input[type="email"]') ||
        /登录或注册|Log in or sign up|Sign up|注册|Continue|继续|Skip|跳过|Next|下一步|Get started|开始|ready|准备就绪/i.test(dialogText);
    }) || dialogs[0];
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
      if (root.querySelector('input[type="password"]')) return 'reg_namepass_waiting';
      if (/about-you/i.test(url)) return 'reg_name_waiting';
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
      if (/what.*bring.*you|促使|为什么.*使用|有问题|question|ask|准备就绪|ready|all set|好的|开始|let.*go|get.*started|入门技巧|Continue|继续|Skip|跳过|Next|下一步/i.test(text(dialog))) {
        return 'reg_onboarding_waiting';
      }
    }
    if (hasVisibleButton(/^(跳过|Skip)$/i) ||
        (hasVisibleButton(/^(继续|Continue|下一步|Next|好的|开始|Let.*go|Get.*started|Start)$/i) &&
        /what.*bring.*you|促使|为什么.*使用|有问题|question|ask|准备就绪|你已准备就绪|ready|all set|入门技巧|onboarding|welcome|欢迎|tell.*us|about you|介绍|选择|个性化|体验|开始使用|了解|敏感信息|隐私政策|条款/i.test(body))) {
      return 'reg_onboarding_waiting';
    }
  }

  if (/pay\.openai\.com/i.test(url)) {
    if (/subscribe|payment method|billing|GoPay|terms/i.test(body)) return 'checkout_prefill_waiting';
  }

  // Payment: Midtrans linking (phone detection)
  if (/app\.midtrans\.com\/snap\//i.test(url) && /gopay-tokenization\/linking/i.test(url) && /link gopay account/i.test(body)) {
    var visibleInputs2 = inputs.filter(vis);
    var phoneFields = visibleInputs2.filter(function (el) {
      var all = [el.type, el.name, el.id, el.placeholder, el.getAttribute('aria-label'), el.autocomplete].join(' ').toLowerCase();
      return /phone|mobile|tel|msisdn|nomor|ponsel/i.test(all);
    });
    if (phoneFields.length > 0) return 'phone_waiting';
    var linkingIframes = Array.prototype.slice.call(document.querySelectorAll('iframe'));
    if (linkingIframes.some(function (frame) { return /merchants-gws-app\.gopayapi\.com\/(app\/authorize|linking\/consent)/i.test(frame.src || ''); })) {
      return 'hubungkan_ready';
    }
  }
  if (/merchants-gws-app\.gopayapi\.com\/(app\/authorize|linking\/consent)/i.test(url)) {
    return 'hubungkan_ready';
  }
  if (/app\.midtrans\.com\/snap\//i.test(url)) {
    var frames = Array.prototype.slice.call(document.querySelectorAll('iframe'));
    if (frames.some(function (frame) { return /merchants-gws-app\.gopayapi\.com\/linking\/otp/i.test(frame.src || ''); })) return 'otp_waiting';
    if (frames.some(function (frame) { return /pin-web-client\.gopayapi\.com\/auth\/pin\/verify/i.test(frame.src || ''); })) return 'pin_waiting';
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

function resultFromExecution(results) {
  return results && (
    results.map(function (item) { return item && item.result; }).find(function (item) { return item && item.ok; }) ||
    results.map(function (item) { return item && item.result; }).find(function (item) { return item && item.message; }) ||
    results[0] && results[0].result
  );
}

async function executeHelperScript(tabId, scriptPath, allFrames) {
  const results = await chrome.scripting.executeScript({
    target: allFrames ? { tabId, allFrames: true } : { tabId },
    files: [scriptPath],
    world: 'MAIN'
  });
  return resultFromExecution(results);
}

function hasRegistrationCode() {
  return !!String(regVerifyEl && regVerifyEl.value || '').replace(/\D/g, '');
}

function hasOtp() {
  return normalizeOtp(otpInputEl && otpInputEl.value).length >= 4;
}

function hasPin() {
  return normalizePin(pinInputEl && pinInputEl.value).length === 6;
}

function shouldPauseForInput(state) {
  if (state === 'reg_verify_waiting') return !hasRegistrationCode();
  if (state === 'otp_waiting') return !hasOtp();
  if (state === 'pin_waiting') return !hasPin();
  return false;
}

function scriptForAutoState(state) {
  if (state === 'reg_email_waiting') return { path: 'scripts/register_fill_email.js', allFrames: false, kind: 'register' };
  if (state === 'reg_verify_waiting') return { path: 'scripts/register_fill_verify.js', allFrames: false, kind: 'register' };
  if (state === 'reg_namepass_waiting' || state === 'reg_name_waiting') return { path: 'scripts/register_fill_about_you.js', allFrames: false, kind: 'register' };
  if (state === 'reg_onboarding_waiting') return { path: 'scripts/register_continue_onboarding.js', allFrames: false, kind: 'register' };
  if (state === 'checkout_prefill_waiting') return { path: 'scripts/chrome_checkout_prefill.js', allFrames: false, kind: 'payment' };
  if (state === 'phone_waiting') return { path: 'scripts/fill_phone_after_subscribe.js', allFrames: false, kind: 'payment' };
  if (state === 'hubungkan_ready') return { path: 'scripts/link.js', allFrames: true, kind: 'payment' };
  if (state === 'otp_waiting' || state === 'otp_ready') return { path: 'scripts/fill_otp.js', allFrames: true, kind: 'payment' };
  if (state === 'pin_waiting' || state === 'pin_ready') return { path: 'scripts/fill_pin.js', allFrames: true, kind: 'payment' };
  return null;
}

async function injectConfigForAuto(tabId, descriptor) {
  if (descriptor.kind === 'register') return injectRegisterConfig(tabId);
  return injectScriptConfig(tabId, descriptor.allFrames);
}

async function handleAutoState(tab, state) {
  if (!state || autoRunInFlight) return;

  if (state === 'pay_ready') {
    var payKey = tab.id + ':pay_ready';
    if (lastPauseKey !== payKey) {
      lastPauseKey = payKey;
      log('已到 Pay now 页面，等待人工确认。');
    }
    return;
  }

  var descriptor = scriptForAutoState(state);
  if (!descriptor) return;

  var inputKey = [
    state,
    String(regVerifyEl && regVerifyEl.value || ''),
    normalizeOtp(otpInputEl && otpInputEl.value),
    normalizePin(pinInputEl && pinInputEl.value)
  ].join(':');
  var autoKey = tab.id + ':' + descriptor.path + ':' + inputKey;
  var pauseKey = tab.id + ':' + state + ':' + inputKey;

  if (shouldPauseForInput(state)) {
    if (lastPauseKey !== pauseKey) {
      lastPauseKey = pauseKey;
      if (state === 'reg_verify_waiting') log('已到邮箱验证码页，等待你填写验证码。');
      if (state === 'otp_waiting') log('已到 GoPay OTP 页，等待你填写验证码。');
      if (state === 'pin_waiting') log('已到 PIN 页，等待你填写 6 位 PIN。');
    }
    return;
  }

  if (lastAutoKey === autoKey) return;
  lastAutoKey = autoKey;
  autoRunInFlight = true;
  try {
    await injectConfigForAuto(tab.id, descriptor);
    log('自动继续：' + state + ' -> ' + descriptor.path);
    const result = await executeHelperScript(tab.id, descriptor.path, descriptor.allFrames);
    if (result && result.message) log(result.message);
  } finally {
    autoRunInFlight = false;
    setTimeout(function () { pollPageState().catch(function () {}); }, 1200);
  }
}

// ---- Script execution ----
async function ensureChatGptTab() {
  const tabs = await chrome.tabs.query({});
  const existing = tabs.find(function (t) {
    return t.url && (/chatgpt\.com/.test(t.url) || /auth\.openai\.com/.test(t.url));
  });
  if (existing) {
    await chrome.tabs.update(existing.id, { active: true });
    return existing;
  }
  const tab = await chrome.tabs.create({ url: 'https://chatgpt.com', active: true });
  await new Promise(function (resolve) { setTimeout(resolve, 3000); });
  return tab;
}

async function runScriptFile(scriptPath, button) {
  clearLog();
  clearInputHighlights();
  log(`正在执行：${scriptPath}`);

  if (scriptPath === 'scripts/register_open_signup.js' || scriptPath === 'scripts/register_full_auto.js') {
    log('正在打开 ChatGPT 页面...');
    button.disabled = true;
    try {
      const chatTab = await ensureChatGptTab();
      if (!chatTab || !chatTab.id) {
        log('执行失败：未能获取 ChatGPT 标签页');
        return;
      }
      await new Promise(function (resolve) { setTimeout(resolve, 2000); });
      const config = await injectRegisterConfig(chatTab.id);
      if (config.email) log(`邮箱：${config.email}`);
      if (config.verifyCode) log(`验证码：${config.verifyCode}`);
      const result = await executeHelperScript(chatTab.id, scriptPath, false);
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
    }
    return;
  }

  const tab = await getActiveTab();
  assertRunnableTab(tab);

  button.disabled = true;
  try {
    const shouldRunAllFrames = button.dataset.allFrames === 'true';
    // Inject config based on active tab
    if (currentTab === 'register') {
      const config = await injectRegisterConfig(tab.id);
      if (config.email) log(`邮箱：${config.email}`);
      if (config.verifyCode) log(`验证码：${config.verifyCode}`);
    } else {
      const config = await injectScriptConfig(tab.id, shouldRunAllFrames);
      if (config.phone) log(`手机号：${config.phone}`);
      if (config.otp) log(`验证码：${config.otp}`);
      if (config.pin) log(`PIN：${config.pin}`);
    }

    const result = await executeHelperScript(tab.id, scriptPath, shouldRunAllFrames);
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
    pollPageState().catch(function () {});
  });
});

// Registration: input highlights
[regEmailEl, regVerifyEl].forEach(function (el) {
  if (!el) return;
  el.addEventListener('input', function () {
    if (this.value.trim()) {
      this.classList.add('input-success');
      this.classList.remove('input-error');
    } else {
      this.classList.remove('input-success');
    }
    pollPageState().catch(function () {});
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
  resetAutoFlowState();
  refreshTabInfo().then(async function () {
    const tab = await getActiveTab();
    lastKnownTabUrl = tab && tab.url || '';
  }).catch(function () {});
  setTimeout(function () { pollPageState().catch(function () {}); }, 200);
});

chrome.tabs.onUpdated.addListener(function (tabId, changeInfo) {
  if (changeInfo.url || changeInfo.status === 'complete') {
    if (changeInfo.url && changeInfo.url !== lastKnownTabUrl) {
      lastKnownTabUrl = changeInfo.url;
      resetAutoFlowState();
      refreshTabInfo().catch(function () {});
      setTimeout(function () { pollPageState().catch(function () {}); }, 150);
    } else if (changeInfo.status === 'complete') {
      refreshTabInfo().catch(function () {});
      setTimeout(function () { pollPageState().catch(function () {}); }, 250);
    } else {
      refreshTabInfo().catch(function () {});
    }
  }
});

refreshTabInfo().catch(function (error) {
  tabUrlEl.textContent = '读取失败';
  log(error && error.message ? error.message : String(error));
});

getActiveTab().then(function (tab) {
  lastKnownTabUrl = tab && tab.url || '';
  return pollPageState();
}).catch(function () {});

startStatePolling();
