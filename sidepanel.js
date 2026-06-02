const tabUrlEl = document.getElementById('tabUrl');
const logEl = document.getElementById('log');
const generateCheckoutButton = document.getElementById('generateCheckoutButton');
const phoneInputEl = document.getElementById('phoneInput');
const otpInputEl = document.getElementById('otpInput');

function log(message) {
  const time = new Date().toLocaleTimeString();
  logEl.textContent = `[${time}] ${sanitizeLogMessage(message)}\n` + logEl.textContent;
}

function clearLog() {
  logEl.textContent = '';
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

function sanitizeLogMessage(message) {
  return String(message).replace(/https?:\/\/[^\s]+/gi, function (url) {
    return displayUrl(url);
  });
}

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

function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '').replace(/^62/, '');
}

function normalizeOtp(value) {
  return String(value || '').replace(/\D/g, '');
}

async function injectScriptConfig(tabId, allFrames) {
  const phone = normalizePhone(phoneInputEl && phoneInputEl.value);
  const otp = normalizeOtp(otpInputEl && otpInputEl.value);
  await chrome.scripting.executeScript({
    target: allFrames ? { tabId, allFrames: true } : { tabId },
    world: 'MAIN',
    args: [phone, otp],
    func: function (phoneValue, otpValue) {
      window.__CHECKOUT_HELPER_PHONE__ = phoneValue || '';
      window.__CHECKOUT_HELPER_OTP__ = otpValue || '';
    }
  });
  return { phone, otp };
}

async function fillOtpFromSidepanel() {
  clearLog();
  const otp = normalizeOtp(otpInputEl && otpInputEl.value);
  if (!otp) {
    log('请输入验证码后再按 Enter。');
    return;
  }

  log(`正在预填验证码：${otp}`);
  const tab = await getActiveTab();
  assertRunnableTab(tab);
  await injectScriptConfig(tab.id, true);

  const results = await chrome.scripting.executeScript({
    target: { tabId: tab.id, allFrames: true },
    world: 'MAIN',
    args: [otp],
    func: function (otpValue) {
      function arr(x) { return Array.prototype.slice.call(x || []); }
      function text(el) {
        return String(el && (el.innerText || el.textContent || el.value || el.getAttribute('aria-label') || el.getAttribute('title') || el.name || el.id) || '').replace(/\s+/g, ' ').trim();
      }
      function vis(el) {
        if (!el) return false;
        var rect = el.getBoundingClientRect();
        var style = getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) !== 0 && Boolean(rect.width || rect.height || el.getClientRects().length);
      }
      function dis(el) {
        return Boolean(el.disabled || el.getAttribute('disabled') !== null || el.getAttribute('aria-disabled') === 'true');
      }
      function setVal(el, value) {
        var proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        var descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
        try {
          if (descriptor && descriptor.set) descriptor.set.call(el, value);
          else el.value = value;
        } catch (error) {
          el.value = value;
        }
        el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
      function findOtpInput() {
        return arr(document.querySelectorAll('input,textarea')).filter(vis).filter(function (el) {
          return !dis(el) && !el.readOnly;
        }).sort(function (a, b) {
          var at = [a.type, a.name, a.id, a.placeholder, a.getAttribute('aria-label'), text(a.closest('label') || a.parentElement)].join(' ');
          var bt = [b.type, b.name, b.id, b.placeholder, b.getAttribute('aria-label'), text(b.closest('label') || b.parentElement)].join(' ');
          return (/otp|code|pin|kode|••••••/i.test(bt) ? 100 : 0) - (/otp|code|pin|kode|••••••/i.test(at) ? 100 : 0);
        })[0];
      }
      function status(message, color) {
        var box = document.getElementById('hermes-otp-status') || document.body.appendChild(document.createElement('div'));
        box.id = 'hermes-otp-status';
        box.textContent = message;
        box.style.cssText = 'position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:' + (color || '#34c759') + ';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)';
      }

      var looksLikeOtpPage = /OTP|kode|code|pin/i.test(text(document.body));
      var input = looksLikeOtpPage ? findOtpInput() : null;
      if (!input) return { ok: false, message: '当前 frame 没有找到验证码输入框：' + location.href };
      input.scrollIntoView({ block: 'center', inline: 'center' });
      try { input.focus(); } catch (error) {}
      setVal(input, '');
      setVal(input, otpValue);
      input.style.outline = '5px solid #34c759';
      input.style.outlineOffset = '5px';
      status('已预填验证码：' + otpValue);
      return { ok: true, message: '已预填验证码：' + otpValue + ' @ ' + location.href };
    }
  });

  const result = results && (
    results.map(function (item) { return item && item.result; }).find(function (item) { return item && item.ok; }) ||
    results.map(function (item) { return item && item.result; }).find(function (item) { return item && item.message; }) ||
    results[0] && results[0].result
  );
  if (result && result.ok) {
    log(result.message);
  } else {
    log(result && result.message ? result.message : '没有找到验证码输入框，请确认当前页面已经进入 OTP 页面。');
  }
}

async function runScriptFile(scriptPath, button) {
  clearLog();
  log(`正在执行：${scriptPath}`);
  const tab = await getActiveTab();
  assertRunnableTab(tab);

  button.disabled = true;
  try {
    const shouldRunAllFrames = button.dataset.allFrames === 'true';
    const config = await injectScriptConfig(tab.id, shouldRunAllFrames);
    if (config.phone) log(`使用侧边栏手机号：${config.phone}`);
    if (config.otp) log(`使用侧边栏验证码：${config.otp}`);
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
  } catch (error) {
    log(`执行失败：${scriptPath}\n${error && error.message ? error.message : String(error)}`);
  } finally {
    button.disabled = false;
    refreshTabInfo().catch(function () {});
  }
}

generateCheckoutButton.addEventListener('click', function () {
  generateCheckoutLink(generateCheckoutButton);
});

otpInputEl.addEventListener('keydown', function (event) {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  fillOtpFromSidepanel().catch(function (error) {
    log(`预填验证码失败：\n${error && error.message ? error.message : String(error)}`);
  });
});

document.querySelectorAll('button[data-script]').forEach(function (button) {
  button.addEventListener('click', function () {
    runScriptFile(button.dataset.script, button);
  });
});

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
