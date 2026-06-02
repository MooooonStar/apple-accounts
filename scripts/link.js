// link.js
// 高亮当前 GoPay linking 页面的 Link and pay / Hubungkan 按钮。不自动点击。
(function run(){
  function arr(x){return Array.prototype.slice.call(x||[])}
  function text(el){return String(el&&(el.innerText||el.textContent||el.value||el.getAttribute('aria-label')||el.getAttribute('title')||el.name||el.id)||'').replace(/\s+/g,' ').trim()}
  function vis(el){if(!el)return false;var r=el.getBoundingClientRect(),s=getComputedStyle(el);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&!!(r.width||r.height||el.getClientRects().length)}
  function status(msg,color){var b=document.getElementById('hermes-link-status')||document.body.appendChild(document.createElement('div'));b.id='hermes-link-status';b.textContent=msg;b.style.cssText='position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:'+(color||'#ff3b30')+';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)'}
  function looksRight(){var url=String(location.href||''),body=text(document.body);return /app\.midtrans\.com\/snap\//i.test(url)&&/gopay-tokenization\/linking/i.test(url)&&/Phone number/i.test(body)||/merchants-gws-app\.gopayapi\.com\/(app\/authorize|linking\/consent)/i.test(url)&&/Hubungkan GoPay|Dengan menghubungkan|Nomor ini bakal/i.test(body)}
  function find(){return arr(document.querySelectorAll('button,[role="button"]')).filter(vis).map(function(el){var t=text(el),s=/^Hubungkan$/.test(t)?1000:/^Link and pay$/.test(t)?900:/Hubungkan|Link and pay/i.test(t)?500:-999;return{el:el,text:t,score:s}}).filter(function(x){return x.score>-900}).sort(function(a,b){return b.score-a.score})[0]}
  function highlight(x){x.el.scrollIntoView({block:'center',inline:'center'});try{x.el.focus()}catch(e){}x.el.style.outline='5px solid #ff3b30';x.el.style.outlineOffset='5px';x.el.style.boxShadow='0 0 0 10px rgba(255,59,48,.25)';status('已定位按钮：'+x.text+'。请你本人手动点击。','#ff3b30');console.log('已高亮 linking 按钮：',x.text,x.el)}
  if(!looksRight())return console.warn('当前 frame 不是 GoPay linking 页面：',location.href);
  var x=find();
  if(!x)return status('没有找到 Hubungkan / Link and pay 按钮','#ff3b30');
  highlight(x);
})();
