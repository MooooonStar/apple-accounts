(function run(){
  var code=String(window.__REGISTER_VERIFY_CODE__||'').replace(/\D/g,'');
  if(!code)return{ok:false,message:'No verification code'};

  var root=document.querySelector('[role="dialog"]')||document.body;

  function arr(x){return Array.prototype.slice.call(x||[])}
  function vis(el){if(!el)return false;try{var r=el.getBoundingClientRect(),s=getComputedStyle(el);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&!!(r.width||r.height||el.getClientRects().length)}catch(e){return false}}
  function text(el){return String(el&&(el.innerText||el.textContent||el.value||el.placeholder||el.getAttribute('aria-label')||el.getAttribute('title')||el.name||el.id)||'').replace(/\s+/g,' ').trim()}
  function click(el){if(!el)return false;try{el.scrollIntoView({block:'center',inline:'center'})}catch(e){}try{el.focus()}catch(e2){}try{el.click()}catch(e3){}return true}
  function setVal(el,v){
    var p=el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
    var d=Object.getOwnPropertyDescriptor(p,'value');
    el.focus();
    try{d&&d.set?d.set.call(el,v):el.value=v}catch(e){el.value=v}
    el.dispatchEvent(new Event('input',{bubbles:true}));
    el.dispatchEvent(new Event('change',{bubbles:true}));
    el.dispatchEvent(new Event('blur',{bubbles:true}));
  }

  var inputs=arr(root.querySelectorAll('input')).filter(vis).filter(function(el){return !el.disabled&&!el.readOnly});

  // Single input (full code)
  var codeInput=null;
  for(var i=0;i<inputs.length;i++){
    var haystack=[inputs[i].name,inputs[i].id,inputs[i].placeholder,inputs[i].getAttribute('aria-label')||'',inputs[i].autocomplete].join(' ').toLowerCase();
    if(/code|otp|verify|验证码|confirmation/i.test(haystack)&&inputs[i].type!=='email'){codeInput=inputs[i];break}
  }

  // If no match: try single text input not yet filled
  if(!codeInput){
    for(var j=0;j<inputs.length;j++){
      if(inputs[j].type==='text'&&!inputs[j].value&&!/name|first|last|email/i.test(text(inputs[j]))){codeInput=inputs[j];break}
    }
  }

  function clickContinue(){
    var buttons=arr(document.querySelectorAll('button')).filter(vis);
    var btn=buttons.find(function(button){return /^(继续|Continue)$/i.test(text(button))})||
      buttons.find(function(button){return /继续|Continue/i.test(text(button))})||
      document.querySelector('button[type="submit"]');
    if(btn)setTimeout(function(){click(btn)},300);
  }

  if(codeInput&&!codeInput.value){setVal(codeInput,code);window.__HERMES_PAGE_STATE__='reg_verify_ready';clickContinue();return{ok:true,message:'Verification code filled: '+code}}

  // Try individual digit inputs
  var digitInputs=inputs.filter(function(el){
    var ml=parseInt(el.getAttribute('maxlength'),10)||el.maxLength||0;
    var sz=parseInt(el.getAttribute('size'),10)||0;
    return(ml===1||sz===1)&&!el.value;
  }).sort(function(a,b){var ar=a.getBoundingClientRect(),br=b.getBoundingClientRect();return ar.left-br.left||ar.top-br.top});

  if(digitInputs.length>=4){
    for(var k=0;k<digitInputs.length&&k<code.length;k++){setVal(digitInputs[k],code.charAt(k))}
    window.__HERMES_PAGE_STATE__='reg_verify_ready';
    clickContinue();
    return{ok:true,digits:digitInputs.length,message:'Verification digits filled'};
  }

  window.__HERMES_PAGE_STATE__='reg_verify_waiting';
  return{ok:false,message:'No verification input found. URL: '+location.href};
})();
