chrome.runtime.onInstalled.addListener(function () {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(function () {});
});

chrome.action.onClicked.addListener(function (tab) {
  if (!tab || !tab.windowId) return;
  chrome.sidePanel.open({ windowId: tab.windowId }).catch(function () {});
});
