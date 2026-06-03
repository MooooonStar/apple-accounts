(async function run(){
  var maxWait=30000,start=Date.now();

  function status(msg){try{console.log('[register_open_signup] '+msg)}catch(e){}}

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
    var emailInput=document.querySelector('input[type="email"]');
    if(dialog||emailInput){
      window.__HERMES_PAGE_STATE__='reg_email_waiting';
      status('注册表单已打开，请继续');
      return{ok:true,message:'Signup form already open'};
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
      var email=document.querySelector('input[type="email"]');
      if(d||email){window.__HERMES_PAGE_STATE__='reg_email_waiting';status('注册表单已打开');resolve({ok:true,message:'Signup form opened'});return}
      if(Date.now()-start>maxWait){status('等待注册表单超时');resolve({ok:false,message:'Signup form timeout'});return}
      setTimeout(checkDialog,300)
    }
    checkDialog()
  }

  return new Promise(function(resolve){
    setTimeout(function(){waitForDialog(resolve)},500)
  });
})();
