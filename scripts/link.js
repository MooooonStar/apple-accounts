// link.js (updated)
// GoPay 授权同意页面: 检测 + 点击 Hubungkan 按钮
// Hubungkan 在跨域 iframe 内，脚本负责检测，由 MCP 工具点击
(function run(){
  function arr(x){return Array.prototype.slice.call(x||[])}
  function text(el){return String(el&&(el.innerText||el.textContent||el.value||el.getAttribute('aria-label')||el.getAttribute('title')||el.name||el.id)||'').replace(/\s+/g,' ').trim()}
  function vis(el){if(!el)return false;var r=el.getBoundingClientRect(),s=getComputedStyle(el);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&!!(r.width||r.height||el.getClientRects().length)}
  function status(msg,color){var b=document.getElementById('hermes-link-status')||document.body.appendChild(document.createElement('div'));b.id='hermes-link-status';b.textContent=msg;b.style.cssText='position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:'+(color||'#ff3b30')+';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)'}

  var url=String(location.href||'');
  var body=text(document.body);
  var isMidtrans=/app\.midtrans\.com\/snap\//i.test(url)&&/gopay-tokenization\/linking/i.test(url)&&/Phone number/i.test(body);
  var isGopay=/merchants-gws-app\.gopayapi\.com\/(app\/authorize|linking\/consent)/i.test(url)&&/Hubungkan GoPay|Dengan menghubungkan|Nomor ini bakal/i.test(body);

  if(isGopay){
    var btn=arr(document.querySelectorAll('button,[role="button"]')).filter(vis).sort(function(a,b){
      var ta=text(a),tb=text(b);
      return (/^Hubungkan$/.test(tb)?1:0)-(/^Hubungkan$/.test(ta)?1:0);
    })[0];
    if(btn&&/Hubungkan/i.test(text(btn))){
      btn.scrollIntoView({block:'center',inline:'center'});

      try{btn.click()}catch(e){}
      status('已点击 Hubungkan','#34c759');
      return{ok:true,clicked:'Hubungkan'};
    }
    status('未找到 Hubungkan 按钮','#ff3b30');
    return{ok:false};
  }

  if(isMidtrans){
    var iframes=document.querySelectorAll('iframe');
    status('GoPay iframe 已加载 ('+iframes.length+'个)，请用 MCP 点击 Hubungkan','#007aff');
    window.__HERMES_PAGE_STATE__='hubungkan_ready';
    return{ok:true,state:'hubungkan_ready',message:'Use MCP to click Hubungkan in iframe'};
  }

  status('当前页面不是 GoPay linking 页面: '+url,'#ff3b30');
  return{ok:false,message:'Wrong page: '+url};
})();
