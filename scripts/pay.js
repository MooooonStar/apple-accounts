(function run(){
  function arr(x){return Array.prototype.slice.call(x||[])}
  function text(el){return String(el&&(el.innerText||el.textContent||el.value||el.placeholder||el.getAttribute('aria-label')||el.getAttribute('title')||el.name||el.id)||'').replace(/\s+/g,' ').trim()}
  function vis(el){if(!el)return false;try{var r=el.getBoundingClientRect(),s=getComputedStyle(el);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&!!(r.width||r.height||el.getClientRects().length)}catch(e){return false}}
  function status(msg,color){var b=document.getElementById('hermes-pay-status')||document.body.appendChild(document.createElement('div'));b.id='hermes-pay-status';b.textContent=msg;b.style.cssText='position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:'+(color||'#007aff')+';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)'}

  var url=String(location.href||'');
  var bodyText=text(document.body);
  var isPayPage=/gopay-tokenization\/pay/i.test(url)&&/Pay now/i.test(bodyText);

  if(!isPayPage){
    var hasPayIframe=false;
    var frames=arr(document.querySelectorAll('iframe'));
    for(var i=0;i<frames.length;i++){
      if(/gopay-tokenization\/pay/i.test(frames[i].src||'')){hasPayIframe=true;break}
    }
    if(hasPayIframe){
      window.__HERMES_PAGE_STATE__='pay_ready';
      status('GoPay 支付页面已检测到 (在 iframe 内)。请在 Balance 确认后点击 Step 7','#007aff');
      return{ok:true,state:'pay_ready',message:'Pay iframe detected'};
    }
    status('当前页面不是支付确认页 (不包含 Pay now)','#ff3b30');
    return{ok:false,message:'Not a pay page: '+url};
  }

  var payBtn=arr(document.querySelectorAll('button')).filter(function(b){
    return vis(b)&&/^Pay now$/i.test(text(b).trim());
  })[0];

  if(!payBtn){
    payBtn=arr(document.querySelectorAll('button,[role="button"]')).filter(function(b){
      return vis(b)&&/pay now|pay/i.test(text(b));
    }).sort(function(a,b){
      var ta=text(a).trim(),tb=text(b).trim();
      return (/^Pay now$/i.test(tb)?1:0)-(/^Pay now$/i.test(ta)?1:0);
    })[0];
  }

  if(!payBtn){
    status('未找到 Pay now 按钮','#ff3b30');
    window.__HERMES_PAGE_STATE__='pay_waiting';
    return{ok:false,message:'Pay now button not found'};
  }

  window.__HERMES_PAGE_STATE__='pay_ready';
  payBtn.scrollIntoView({block:'center',inline:'center'});

  status('高亮 Pay now，请确认后让它进行下一步...','#ff3b30');

  return{ok:true,state:'pay_ready',message:'Pay now button highlighted'};
})();
