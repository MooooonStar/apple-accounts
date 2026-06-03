(function run(){
  function arr(x){return Array.prototype.slice.call(x||[])}
  function text(el){return String(el&&(el.innerText||el.textContent||el.value||el.placeholder||el.getAttribute('aria-label')||el.getAttribute('title')||el.name||el.id)||'').replace(/\s+/g,' ').trim()}
  function vis(el){if(!el)return false;try{var r=el.getBoundingClientRect(),s=getComputedStyle(el);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&!!(r.width||r.height||el.getClientRects().length)}catch(e){return false}}
  function status(msg,color){var b=document.getElementById('hermes-retry-status')||document.body.appendChild(document.createElement('div'));b.id='hermes-retry-status';b.textContent=msg;b.style.cssText='position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:'+(color||'#007aff')+';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)'}

  var url=String(location.href||'');
  var bodyText=text(document.body);
  var isErrorPage=/gopay-tokenization\/pay/i.test(url)&&/Failed to proceed|Please place your order again/i.test(bodyText);

  if(!isErrorPage){
    status('当前页面不是支付失败页面 (没有 Failed to proceed / Please place order again)','#ff3b30');
    return{ok:false,message:'Not an error page: '+url};
  }

  var returnBtn=arr(document.querySelectorAll('button,a,[role="button"]')).filter(function(el){
    return vis(el)&&/Return to merchant|Back to merchant|back/i.test(text(el));
  })[0];

  if(!returnBtn){
    returnBtn=arr(document.querySelectorAll('button,a,[role="button"]')).filter(function(el){
      return vis(el)&&/return|back|merchant|seller/i.test(text(el));
    })[0];
  }

  if(returnBtn){
    returnBtn.scrollIntoView({block:'center',inline:'center'});
    try{returnBtn.click()}catch(e){}
    status('已点击 "Return to merchant" 返回','#34c759');
    return{ok:true,message:'Return button clicked'};
  }

  status('未找到返回按钮。请手动回到商户页面重新下单','#ff3b30');
  return{ok:false,message:'Return button not found'};
})();
