(function run() {
  function arr(x) { return Array.prototype.slice.call(x || []); }
  function vis(el) {
    if (!el) return false;
    try {
      var r = el.getBoundingClientRect(), s = getComputedStyle(el);
      return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity !== 0 && !!(r.width || r.height || el.getClientRects().length);
    } catch (e) { return false; }
  }
  function text(el) {
    return String(el && (el.innerText || el.textContent || el.value || el.getAttribute('aria-label') || el.getAttribute('title') || el.name || el.id) || '').replace(/\s+/g, ' ').trim();
  }
  function click(el) {
    if (!el) return false;
    try { el.scrollIntoView({ block: 'center', inline: 'center' }); } catch (e) {}
    try { el.focus(); } catch (e2) {}
    try { el.click(); } catch (e3) {}
    return true;
  }

  var buttons = arr(document.querySelectorAll('button,[role="button"]')).filter(function (button) {
    return vis(button) && !button.disabled && button.getAttribute('aria-disabled') !== 'true';
  });
  var patterns = [
    /^(跳过|Skip)$/i,
    /跳过|Skip/i,
    /^(继续|Continue|下一步|Next)$/i,
    /^(好的|开始|Let.*go|Get.*started|Start)$/i,
    /继续|Continue|下一步|Next|好的|开始|Let.*go|Get.*started|Start/i
  ];
  for (var p = 0; p < patterns.length; p++) {
    for (var i = 0; i < buttons.length; i++) {
      var label = text(buttons[i]);
      if (patterns[p].test(label)) {
        click(buttons[i]);
        window.__HERMES_PAGE_STATE__ = 'reg_onboarding_clicked';
        return { ok: true, message: 'Onboarding clicked: ' + label };
      }
    }
  }

  var dialogs = arr(document.querySelectorAll('[role="dialog"]')).filter(vis);
  if (!dialogs.length) {
    window.__HERMES_AUTO_STATE__ = 'done';
    window.__HERMES_PAGE_STATE__ = '';
    return { ok: true, message: 'Registration onboarding complete' };
  }

  return { ok: false, message: 'No onboarding button found' };
})();
