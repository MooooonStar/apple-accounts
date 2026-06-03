// fill_pin.js (updated)
// GoPay PIN 页面: 检测 + 填写 6 位 PIN
// PIN 输入框在 pin-web-client.gopayapi.com 的跨域 iframe 内
// 脚本负责检测页面状态，MCP 工具负责填入 6 个数字框
(function run() {
  function arr(x){return Array.prototype.slice.call(x||[])}
  function status(msg,color,id){var b=document.getElementById('hermes-pin-status')||document.body.appendChild(document.createElement('div'));b.id='hermes-pin-status';b.textContent=msg;b.style.cssText='position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:'+(color||'#007aff')+';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)'}

  var url=String(location.href||'');
  var pin=String(window.__CHECKOUT_HELPER_PIN__||'').replace(/\D/g,'');

  // 场景 A: 直接在 PIN 页面（同域）
  if(/pin-web-client\.gopayapi\.com\/auth\/pin\/verify/i.test(url)){
    function vis(el){if(!el)return false;var r=el.getBoundingClientRect(),s=getComputedStyle(el);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&!!(r.width||r.height||el.getClientRects().length)}
    function dis(el){return !!(el.disabled||el.getAttribute('disabled')!==null||el.getAttribute('aria-disabled')==='true')}
    function setVal(el,v){var p=el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,d=Object.getOwnPropertyDescriptor(p,'value');try{if(d&&d.set)d.set.call(el,v);else el.value=v}catch(e){el.value=v}el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:v}));el.dispatchEvent(new Event('change',{bubbles:true}))}

    var inputs=arr(document.querySelectorAll('input')).filter(function(el){
      if(!vis(el)||dis(el)||el.readOnly)return false;
      var ml=parseInt(el.getAttribute('maxlength'),10)||el.maxLength||0;
      var sz=parseInt(el.getAttribute('size'),10)||0;
      return ml===1||sz===1||(String(el.value||'').length<2&&!el.name&&!el.id);
    }).sort(function(a,b){var ar=a.getBoundingClientRect(),br=b.getBoundingClientRect();return ar.left-br.left||ar.top-br.top});

    if(inputs.length<6){
      window.__HERMES_PAGE_STATE__='pin_waiting';
      return{ok:false,found:inputs.length,message:'Not enough PIN inputs ('+inputs.length+'/6)'};
    }
    if(!pin||pin.length!==6){
      window.__HERMES_PAGE_STATE__='pin_waiting';
      return{ok:false,message:'Set window.__CHECKOUT_HELPER_PIN__ = "6位PIN"'};
    }

    window.__HERMES_PAGE_STATE__='pin_ready';
    inputs.forEach(function(el,i){setVal(el,pin.charAt(i))});
    inputs[0].scrollIntoView({block:'center',inline:'center'});
    try{inputs[0].focus()}catch(e){}
    status('已填写 PIN: '+pin,'#34c759');
    return{ok:true,message:'PIN filled: '+pin};
  }

  // 场景 B: 在 Midtrans 主页面，PIN 在跨域 iframe 内
  if(/app\.midtrans\.com\/snap\//i.test(url)){
    var iframes=arr(document.querySelectorAll('iframe'));
    var hasPinIframe=false;
    for(var i=0;i<iframes.length;i++){
      if(/pin-web-client\.gopayapi\.com\/auth\/pin\/verify/i.test(iframes[i].src||'')){hasPinIframe=true;break}
    }
    if(hasPinIframe){
      window.__HERMES_PAGE_STATE__=pin&&pin.length===6?'pin_ready':'pin_waiting';
      if(!pin||pin.length!==6)status('PIN 页面已检测到！设置 window.__CHECKOUT_HELPER_PIN__ = "6位PIN"','#ff3b30');
      else status('PIN 已设置: '+pin+'，请用 MCP 逐个填入 6 个数字框','#34c759');
      return{ok:true,state:window.__HERMES_PAGE_STATE__,pin:pin||null};
    }
    return{ok:false,message:'No PIN iframe found'};
  }

  return{ok:false,message:'Not a PIN page: '+url};
})();
