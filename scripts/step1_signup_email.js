// step1_signup_email.js
// ChatGPT 注册 Step 1: 生成随机邮箱并填写
// 生成 8 位随机前缀 + @gmail.com
(function run() {
  function randomStr(len) {
    var chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    var s = '';
    for (var i = 0; i < len; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }
  function text(el){return String(el&&(el.innerText||el.textContent||el.value||el.placeholder||el.getAttribute('aria-label')||el.getAttribute('title')||el.name||el.id)||'').replace(/\s+/g,' ').trim()}
  function status(msg,color){var b=document.getElementById('hermes-step1-status')||document.body.appendChild(document.createElement('div'));b.id='hermes-step1-status';b.textContent=msg;b.style.cssText='position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:'+(color||'#007aff')+';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)'}

  var email = window.__SIGNUP_EMAIL__ || (randomStr(10) + '@gmail.com');
  window.__SIGNUP_EMAIL__ = email;

  var dialog = document.querySelector('[role="dialog"]');
  if (!dialog) { status('未找到注册弹窗','#ff3b30'); return { ok: false, message: 'No signup dialog' }; }

  var input = dialog.querySelector('input[type="email"], input:not([type])');
  if (!input) { status('未找到邮箱输入框','#ff3b30'); return { ok: false, message: 'No email input' }; }

  var proto = HTMLInputElement.prototype, d = Object.getOwnPropertyDescriptor(proto, 'value');
  input.focus();
  try { d && d.set ? d.set.call(input, email) : input.value = email; } catch (e) { input.value = email; }
  input.dispatchEvent(new InputEvent('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
  input.blur();

  var buttons = dialog.querySelectorAll('button');
  var continueBtn = null;
  for (var i = 0; i < buttons.length; i++) {
    if (/继续|Continue|Next/i.test(text(buttons[i]))) { continueBtn = buttons[i]; break; }
  }
  if (continueBtn) {
    continueBtn.click();
    status('已填邮箱: '+email+' 并点击继续','#34c759');
    return { ok: true, email: email, message: 'Email filled: ' + email };
  }
  status('未找到继续按钮','#ff3b30');
  return { ok: false, message: 'No continue button' };
})();
