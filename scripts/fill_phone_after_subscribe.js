// fill_phone_after_subscribe.js
// 在点击 Subscribe 后的新页面填写手机号 12345677。不返回值；不点击继续/支付/确认按钮。
(function run(){
  var PHONE='12345677';
  function vis(el){ if(!el) return false; var r=el.getBoundingClientRect(); var s=getComputedStyle(el); return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&!!(r.width||r.height||el.getClientRects().length); }
  function setVal(el,v){ var p=el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype; var d=Object.getOwnPropertyDescriptor(p,'value'); try{d&&d.set?d.set.call(el,v):el.value=v;}catch(e){el.value=v;} el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:v})); el.dispatchEvent(new Event('change',{bubbles:true})); }
  function score(el){ var all=[el.type,el.name,el.id,el.placeholder,el.getAttribute('aria-label'),el.autocomplete].join(' ').toLowerCase(); var s=0; if(!vis(el)||el.disabled||el.readOnly) return -999; if(el.type==='tel')s+=100; if(/phone|mobile|tel|msisdn|nomor|ponsel|telepon|handphone|手机号|手机/.test(all))s+=100; if(/otp|code|验证码|pin/.test(all))s-=80; if(/email|name|address|postal|city|country|province/.test(all))s-=120; return s; }
  var inputs=[].slice.call(document.querySelectorAll('input')).sort(function(a,b){return score(b)-score(a)}); var el=inputs[0];
  if(!el||score(el)<=0){ console.warn('没有找到可见手机号输入框'); return; }
  el.scrollIntoView({block:'center',inline:'center'}); el.focus(); setVal(el,''); setVal(el,PHONE); el.blur();
  el.style.outline='4px solid #34c759'; el.style.outlineOffset='4px';
  console.log('已填写手机号：', PHONE, el);
})();
