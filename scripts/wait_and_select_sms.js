// wait_and_select_sms.js
// 等待 SMS 选项可用后选择/点击 SMS 发送验证码。不返回值；不填写验证码；不点最终确认。
(function run(){
  var start=Date.now(), max=180000, poll=1000;
  function text(el){return String((el.innerText||el.textContent||el.value||el.getAttribute('aria-label')||el.getAttribute('title')||el.name||el.id||'')).replace(/\s+/g,' ').trim()}
  function vis(el){if(!el)return false;var r=el.getBoundingClientRect(),s=getComputedStyle(el);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&!!(r.width||r.height||el.getClientRects().length)}
  function dis(el){return !!(el.disabled||el.getAttribute('disabled')!==null||el.getAttribute('aria-disabled')==='true'||/disabled|inactive/i.test(String(el.className||'')))}
  function click(el){el.scrollIntoView({block:'center',inline:'center'});try{el.focus()}catch(e){};['pointerdown','mousedown','pointerup','mouseup','click'].forEach(function(t){try{el.dispatchEvent(new MouseEvent(t,{bubbles:true,cancelable:true,view:window}))}catch(e){}});try{el.click()}catch(e){}}
  function status(msg,color){var b=document.getElementById('hermes-sms-status')||document.body.appendChild(document.createElement('div'));b.id='hermes-sms-status';b.textContent=msg;b.style.cssText='position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:'+(color||'#007aff')+';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)'}
  function find(){return [].slice.call(document.querySelectorAll('button,[role="button"],[role="radio"],input,label,a,div,span')).filter(vis).map(function(el){var t=text(el),all=(t+' '+el.id+' '+el.className+' '+(el.getAttribute('aria-label')||''));var s=/\bsms\b|text message|send sms|kirim sms|via sms|短信/i.test(all)?1000:-999;if(/whatsapp|email|call|voice|电话|邮箱/i.test(all))s-=500;if(dis(el))s-=300;return{el:el,text:t,score:s,disabled:dis(el)}}).filter(function(x){return x.score>-900}).sort(function(a,b){return b.score-a.score})[0]}
  function tick(){var x=find(); if(x&&!x.disabled){x.el.style.outline='5px solid #34c759';click(x.el);status('已选择/点击 SMS，请查看短信验证码。','#34c759');console.log('已选择 SMS：',x.text,x.el);return} if(Date.now()-start>max){status('等待 SMS 超时','#ff3b30');console.warn('等待 SMS 超时');return} status(x?'找到 SMS 但暂不可用，继续等待...':'等待 SMS 选项出现...','#007aff'); setTimeout(tick,poll)}
  tick();
})();
