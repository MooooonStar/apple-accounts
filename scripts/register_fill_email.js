(function run(){
  var email=String(window.__REGISTER_EMAIL__||'').trim();
  if(!email)return{ok:false,message:'No email configured'};

  var dialog=document.querySelector('[role="dialog"]');
  if(!dialog)return{ok:false,message:'No signup dialog'};

  var input=dialog.querySelector('input[type="email"]');
  if(!input)return{ok:false,message:'No email input in dialog'};

  var p=HTMLInputElement.prototype,d=Object.getOwnPropertyDescriptor(p,'value');
  input.focus();
  try{d&&d.set?d.set.call(input,email):input.value=email}catch(e){input.value=email}
  input.dispatchEvent(new Event('input',{bubbles:true}));
  input.dispatchEvent(new Event('change',{bubbles:true}));
  input.dispatchEvent(new Event('blur',{bubbles:true}));

  window.__HERMES_PAGE_STATE__='reg_email_ready';
  return{ok:true,message:'Email filled: '+email};
})();
