(function run(){
  var email=String(window.__REGISTER_EMAIL__||'').trim();
  if(!email)return{ok:false,message:'No email configured'};

  function vis(el){if(!el)return false;try{var r=el.getBoundingClientRect(),s=getComputedStyle(el);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&!!(r.width||r.height||el.getClientRects().length)}catch(e){return false}}
  function text(el){return String(el&&(el.innerText||el.textContent||el.value||el.placeholder||el.getAttribute('aria-label')||el.getAttribute('title')||el.name||el.id)||'').replace(/\s+/g,' ').trim()}
  function click(el){if(!el)return false;try{el.scrollIntoView({block:'center',inline:'center'})}catch(e){}try{el.focus()}catch(e2){}try{el.click()}catch(e3){}return true}

  var root=document.querySelector('[role="dialog"]')||document.body;
  var input=root.querySelector('input[type="email"]')||document.querySelector('input[type="email"]');
  if(!input)return{ok:false,message:'No email input'};

  var p=HTMLInputElement.prototype,d=Object.getOwnPropertyDescriptor(p,'value');
  input.focus();
  try{d&&d.set?d.set.call(input,email):input.value=email}catch(e){input.value=email}
  input.dispatchEvent(new Event('input',{bubbles:true}));
  input.dispatchEvent(new Event('change',{bubbles:true}));
  input.dispatchEvent(new Event('blur',{bubbles:true}));

  window.__HERMES_PAGE_STATE__='reg_email_ready';
  var buttons=Array.prototype.slice.call(root.querySelectorAll('button')).filter(vis);
  var btn=buttons.find(function(button){return /^(继续|Continue)$/i.test(text(button))})||
    buttons.find(function(button){return /继续|Continue/i.test(text(button))})||
    document.querySelector('button[type="submit"]');
  if(btn){setTimeout(function(){click(btn)},300);return{ok:true,message:'Email filled and continue clicked: '+email}}
  return{ok:true,message:'Email filled: '+email};
})();
