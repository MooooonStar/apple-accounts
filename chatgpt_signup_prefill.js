// ChatGPT 注册预填脚本
// 使用: 打开 chatgpt.com → 点击 "免费注册" → F12 控制台粘贴本脚本
(function(){
  var EMAIL = 'context@edu.onmycode.shop';
  var NAME = 'Budi Pratama';
  // 密码会在控制台底部提示你输入，填入后自动继续监听

  var FILLED_EMAIL = false;
  var FILLED_NAME = false;
  var FILLED_PASSWORD = false;
  var PASSWORD = '';
  var pollTimer = null;

  function randomPassword() {
    var chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
    var s = '';
    for (var i = 0; i < 16; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  function setNativeValue(el, value) {
    var p = HTMLInputElement.prototype;
    var d = Object.getOwnPropertyDescriptor(p, 'value');
    el.focus();
    try { d && d.set ? d.set.call(el, value) : el.value = value; } catch(e) { el.value = value; }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  function findInput(dialog, patterns) {
    var inputs = dialog.querySelectorAll('input');
    for (var i = 0; i < inputs.length; i++) {
      var el = inputs[i];
      if (el.type === 'hidden' || el.disabled) continue;
      var haystack = [el.type, el.name, el.id, el.placeholder, el.getAttribute('aria-label'), el.autocomplete].join(' ').toLowerCase();
      for (var j = 0; j < patterns.length; j++) {
        if (patterns[j].test(haystack)) return el;
      }
    }
    // fallback: first visible input that's not filled
    for (var k = 0; k < inputs.length; k++) {
      var inp = inputs[k];
      if (inp.type !== 'hidden' && !inp.disabled && !inp.value) return inp;
    }
    return null;
  }

  function getDialog() {
    return document.querySelector('[role="dialog"]');
  }

  function poll() {
    var dialog = getDialog();
    if (!dialog) return;

    var heading = dialog.querySelector('h1, h2, h3');
    var headingText = heading ? heading.textContent.trim() : '';

    // Step 1: Email
    if (!FILLED_EMAIL && /email|登录|注册|Log in|Sign up|电子邮件/i.test(headingText)) {
      var emailInput = dialog.querySelector('input[type="email"]');
      if (emailInput && !emailInput.value) {
        setNativeValue(emailInput, EMAIL);
        FILLED_EMAIL = true;
        console.log('[预填] 邮箱: ' + EMAIL);
      }
    }

    // Step 2: Name + Password
    if (FILLED_EMAIL && !FILLED_NAME && /Name|名字|姓名|Full name|Your name/i.test(headingText)) {
      var nameInput = findInput(dialog, [/name/i, /full.?name/i, /用户名/i]);
      if (nameInput && !nameInput.value) {
        if (nameInput.type === 'email') {
          // still on email step, skip
        } else {
          setNativeValue(nameInput, NAME);
          FILLED_NAME = true;
          console.log('[预填] 姓名: ' + NAME);
        }
      }
    }

    // Step 3: Password
    if (FILLED_NAME && !FILLED_PASSWORD && /Password|密码|Create|创建/i.test(headingText)) {
      var passInput = dialog.querySelector('input[type="password"]');
      if (passInput && !passInput.value) {
        if (!PASSWORD) {
          PASSWORD = randomPassword();
          console.log('[预填] 密码已生成: ' + PASSWORD + '  (请截图保存)');
          console.log('%c请复制此密码备用: ' + PASSWORD, 'background:#222;color:#0f0;font-size:14px;padding:4px');
        }
        setNativeValue(passInput, PASSWORD);
        FILLED_PASSWORD = true;
        console.log('[预填] 密码已填');
      }
    }

    // Check if all done
    if (FILLED_EMAIL && FILLED_NAME && FILLED_PASSWORD) {
      console.log('[✓] 所有字段已预填完毕，请点击按钮继续');
      clearInterval(pollTimer);
    }
  }

  // Start polling
  console.log('ChatGPT 注册预填脚本已启动，等待注册弹窗...');
  console.log('邮箱: ' + EMAIL);
  console.log('姓名: ' + NAME);
  pollTimer = setInterval(poll, 500);

  // Stop after 5 minutes
  setTimeout(function() {
    if (pollTimer) {
      clearInterval(pollTimer);
      console.log('[超时] 预填脚本已停止');
    }
  }, 300000);
})();
