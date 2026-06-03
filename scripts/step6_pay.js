// step6_pay.js
// GoPay 支付确认页面: 点击 Pay now 完成支付
(function run(){
  function arr(x){return Array.prototype.slice.call(x||[])}
  function text(el){return String(el&&(el.innerText||el.textContent||el.value||el.placeholder||el.getAttribute('aria-label')||el.getAttribute('title')||el.name||el.id)||'').replace(/\s+/g,' ').trim()}
  function vis(el){if(!el)return false;var r=el.getBoundingClientRect(),s=getComputedStyle(el);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&!!(r.width||r.height||el.getClientRects().length)}
  function status(msg,color){var b=document.getElementById('hermes-step6-status')||document.body.appendChild(document.createElement('div'));b.id='hermes-step6-status';b.textContent=msg;b.style.cssText='position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:'+(color||'#007aff')+';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)'}

  var url=String(location.href||'');
  var body=text(document.body);
  var looksRight=/app\.midtrans\.com\/snap\//i.test(url)&&/gopay-tokenization\/pay/i.test(url)&&/Pay now/i.test(body);
  if(!looksRight){
    status('当前页面不是 GoPay 支付确认页: '+url,'#ff3b30');
    return{ok:false};
  }

  var btn=arr(document.querySelectorAll('button')).filter(function(b){
    return vis(b)&&/Pay now/i.test(text(b));
  })[0];
  if(!btn){
    status('未找到 Pay now 按钮','#ff3b30');
    return{ok:false};
  }

  btn.scrollIntoView({block:'center',inline:'center'});
  try{btn.focus()}catch(e){}
  try{btn.click()}catch(e){}
  status('已点击 Pay now，等待支付结果...','#34c759');
  return{ok:true};
})();
