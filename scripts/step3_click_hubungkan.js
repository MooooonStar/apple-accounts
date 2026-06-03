// step3_click_hubungkan.js
// GoPay 授权同意页面: 点击 Hubungkan 按钮
// Hubungkan 按钮在 merchants-gws-app.gopayapi.com 的 iframe 内
// 由于跨域限制，此脚本仅检测页面状态，实际点击由 MCP 工具完成
(function run(){
  function arr(x){return Array.prototype.slice.call(x||[])}
  function text(el){return String(el&&(el.innerText||el.textContent||el.value||el.getAttribute('aria-label')||el.getAttribute('title')||el.name||el.id)||'').replace(/\s+/g,' ').trim()}
  function vis(el){if(!el)return false;var r=el.getBoundingClientRect(),s=getComputedStyle(el);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&!!(r.width||r.height||el.getClientRects().length)}
  function status(msg,color){var b=document.getElementById('hermes-step3-status')||document.body.appendChild(document.createElement('div'));b.id='hermes-step3-status';b.textContent=msg;b.style.cssText='position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:'+(color||'#ff3b30')+';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)'}

  var url=String(location.href||'');
  var body=text(document.body);

  // 场景 A: Midtrans 主页面，等待 iframe 加载
  if(/app\.midtrans\.com\/snap\//i.test(url)&&/gopay-tokenization\/linking/i.test(url)){
    var iframes=document.querySelectorAll('iframe');
    if(iframes.length>0){
      window.__HERMES_PAGE_STATE__='hubungkan_ready';
      status('GoPay iframe 已加载，请用 MCP 点击 Hubungkan 按钮','#007aff');
      return{ok:true,state:'hubungkan_ready',message:'Iframe loaded, click Hubungkan via MCP'};
    }
    status('等待 GoPay iframe 加载...','#007aff');
    return{ok:false,state:'waiting_iframe'};
  }

  status('当前页面不是 GoPay linking 页面: '+url,'#ff3b30');
  return{ok:false,state:'wrong_page'};
})();
