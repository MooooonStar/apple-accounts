const tabUrlEl = document.getElementById('tabUrl');
const logEl = document.getElementById('log');
const generateCheckoutButton = document.getElementById('generateCheckoutButton');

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

async function runScriptFile(scriptPath, button) {
  clearLog();
  log(`正在执行：${scriptPath}`);
  const tab = await getActiveTab();
  assertRunnableTab(tab);

  button.disabled = true;
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: [scriptPath],
      world: 'MAIN'
    });
    const result = results && results[0] && results[0].result;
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

function extractCheckoutUrl(data) {
  if (!data || typeof data !== 'object') return null;
  const directKeys = ['url', 'link', 'checkout_url', 'checkoutUrl', 'checkoutLink', 'payment_url', 'paymentUrl'];
  for (const key of directKeys) {
    if (typeof data[key] === 'string' && /^https?:\/\//i.test(data[key])) return data[key];
  }
  for (const value of Object.values(data)) {
    if (typeof value === 'string' && /^https?:\/\//i.test(value)) return value;
    if (value && typeof value === 'object') {
      const nested = extractCheckoutUrl(value);
      if (nested) return nested;
    }
  }
  return null;
}

async function findOrOpenChatGptSessionTab(targetWindowId) {
  const sessionUrls = [
    'https://chatgpt.com/api/auth/session',
    'https://chat.openai.com/api/auth/session'
  ];

  // 只在当前窗口里复用 session tab；不切到其他窗口，避免看起来像“新建窗口”。
  const existing = await chrome.tabs.query({ windowId: targetWindowId });
  for (const tab of existing) {
    if (sessionUrls.some((url) => (tab.url || '').startsWith(url))) {
      await chrome.tabs.update(tab.id, { active: true });
      return tab.id;
    }
  }

  // 明确在当前窗口中新开 tab。
  const tab = await chrome.tabs.create({ url: sessionUrls[0], active: true, windowId: targetWindowId });
  return tab.id;
}

function waitForTabComplete(tabId, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + timeoutMs;

    function cleanup() {
      chrome.tabs.onUpdated.removeListener(listener);
      clearInterval(timer);
    }

    function check() {
      chrome.tabs.get(tabId, (tab) => {
        if (chrome.runtime.lastError) {
          cleanup();
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (tab.status === 'complete') {
          cleanup();
          resolve(tab);
          return;
        }
        if (Date.now() > deadline) {
          cleanup();
          reject(new Error('等待 ChatGPT session 页面加载超时'));
        }
      });
    }

    function listener(updatedTabId, changeInfo) {
      if (updatedTabId === tabId && changeInfo.status === 'complete') check();
    }

    const timer = setInterval(check, 500);
    chrome.tabs.onUpdated.addListener(listener);
    check();
  });
}

async function readSessionJsonFromTab(tabId) {
  const results = await chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    func: function () {
      const text = document.body ? document.body.innerText : '';
      return text;
    }
  });

  const text = results && results[0] && results[0].result;
  if (!text) throw new Error('ChatGPT session 页面没有返回内容，请确认已登录 ChatGPT。');

  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error('无法解析 ChatGPT session JSON；请确认页面打开的是 /api/auth/session 且已登录。');
  }
}

async function generateCheckoutLink(button) {
  clearLog();
  button.disabled = true;
  try {
    log('正在打开 ChatGPT session 页面...');
    const activeTab = await getActiveTab();
    if (!activeTab || !activeTab.windowId) throw new Error('未找到当前浏览器窗口');
    const targetWindowId = activeTab.windowId;
    const sessionTabId = await findOrOpenChatGptSessionTab(targetWindowId);
    await waitForTabComplete(sessionTabId);

    log('正在读取 accessToken...');
    const session = await readSessionJsonFromTab(sessionTabId);
    const token = session && session.accessToken;
    if (!token) throw new Error('没有在 ChatGPT session 中找到 accessToken，请确认已登录 ChatGPT。');

    log('正在调用 checkout API...');
    const response = await fetch('https://cha.nerver.cc/api/v1/checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, country: 'ID', currency: 'IDR' })
    });

    const responseText = await response.text();
    let data;
    try {
      data = JSON.parse(responseText);
    } catch (error) {
      data = { raw: responseText };
    }

    if (!response.ok) {
      throw new Error(`checkout API 失败：HTTP ${response.status}\n${responseText.slice(0, 500)}`);
    }

    const checkoutUrl = extractCheckoutUrl(data);
    if (!checkoutUrl) {
      throw new Error(`checkout API 成功但没有找到链接：\n${JSON.stringify(data).slice(0, 800)}`);
    }

    log('已生成 checkout link，正在打开支付页面...');
    await chrome.tabs.create({ url: checkoutUrl, active: true, windowId: targetWindowId });
  } catch (error) {
    log(`生成 checkout link 失败：\n${error && error.message ? error.message : String(error)}`);
  } finally {
    button.disabled = false;
    refreshTabInfo().catch(function () {});
  }
}

generateCheckoutButton.addEventListener('click', function () {
  generateCheckoutLink(generateCheckoutButton);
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
