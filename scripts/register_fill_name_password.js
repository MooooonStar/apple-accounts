(function run(){
  var name=String(window.__REGISTER_NAME__||'').trim();
  var password=String(window.__REGISTER_PASSWORD__||'');
  if(!name)return{ok:false,message:'No name configured'};
  if(!password)return{ok:false,message:'No password configured'};

  var root=document.querySelector('[role="dialog"]')||document.body;

  function findInput(patterns){
    var inputs=root.querySelectorAll('input');
    for(var i=0;i<inputs.length;i++){
      var el=inputs[i];if(el.type==='hidden'||el.disabled)continue;
      var h=[el.type,el.name,el.id,el.placeholder,el.getAttribute('aria-label')||'',el.autocomplete].join(' ').toLowerCase();
      for(var j=0;j<patterns.length;j++){if(patterns[j].test(h))return el}
    }
    return null;
  }

  function setVal(el,v){
    if(!el)return;
    var p=el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
    var d=Object.getOwnPropertyDescriptor(p,'value');
    el.focus();
    try{d&&d.set?d.set.call(el,v):el.value=v}catch(e){el.value=v}
    el.dispatchEvent(new Event('input',{bubbles:true}));
    el.dispatchEvent(new Event('change',{bubbles:true}));
    el.dispatchEvent(new Event('blur',{bubbles:true}));
  }

  // Try to find name and password inputs
  var nameInput=findInput([/name/i,/full.?name/i,/first.?name/i,/given.?name/i]);
  if(!nameInput){
    // Fallback: first text input that's not email/password/hidden and not filled
    var all=root.querySelectorAll('input');
    for(var i=0;i<all.length;i++){
      var el=all[i];
      if(el.type==='text'&&!el.disabled&&!el.value&&!/email|code|otp|verify/i.test([el.name,el.id,el.placeholder].join(' '))){nameInput=el;break}
    }
  }
  var passInput=root.querySelector('input[type="password"]');

  if(!nameInput&&!passInput){
    window.__HERMES_PAGE_STATE__='reg_namepass_waiting';
    return{ok:false,message:'No name or password input found. URL: '+location.href};
  }

  if(nameInput&&!nameInput.value)setVal(nameInput,name);
  if(passInput&&!passInput.value)setVal(passInput,password);

  window.__HERMES_PAGE_STATE__='reg_namepass_ready';
  return{ok:true,name:!!nameInput,password:!!passInput,message:'Name + password filled'};
})();
