// wait_and_select_sms.js
// 在 GoPay OTP iframe 中等待 WhatsApp 倒计时结束，然后点击 "Kirim ulang via SMS" 发送短信验证码。
// 然后填写侧边栏输入的 OTP。验证码有效期过后，如果 "Kirim ulang via SMS" 再次出现，会重新发送并再次填写。
// 不点击最终确认。
(function run(){
  var start=Date.now(),max=600000,poll=1000,lastSmsAt=0,lastFillAt=0,lastFilledOtp='';
  function arr(x){return Array.prototype.slice.call(x||[])}
  function text(el){return String(el&&(el.innerText||el.textContent||el.value||el.getAttribute('aria-label')||el.getAttribute('title')||el.name||el.id)||'').replace(/\s+/g,' ').trim()}
  function vis(el){if(!el)return false;var r=el.getBoundingClientRect(),s=getComputedStyle(el);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&!!(r.width||r.height||el.getClientRects().length)}
  function dis(el){return !!(el.disabled||el.getAttribute('disabled')!==null||el.getAttribute('aria-disabled')==='true'||/disabled|inactive/i.test(String(el.className||'')))}
  function status(msg,color){var b=document.getElementById('hermes-sms-status')||document.body.appendChild(document.createElement('div'));b.id='hermes-sms-status';b.textContent=msg;b.style.cssText='position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;padding:12px 14px;border-radius:10px;background:'+(color||'#007aff')+';color:white;font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)'}
  function reactClick(el){var k=Object.keys(el).find(function(x){return /^__reactProps\$/.test(x)}),p=k&&el[k],e={bubbles:true,cancelable:true,target:el,currentTarget:el,nativeEvent:null,preventDefault:function(){},stopPropagation:function(){}};if(p&&typeof p.onClick==='function'){try{p.onClick(e);return true}catch(err){console.warn('React onClick 调用失败：',err)}}return false}
  function click(el){el.scrollIntoView({block:'center',inline:'center'});try{el.focus()}catch(e){}var r=el.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2),opts={bubbles:true,cancelable:true,view:window,button:0,buttons:1,clientX:x,clientY:y,pointerId:1,pointerType:'mouse',isPrimary:true};['pointerover','mouseover','pointerenter','mouseenter','pointermove','mousemove','pointerdown','mousedown','pointerup','mouseup','click'].forEach(function(t){try{el.dispatchEvent(/^pointer/.test(t)&&window.PointerEvent?new PointerEvent(t,opts):new MouseEvent(t,opts))}catch(e){}});try{el.click()}catch(e){};reactClick(el);var top=document.elementFromPoint(x,y);if(top&&top!==el){try{top.click()}catch(e){}reactClick(top)}}
  function clickSms(x){x.el.style.outline='5px solid #34c759';x.el.style.outlineOffset='5px';click(x.el);if(x.raw&&x.raw!==x.el)setTimeout(function(){click(x.raw)},250);setTimeout(function(){click(x.el)},500)}
  function clickable(el){var cur=el;while(cur&&cur!==document.body){var tag=(cur.tagName||'').toLowerCase(),role=cur.getAttribute&&cur.getAttribute('role'),cls=String(cur.className||'');if(tag==='button'||tag==='a'||role==='button'||/button|btn|resend|otp|sms|link/i.test(cls))return cur;cur=cur.parentElement}return el}
  function setVal(el,v){var p=el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,d=Object.getOwnPropertyDescriptor(p,'value');try{if(d&&d.set)d.set.call(el,v);else el.value=v}catch(e){el.value=v}el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:v}));el.dispatchEvent(new Event('change',{bubbles:true}))}
  function otp(){return String(window.__CHECKOUT_HELPER_OTP__||'').replace(/\D/g,'')}
  function looksRight(){var url=String(location.href||''),body=text(document.body);return /merchants-gws-app\.gopayapi\.com\/linking\/otp/i.test(url)&&/OTP/i.test(body)}
  function smsOtpPage(){return /OTP yang dikirim ke SMS|dikirim ke SMS|OTP sent to SMS|Enter OTP sent to SMS/i.test(text(document.body))}
  function countdown(){var parts=arr(document.querySelectorAll('span,div,p')).filter(vis).map(text).join(' '),m=parts.match(/\b(\d{2})\s*:\s*(\d{2})\b/);return m?m[1]+':'+m[2]:''}
  function findSms(){var byId=document.querySelector('[data-testid="resend-otp"]');if(byId&&vis(byId))return{raw:byId,el:byId,text:text(byId),score:2000,disabled:dis(byId)};return arr(document.querySelectorAll('[data-testid*="resend"],[data-testid*="otp"],button,[role="button"],a,span,div,p')).filter(vis).map(function(el){var t=text(el),all=t+' '+el.id+' '+el.className+' '+(el.getAttribute('aria-label')||'')+' '+(el.getAttribute('data-testid')||'');var exact=/resend-otp|Kirim ulang( kode)? via SMS|Kirim( ulang)? SMS|kirim ulang( kode)? via SMS|via SMS|Lewat SMS|Send( again)? via SMS|Resend( code)? via SMS/i.test(all);var s=exact?1000:/\bSMS\b/i.test(all)?300:-999;if(/resend-otp/i.test(all))s+=800;if(/Masukkin OTP|OTP dikirim|WhatsApp|dikirim ke \+62/i.test(all)&&!/resend-otp|via SMS|Lewat SMS|Resend/i.test(all))s-=600;if(t.length>40)s-=150;var target=/resend-otp/i.test(all)?el:clickable(el);if(dis(el)||dis(target))s-=300;return{raw:el,el:target,text:t,score:s,disabled:dis(el)&&dis(target)}}).filter(function(x){return x.score>-900}).sort(function(a,b){return b.score-a.score})[0]}
  function findOtpInput(){return arr(document.querySelectorAll('input,textarea')).filter(vis).filter(function(el){return !dis(el)&&!el.readOnly}).sort(function(a,b){var at=[a.type,a.name,a.id,a.placeholder,a.getAttribute('aria-label')].join(' '),bt=[b.type,b.name,b.id,b.placeholder,b.getAttribute('aria-label')].join(' ');return (/otp|code|pin|••••••/i.test(bt)?100:0)-(/otp|code|pin|••••••/i.test(at)?100:0)})[0]}
  function fillOtp(){var code=otp(),input=findOtpInput();if(!input)return false;if(!code){status('已到 OTP 输入页，请在侧边栏输入验证码并按 Enter。','#007aff');return false}if(input.value===code&&lastFilledOtp===code&&Date.now()-lastFillAt<5000)return true;input.scrollIntoView({block:'center',inline:'center'});try{input.focus()}catch(e){}setVal(input,'');setVal(input,code);input.style.outline='5px solid #34c759';input.style.outlineOffset='5px';lastFillAt=Date.now();lastFilledOtp=code;status('已填写 OTP：'+code+'。若验证码过期，将自动重新发送 SMS。','#34c759');console.log('已填写 OTP：',code,input);return true}
  function tick(){
    if(!looksRight())return console.warn('当前 frame 不是 GoPay OTP 页面：',location.href);
    var x=findSms(),left=countdown();
    if(x&&!x.disabled&&x.score>=700&&Date.now()-lastSmsAt>5000){lastSmsAt=Date.now();clickSms(x);status('已点击 SMS 发送，等待 OTP 输入框...','#34c759');console.log('已点击 SMS：',x.text,x.raw,x.el);setTimeout(tick,poll);return}
    if(smsOtpPage()){if(fillOtp()){var code=otp();status(left?'已填写 OTP：'+code+'，有效期倒计时：'+left:'已填写 OTP：'+code+'，等待可能的过期重发。','#34c759')}setTimeout(tick,poll);return}
    if(Date.now()-start>max){status('等待 SMS 超时','#ff3b30');console.warn('等待 SMS 超时');return}
    status(left?'等待倒计时结束：'+left:'等待 SMS 选项出现或验证码过期...','#007aff');
    setTimeout(tick,poll);
  }
  tick();
})();
