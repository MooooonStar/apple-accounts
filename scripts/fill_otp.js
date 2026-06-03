// fill_otp.js (updated)
// GoPay OTP 页面: 检测 + 填写验证码
// OTP 输入框在跨域 iframe 内，脚本负责检测，实际填入需 MCP 工具
(function run() {
  function arr(x){return Array.prototype.slice.call(x||[])}
  function status(msg,color,id){var b=document.getElementById(id||'hermes-otp-status')||document.body.appendChild(document.createElement('div'));b.id=id||'hermes-otp-status';b.textContent=msg;b.style.cssText='position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:'+(color||'#007aff')+';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)'}

  var url=String(location.href||'');
  var code=String(window.__CHECKOUT_HELPER_OTP__||'').replace(/\D/g,'');

  // 场景 A: 直接在 OTP 页面（同域，极少见）
  if(/merchants-gws-app\.gopayapi\.com\/linking\/otp/i.test(url)){
    var input=arr(document.querySelectorAll('input,textarea')).filter(function(el){
      try{var r=el.getBoundingClientRect(),s=getComputedStyle(el);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&!!(r.width||r.height||el.getClientRects().length)&&!el.disabled&&!el.readOnly}catch(e){return false}
    }).sort(function(a,b){
      var at=[a.type,a.name,a.id,a.placeholder,a.getAttribute('aria-label')].join(' '),bt=[b.type,b.name,b.id,b.placeholder,b.getAttribute('aria-label')].join(' ');
      return (/otp|code|pin|kode|••••••/i.test(bt)?100:0)-(/otp|code|pin|kode|••••••/i.test(at)?100:0)
    })[0];
    if(!input)return{ok:false,message:'No OTP input found'};
    if(!code){
      return{ok:false,message:'Set window.__CHECKOUT_HELPER_OTP__'};
    }
    var p=HTMLInputElement.prototype,d=Object.getOwnPropertyDescriptor(p,'value');
    input.focus();
    try{d&&d.set?d.set.call(input,code):input.value=code}catch(e){input.value=code}
    input.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:code}));
    input.dispatchEvent(new Event('change',{bubbles:true}));
    status('已填写 OTP: '+code,'#34c759');
    return{ok:true,message:'OTP filled: '+code};
  }

  // 场景 B: 在 Midtrans 主页面，OTP 在跨域 iframe 内
  if(/app\.midtrans\.com\/snap\//i.test(url)){
    var iframes=arr(document.querySelectorAll('iframe'));
    var hasOtpIframe=false;
    for(var i=0;i<iframes.length;i++){
      if(/merchants-gws-app\.gopayapi\.com\/linking\/otp/i.test(iframes[i].src||'')){hasOtpIframe=true;break}
    }
    if(hasOtpIframe){
      window.__HERMES_PAGE_STATE__=code&&code.length===6?'otp_ready':'otp_waiting';
      if(!code)status('OTP 页面已检测到！设置 window.__CHECKOUT_HELPER_OTP__ = "验证码"','#ff3b30');
      else status('OTP 已设置: '+code+'，请用 MCP 填入 iframe','#34c759');
      return{ok:true,state:window.__HERMES_PAGE_STATE__,otp:code||null};
    }
    return{ok:false,message:'No OTP iframe found'};
  }

  return{ok:false,message:'Not an OTP page: '+url};
})();
