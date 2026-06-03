// step4_otp.js
// GoPay OTP 页面检测 + 填写
// OTP 输入框在 merchants-gws-app.gopayapi.com 的跨域 iframe 内
// 脚本检测 iframe URL 变化判断当前是否为 OTP 页面
// 设置 window.__CHECKOUT_HELPER_OTP__ 后，MCP 工具填入 iframe 内的输入框
(function run(){
  var start=Date.now(),max=600000,poll=1000,lastState='',checkedOnce=false;
  function arr(x){return Array.prototype.slice.call(x||[])}
  function text(el){return String(el&&(el.innerText||el.textContent||el.value||el.placeholder||el.getAttribute('aria-label')||el.getAttribute('title')||el.name||el.id)||'').replace(/\s+/g,' ').trim()}
  function status(msg,color,id){var b=document.getElementById(id||'hermes-step4-status')||document.body.appendChild(document.createElement('div'));b.id=id||'hermes-step4-status';b.textContent=msg;b.style.cssText='position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:'+(color||'#007aff')+';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)'}

  // 通过 iframe src 属性检测 OTP 页面（不跨域读取 contentDocument）
  function detectState(){
    var iframes=arr(document.querySelectorAll('iframe'));
    var otpIframe=null,pinIframe=null;
    for(var i=0;i<iframes.length;i++){
      var src=iframes[i].src||'';
      if(/merchants-gws-app\.gopayapi\.com\/linking\/otp/i.test(src)){otpIframe=iframes[i];}
      if(/pin-web-client\.gopayapi\.com\/auth\/pin\/verify/i.test(src)){pinIframe=iframes[i];}
    }
    if(otpIframe)return{state:'otp',element:otpIframe};
    if(pinIframe)return{state:'pin',element:pinIframe};
    return{state:'unknown'};
  }

  function tick(){
    var det=detectState();
    if(det.state==='otp'){
      var code=String(window.__CHECKOUT_HELPER_OTP__||'').replace(/\D/g,'');
      if(!checkedOnce){
        status('OTP 页面已检测到！请查收 WhatsApp 验证码。\n在控制台设置: window.__CHECKOUT_HELPER_OTP__ = "你的6位码"','#ff3b30','hermes-step4-status');
        window.__HERMES_PAGE_STATE__='otp_waiting';
        checkedOnce=true;
      }
      if(code&&code.length===6){
        window.__HERMES_PAGE_STATE__='otp_ready';
        status('OTP 已设置: '+code+'，请用 MCP 填入 iframe 输入框','#34c759','hermes-step4-status');
        checkedOnce=false;
        return;
      }
      setTimeout(tick,poll);
      return;
    }
    if(det.state==='pin'){
      status('已跳转到 PIN 页面，运行 fill_pin.js','#007aff','hermes-step4-status');
      window.__HERMES_PAGE_STATE__='pin_ready';
      return;
    }
    if(Date.now()-start>max){status('等待 OTP 超时','#ff3b30','hermes-step4-status');return}
    if(!checkedOnce){status('等待 GoPay OTP 页面加载...','#007aff','hermes-step4-status')}
    setTimeout(tick,poll);
  }
  tick();
})();
