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
    const target = button.dataset.allFrames === 'true'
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
