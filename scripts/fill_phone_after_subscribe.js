// fill_phone_after_subscribe.js
// 在点击 Subscribe 后的新页面填写自动生成的印尼手机号，并选中/高亮 Link and pay 按钮。
// 不自动点击继续/支付/确认按钮。
(function run(){
  function pick(list){return list[Math.floor(Math.random()*list.length)]}
  function randomInt(min,max){return Math.floor(Math.random()*(max-min+1))+min}
  function randomPhone(){return pick(['811','812','813','821','822','823','831','851','852','853','855','856','857','858','877','878','895','896','897','898','899'])+String(randomInt(10000000,99999999))}
  function configuredPhone(){return String(window.__CHECKOUT_HELPER_PHONE__||'').replace(/\D/g,'').replace(/^62/,'')}
  var PHONE=configuredPhone()||randomPhone();
  function vis(el){ if(!el) return false; var r=el.getBoundingClientRect(); var s=getComputedStyle(el); return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&!!(r.width||r.height||el.getClientRects().length); }
  function arr(x){ return Array.prototype.slice.call(x||[]); }
  function text(el){ return String(el&&(el.innerText||el.textContent||el.value||el.placeholder||el.getAttribute('aria-label')||el.getAttribute('title')||el.name||el.id)||'').replace(/\s+/g,' ').trim(); }
  function setVal(el,v){ var p=el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype; var d=Object.getOwnPropertyDescriptor(p,'value'); try{d&&d.set?d.set.call(el,v):el.value=v;}catch(e){el.value=v;} el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:v})); el.dispatchEvent(new Event('change',{bubbles:true})); }
  function score(el){ var all=[el.type,el.name,el.id,el.placeholder,el.getAttribute('aria-label'),el.autocomplete].join(' ').toLowerCase(); var s=0; if(!vis(el)||el.disabled||el.readOnly) return -999; if(el.type==='tel')s+=100; if(/phone|mobile|tel|msisdn|nomor|ponsel|telepon|handphone|手机号|手机/.test(all))s+=100; if(/otp|code|验证码|pin/.test(all))s-=80; if(/email|name|address|postal|city|country|province/.test(all))s-=120; return s; }
  function findLinkAndPayButton(){
    var url=String(location.href||'');
    var body=text(document.body);
    var looksRight=/app\.midtrans\.com\/snap\//i.test(url)&&/gopay-tokenization\/linking/i.test(url)&&/Link GoPay account/i.test(body)&&/Phone number/i.test(body);
    if(!looksRight) return null;
    var exact=arr(document.querySelectorAll('button')).filter(function(btn){ return vis(btn)&&text(btn)==='Link and pay'; });
    if(exact.length===1) return exact[0];
    return arr(document.querySelectorAll('button')).filter(function(btn){
      var cls=String(btn.className||'');
      return vis(btn)&&text(btn)==='Link and pay'&&/\bbtn\b/.test(cls)&&/\bfull\b/.test(cls)&&/\bbtn-theme\b/.test(cls);
    })[0]||null;
  }
  function selectButton(btn){
    if(!btn){ console.warn('没有找到 Link and pay 按钮'); return false; }
    try{ btn.scrollIntoView({block:'center',inline:'center'}); }catch(e){}
    try{ btn.focus(); }catch(e2){}
    btn.style.outline='5px solid #ff3b30';
    btn.style.outlineOffset='5px';
    btn.style.boxShadow='0 0 0 10px rgba(255,59,48,0.25)';
    return true;
  }
  var inputs=[].slice.call(document.querySelectorAll('input')).sort(function(a,b){return score(b)-score(a)}); var el=inputs[0];
  if(!el||score(el)<=0){ console.warn('没有找到可见手机号输入框'); return; }
  el.scrollIntoView({block:'center',inline:'center'}); el.focus(); setVal(el,''); setVal(el,PHONE); el.blur();
  el.style.outline='4px solid #34c759'; el.style.outlineOffset='4px';
  setTimeout(function(){
    var button=findLinkAndPayButton();
    var selected=selectButton(button);
    console.log('已填写手机号：', PHONE, el);
    console.log(selected?'已选中 Link and pay 按钮':'未选中 Link and pay 按钮', button);
  },300);
})();
