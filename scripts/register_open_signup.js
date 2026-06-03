(async function run(){
  var maxWait=30000,start=Date.now();

  function status(msg,color){
    var b=document.getElementById('hermes-register-status')||document.body.appendChild(document.createElement('div'));
    b.id='hermes-register-status';b.textContent=msg;
    b.style.cssText='position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:'+(color||'#007aff')+';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)';
  }

  function isChatGptPage(){return/chatgpt\.com/i.test(location.href)}

  // Wait for chatgpt.com to load
  function waitForPage(){
    return new Promise(function(resolve){
      function check(){
        if(!isChatGptPage()){
          if(Date.now()-start>maxWait){resolve('timeout');return}
          setTimeout(check,500);return
        }
        // Wait for body to be ready
        function bodyReady(){
          if(document.body&&document.body.querySelector('button')){
            resolve('loaded');return
          }
          if(Date.now()-start>maxWait){resolve('timeout');return}
          setTimeout(bodyReady,300)
        }
        bodyReady()
      }
      check()
    })
  }

  // If not on chatgpt.com, we can't proceed — the extension script needs to
  // be injected after navigation.  Return a message telling the user.
  if(!isChatGptPage()){
    status('请先打开 https://chatgpt.com/','#ff3b30');
    window.__HERMES_PAGE_STATE__='reg_navigate';
    return{ok:false,message:'Please navigate to https://chatgpt.com/ first'};
  }

  await waitForPage();

  // Find signup button
  var buttons=Array.prototype.slice.call(document.querySelectorAll('button'));
  var signupBtn=null;
  for(var i=0;i<buttons.length;i++){
    var t=(buttons[i].textContent||'').trim();
    if(/免费注册|Sign up/i.test(t)){signupBtn=buttons[i];break}
  }

  if(!signupBtn){
    // Maybe the dialog is already open — check
    var dialog=document.querySelector('[role="dialog"]');
    if(dialog){
      window.__HERMES_PAGE_STATE__='reg_email_waiting';
      status('注册弹窗已打开，请继续','#34c759');
      return{ok:true,message:'Dialog already open'};
    }
    status('未找到 "免费注册" 按钮','#ff3b30');
    return{ok:false,message:'Signup button not found'};
  }

  signupBtn.scrollIntoView({block:'center',inline:'center'});
  try{signupBtn.click()}catch(e){}

  // Wait for dialog
  function waitForDialog(resolve){
    function checkDialog(){
      var d=document.querySelector('[role="dialog"]');
      if(d){window.__HERMES_PAGE_STATE__='reg_email_waiting';status('注册弹窗已打开','#34c759');resolve({ok:true,message:'Signup dialog opened'});return}
      if(Date.now()-start>maxWait){status('等待弹窗超时','#ff3b30');resolve({ok:false,message:'Dialog timeout'});return}
      setTimeout(checkDialog,300)
    }
    checkDialog()
  }

  return new Promise(function(resolve){
    setTimeout(function(){waitForDialog(resolve)},500)
  });
})();
