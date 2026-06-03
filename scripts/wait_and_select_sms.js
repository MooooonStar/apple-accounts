// wait_and_select_sms.js (updated)
// GoPay OTP 页面检测 + 自动填写
// OTP 输入框在跨域 iframe 内，脚本检测 iframe.src 判断状态
// 实际填写需 MCP 工具直接操作 iframe 内元素
(function run(){
  var start=Date.now(),max=600000,poll=1000,checkedOnce=false;
  function arr(x){return Array.prototype.slice.call(x||[])}
  function status(msg,color,id){var b=document.getElementById('hermes-sms-status')||document.body.appendChild(document.createElement('div'));b.id='hermes-sms-status';b.textContent=msg;b.style.cssText='position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:'+(color||'#007aff')+';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)'}

  function detect(){
    var url=String(location.href||'');
    var iframes=arr(document.querySelectorAll('iframe'));
    for(var i=0;i<iframes.length;i++){
      var src=iframes[i].src||'';
      if(/merchants-gws-app\.gopayapi\.com\/linking\/otp/i.test(src))return'otp';
      if(/pin-web-client\.gopayapi\.com\/auth\/pin\/verify/i.test(src))return'pin';
    }
    if(/merchants-gws-app\.gopayapi\.com\/linking\/otp/i.test(url))return'otp_direct';
    if(/pin-web-client\.gopayapi\.com\/auth\/pin\/verify/i.test(url))return'pin_direct';
    return'unknown';
  }

  function tick(){
    var d=detect(),code=String(window.__CHECKOUT_HELPER_OTP__||'').replace(/\D/g,'');
    if(d==='otp'||d==='otp_direct'){
      if(!checkedOnce){
        status('OTP 页面已检测！查收 WhatsApp，设置 window.__CHECKOUT_HELPER_OTP__ = "验证码"','#ff3b30');
        window.__HERMES_PAGE_STATE__='otp_waiting';checkedOnce=true;
      }
      if(code&&code.length===6){
        window.__HERMES_PAGE_STATE__='otp_ready';
        status('OTP 已设置: '+code+'，MCP 填入 iframe','#34c759');
        return;
      }
      setTimeout(tick,poll);return;
    }
    if(d==='pin'||d==='pin_direct'){
      var _pin=String(window.__CHECKOUT_HELPER_PIN__||'').replace(/\D/g,'');
      window.__HERMES_PAGE_STATE__=_pin&&_pin.length===6?'pin_ready':'pin_waiting';
      status(_pin&&_pin.length===6?'已检测到 PIN 页面，PIN 已准备':'已跳转到 PIN 页面，请在侧边栏填写 PIN',_pin&&_pin.length===6?'#007aff':'#ff3b30');
      return;
    }
    if(Date.now()-start>max){status('等待 OTP 超时','#ff3b30');return}
    if(!checkedOnce)status('等待 GoPay OTP 页面...','#007aff');
    setTimeout(tick,poll);
  }
  tick();
})();
