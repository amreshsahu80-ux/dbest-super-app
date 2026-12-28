(function(){
'use strict';
if(window.DBEST_PARTNER_REQUEST_SOUND)return;
const path=location.pathname.toLowerCase();
const role=path.includes('vendor')?'vendor':path.includes('vaahak')?'vaahak':
  (path.includes('servicepartner')||path.includes('service-partner'))?'service':null;
if(!role)return;
const DURATION_MS=30000;
let ctx=null,interval=null,nodes=[];
const pending=new Map();
let seen=new Set();
try{seen=new Set(JSON.parse(sessionStorage.getItem('dbest_request_sound_seen_'+role)||'[]'))}catch(_){}
function unlock(){
  try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
    ctx=ctx||new A();if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }catch(_){}
}
document.addEventListener('pointerdown',unlock,{capture:true,passive:true});
function matches(key,id){return !id||key===id||key.split(':').includes(String(id))||key.includes(String(id))}
function clearEffects(){
  clearInterval(interval);interval=null;
  nodes.forEach(o=>{try{o.stop()}catch(_){}});nodes=[];
  try{navigator.vibrate?.(0)}catch(_){}
}
function stop(id){
  for(const [key,timer] of pending){
    if(matches(key,id)){clearTimeout(timer);pending.delete(key)}
  }
  if(!pending.size)clearEffects();
  window.DBEST_PARTNER_ALERTS?.dismiss?.(id);
}
function pulse(){
  try{navigator.vibrate?.(role==='vendor'?[180,120,180]:role==='vaahak'?[350,180,180]:[180,100,180,100,350])}catch(_){}
  if(!ctx||ctx.state!=='running')return;
  const notes=role==='vendor'?[740,988]:role==='vaahak'?[880,660]:[660,880,1047];
  notes.forEach((hz,i)=>{
    try{const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+i*.19;
      o.type='sine';o.frequency.value=hz;g.gain.setValueAtTime(.0001,t);
      g.gain.exponentialRampToValueAtTime(.15,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+.15);
      o.connect(g);g.connect(ctx.destination);nodes.push(o);o.onended=()=>{nodes=nodes.filter(n=>n!==o);g.disconnect()};
      o.start(t);o.stop(t+.16);
    }catch(_){}
  });
}
function start(key){
  key=String(key||'');if(!key||seen.has(key))return;
  // A connected Android receiver owns background sound. If it is disconnected,
  // keep the foreground alert available while the portal is open.
  try{const status=JSON.parse(window.DbestNativePartnerAlert?.getPushStatus?.()||'{}');
    if(status.permission&&status.enabled&&status.bound)return;
  }catch(_){}
  seen.add(key);try{sessionStorage.setItem('dbest_request_sound_seen_'+role,JSON.stringify([...seen].slice(-200)))}catch(_){}
  const timer=setTimeout(()=>{clearTimeout(timer);pending.delete(key);if(!pending.size)clearEffects()},DURATION_MS);
  pending.set(key,timer);
  if(interval===null){unlock();pulse();interval=setInterval(pulse,1200)}
}
function decided(id,nativeId){
  stop(String(id||''));
  try{window.DbestNativePartnerAlert?.stop(String(nativeId||id||''))}catch(_){}
}
window.DBEST_PARTNER_REQUEST_SOUND={start,stop,decided};
if(!window.DBestPartnerAlerts)window.DBestPartnerAlerts={postMessage:decided};
function scanVaahak(){
  if(role!=='vaahak')return;
  try{
    if(!localStorage.getItem('dbest_vaahak_live_token'))return;
    if(!localStorage.getItem('dbest_partner_alert_enabled_v1_vaahak') &&
      (!('Notification'in window)||Notification.permission!=='granted'))return;
    document.querySelectorAll('#jobs .job').forEach(el=>{
      const buttons=[...el.querySelectorAll('button')].map(b=>b.textContent||'').join(' ');
      if(!/accept/i.test(buttons)||!/(reject|decline|skip)/i.test(buttons))return;
      const key=el.getAttribute('data-job-id')||el.dataset?.id||
        (el.textContent||'').replace(/\s+/g,' ').trim().slice(0,180);
      if(key)start('vaahak:'+key);
    });
  }catch(_){}
}
if(role==='vaahak'){
  let queued=false;const queue=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;scanVaahak()})};
  const install=()=>{new MutationObserver(queue).observe(document.body,{childList:true,subtree:true});queue()};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
}
window.addEventListener('pagehide',()=>stop());
})();
