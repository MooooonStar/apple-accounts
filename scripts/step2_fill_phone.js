// step2_fill_phone.js
// Midtrans GoPay linking 页面: 填手机号 + 点 Link and pay
// 从 window.__CHECKOUT_HELPER_PHONE__ 读取手机号
(function run(){
  function pick(list){return list[Math.floor(Math.random()*list.length)]}
  function randomInt(min,max){return Math.floor(Math.random()*(max-min+1))+min}
  function randomPhone(){return pick(['811','812','813','821','822','823','831','851','852','853','855','856','857','858','877','878','895','896','897','898','899'])+String(randomInt(10000000,99999999))}
  function configuredPhone(){return String(window.__CHECKOUT_HELPER_PHONE__||'').replace(/\D/g,'').replace(/^62/,'')}
  var PHONE=configuredPhone()||randomPhone();
  function vis(el){if(!el)return false;var r=el.getBoundingClientRect(),s=getComputedStyle(el);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&!!(r.width||r.height||el.getClientRects().length)}
  function arr(x){return Array.prototype.slice.call(x||[])}
  function text(el){return String(el&&(el.innerText||el.textContent||el.value||el.placeholder||el.getAttribute('aria-label')||el.getAttribute('title')||el.name||el.id)||'').replace(/\s+/g,' ').trim()}
  function setVal(el,v){var p=el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,d=Object.getOwnPropertyDescriptor(p,'value');try{d&&d.set?d.set.call(el,v):el.value=v;}catch(e){el.value=v;}el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:v}));el.dispatchEvent(new Event('change',{bubbles:true}))}
  function status(msg,color){var b=document.getElementById('hermes-step2-status')||document.body.appendChild(document.createElement('div'));b.id='hermes-step2-status';b.textContent=msg;b.style.cssText='position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:'+(color||'#007aff')+';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)'}
  function score(el){var all=[el.type,el.name,el.id,el.placeholder,el.getAttribute('aria-label'),el.autocomplete].join(' ').toLowerCase();var s=0;if(!vis(el)||el.disabled||el.readOnly)return -999;if(el.type==='tel')s+=100;if(/phone|mobile|tel|msisdn|nomor|ponsel|telepon|handphone|手机号/.test(all))s+=100;if(/otp|code|验证码|pin/.test(all))s-=80;if(/email|name|address|postal|city|country|province/.test(all))s-=120;return s}

  var url=String(location.href||'');
  var body=text(document.body);
  var looksRight=/app\.midtrans\.com\/snap\//i.test(url)&&/gopay-tokenization\/linking/i.test(url)&&/Phone number/i.test(body);
  if(!looksRight)return status('当前页面不是 GoPay linking 页面: '+url,'#ff3b30');

  var inputs=arr(document.querySelectorAll('input')).sort(function(a,b){return score(b)-score(a)});
  var el=inputs[0];
  if(!el||score(el)<=0)return status('未找到手机号输入框','#ff3b30');

  el.scrollIntoView({block:'center',inline:'center'});
  el.focus();
  setVal(el,'');
  setVal(el,PHONE);
  el.blur();

  var btn=arr(document.querySelectorAll('button')).filter(function(b){
    return vis(b)&&text(b)==='Link and pay'&&!/disabled|inactive/i.test(b.className);
  })[0];
  if(!btn){
    btn=arr(document.querySelectorAll('button')).filter(function(b){
      return vis(b)&&text(b)==='Link and pay';
    })[0];
  }
  if(btn&&!/disabled|inactive/i.test(btn.className)){
    btn.scrollIntoView({block:'center',inline:'center'});
    btn.focus();
    try{btn.click()}catch(e){}
    status('已填手机号 '+PHONE+' 并点击 Link and pay','#34c759');
    return{ok:true,phone:PHONE};
  }
  status('已填手机号 '+PHONE+'，但 Link and pay 按钮未激活(disabled)，请检查手机号','#ff3b30');
  return{ok:true,phone:PHONE,buttonDisabled:true};
})();
