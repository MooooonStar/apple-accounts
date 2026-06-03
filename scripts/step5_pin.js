// step5_pin.js
// GoPay PIN 页面检测 + 填写
// PIN 6 个输入框在 pin-web-client.gopayapi.com 的跨域 iframe 内
// 脚本检测 iframe src 判断是否为 PIN 页面
// 设置 window.__CHECKOUT_HELPER_PIN__ 后，MCP 工具逐个填入 6 位数字
(function run(){
  function arr(x){return Array.prototype.slice.call(x||[])}
  function status(msg,color,id){var b=document.getElementById(id||'hermes-step5-status')||document.body.appendChild(document.createElement('div'));b.id=id||'hermes-step5-status';b.textContent=msg;b.style.cssText='position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:'+(color||'#007aff')+';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)'}

  function detectState(){
    var iframes=arr(document.querySelectorAll('iframe'));
    for(var i=0;i<iframes.length;i++){
      var src=iframes[i].src||'';
      if(/pin-web-client\.gopayapi\.com\/auth\/pin\/verify/i.test(src)){
        return{state:'pin',src:src};
      }
      if(/merchants-gws-app\.gopayapi\.com\/linking\/otp/i.test(src)){
        return{state:'otp',src:src};
      }
    }
    return{state:'unknown'};
  }

  var det=detectState();
  if(det.state!=='pin'){
    status('当前不是 GoPay PIN 页面 (检测到: '+det.state+')','#ff3b30','hermes-step5-status');
    return{ok:false,state:det.state};
  }

  var pin=String(window.__CHECKOUT_HELPER_PIN__||'').replace(/\D/g,'');
  if(!pin||pin.length!==6){
    status('PIN 页面已检测到！请在控制台设置: window.__CHECKOUT_HELPER_PIN__ = "你的6位PIN"','#ff3b30','hermes-step5-status');
    window.__HERMES_PAGE_STATE__='pin_waiting';
    return{ok:false,state:'pin_waiting'};
  }

  window.__HERMES_PAGE_STATE__='pin_ready';
  status('PIN 已设置: '+pin+'，请用 MCP 逐个填入 6 个输入框','#34c759','hermes-step5-status');
  return{ok:true,state:'pin_ready',pin:pin};
})();
