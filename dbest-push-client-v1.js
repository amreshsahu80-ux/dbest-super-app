;(()=>{if(window.DBEST_DOM_WORK)return;
window.DBEST_DOM_WORK={watch(selector,run){
 let queued=false;
 const schedule=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;run()})};
 const matches=n=>n.nodeType===1&&(n.matches(selector)||!!n.querySelector(selector));
 const observer=new MutationObserver(records=>{for(const r of records){if([...r.addedNodes,...r.removedNodes].some(matches)){schedule();break}}});
 observer.observe(document.documentElement,{childList:true,subtree:true});return {observer,schedule};
}};
})();
(function(){
'use strict';
const cfg=window.DBEST_RUNTIME_CONFIG||{},BASE=String(cfg.supabaseUrl||'').replace(/\/$/,''),KEY=String(cfg.supabasePublishableKey||'');
const supportsPush=!!(BASE&&KEY&&('serviceWorker'in navigator)&&('PushManager'in window)&&('Notification'in window));
const API=BASE+'/functions/v1/push-notification-live';
const path=location.pathname.toLowerCase();
function ident(){
  try{
    if(path.includes('vendor')){const t=localStorage.getItem('dbest_vendor_live_token')||'';return t?{type:'Vendor',token:t,header:'x-vendor-token'}:null}
    if(path.includes('vaahak')){const t=localStorage.getItem('dbest_vaahak_live_token')||'';return t?{type:'Vaahak',token:t,header:'x-vaahak-token'}:null}
    if(path.includes('servicepartner')||path.includes('service-partner')){const t=localStorage.getItem('dbest_partner_live_token')||'';return t?{type:'Service Partner',token:t,header:'x-dbest-partner-token'}:null}
    if(path.includes('superadmin')){const t=sessionStorage.getItem('dbest_territory_admin_token')||'';return t?{type:'Distributor',token:t,header:'x-dbest-territory-admin-token'}:null}
    if(path==='/owner'||path.startsWith('/owner/')){const t=sessionStorage.getItem('dbest_owner_session_token')||'';return t?{type:'Owner',token:t,header:'x-dbest-owner-token'}:null}
    const t=localStorage.getItem('dbest_member_live_token')||'';return t?{type:'Member',token:t,header:'x-dbest-member-token'}:null;
  }catch(_){return null}
}
function headers(id){const h={apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json'};if(id?.token)h[id.header]=id.token;return h}
async function call(body,id){const r=await fetch(API,{method:'POST',cache:'no-store',headers:headers(id),body:JSON.stringify(body)}),d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||d.detail||('HTTP '+r.status));return d}
function b64(s){const pad='='.repeat((4-s.length%4)%4),b=(s+pad).replace(/-/g,'+').replace(/_/g,'/'),raw=atob(b);return Uint8Array.from([...raw].map(c=>c.charCodeAt(0)))}
function sameKey(buf,expected){try{if(!buf)return false;const a=new Uint8Array(buf),b=b64(expected);if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true}catch(_){return false}}
async function ensure(){
  const id=ident();if(!id)return {ok:false,reason:'not_logged_in'};
  const reg=await navigator.serviceWorker.register('/dbest-sw.js',{scope:'/'});
  const pk=await call({action:'public_key'},id);if(!pk.publicKey)throw Error('Push key unavailable');
  let sub=await reg.pushManager.getSubscription();
  if(sub&&!sameKey(sub.options?.applicationServerKey,pk.publicKey)){try{await call({action:'unregister',endpoint:sub.endpoint},id)}catch(_){}try{await sub.unsubscribe()}catch(_){}sub=null}
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(pk.publicKey)});
  const d=await call({action:'register',subscription:sub.toJSON(),userAgent:navigator.userAgent,platform:navigator.userAgentData?.platform||navigator.platform||''},id);
  return {...d,subscription:sub};
}
async function enable(){
  if(Notification.permission==='denied'){alert('Notifications are blocked for DBest in your browser settings. Please allow notifications for dbest4u.com.');return}
  const p=Notification.permission==='granted'?'granted':await Notification.requestPermission();
  if(p!=='granted')return;
  try{await ensure();update();notice('DBest push notifications enabled.')}catch(e){console.error(e);notice('Push setup could not be completed. Please try again.',false)}
}
async function disable(){
  const id=ident();if(!id)return;
  try{const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();if(sub){await call({action:'unregister',endpoint:sub.endpoint},id);await sub.unsubscribe()}update();notice('DBest push notifications disabled.')}catch(e){console.error(e)}
}
function notice(t,ok=true){let n=document.getElementById('dbestPushToast');if(!n){n=document.createElement('div');n.id='dbestPushToast';n.style.cssText='position:fixed;left:14px;right:14px;bottom:76px;max-width:520px;margin:auto;z-index:2147483647;padding:12px 14px;border-radius:14px;font:800 13px system-ui;box-shadow:0 12px 35px #0003';document.body.appendChild(n)}n.textContent=t;n.style.background=ok?'#eafff3':'#fff0f0';n.style.color=ok?'#146b43':'#9b2525';n.style.display='block';clearTimeout(n._t);n._t=setTimeout(()=>n.style.display='none',3500)}
async function update(){const b=document.getElementById('dbestPushEnable');if(!b)return;let on=false;try{const reg=await navigator.serviceWorker.getRegistration('/');on=Notification.permission==='granted'&&!!(await reg?.pushManager.getSubscription())}catch(_){}b.textContent=on?'🔔 Push ON':'🔔 Enable Push';b.style.background=on?'#176b42':'#175cff';b.onclick=on?disable:enable}
function isMemberHome(){if(!isMemberApp())return false;const overlay=document.querySelector("#m > .sectionOverlay");if(!overlay)return true;const r=overlay.getBoundingClientRect();return getComputedStyle(overlay).display==="none"||r.width<innerWidth*.8||r.height<innerHeight*.8}
function isMemberApp(){const id=ident();return !!(id&&id.type==='Member'&&(path==='/'||path==='/index.html'))}
function removeFloating(){
  // Keep the notification control available on the member home screen. Saathi
  // has its own dock position and must not hide the user's notification entry.
  const nodes=document.querySelectorAll('button,a,[role="button"],[aria-label*="notification" i],[title*="notification" i],[data-tooltip*="notification" i],img[alt*="notification" i]');
  for(const n of nodes){
    if(n.id==='dbestPushEnable'||n.id==='dbestPushToast'||n.closest?.('#dbestVaahakPushPrompt'))continue;
    const label=[n.getAttribute('aria-label'),n.getAttribute('title'),n.getAttribute('data-tooltip'),n.getAttribute('alt'),n.textContent].filter(Boolean).join(' ').replace(/\s+/g,' ').trim();
    if(!/notification|push|alert|🔔/i.test(label)&&!n.hasAttribute('data-dbest-home-notification-hidden'))continue;
    const r=n.getBoundingClientRect(),s=getComputedStyle(n);
    if(!r.width||!r.height||s.display==='none'||s.visibility==='hidden')continue;
    const labelledNotification=/\b(?:notifications?|push|alerts?)\b/i.test(label);
    const bellOnly=label.includes('🔔')&&label.length<80;
    const green=/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(s.backgroundColor||'');
    const visualBell=!!(green&&Number(green[2])>Number(green[1])*1.25&&Number(green[2])>Number(green[3])*.9&&r.width>=42&&r.width<=112&&r.height>=42&&r.height<=112&&r.width/r.height>.72&&r.width/r.height<1.3&&r.left<innerWidth*.24&&r.top>innerHeight*.78&&r.bottom<=innerHeight+24);
    if(!labelledNotification&&!bellOnly&&!visualBell)continue;
    window.__DBEST_HOME_NOTIFICATION_ROW={top:r.top,height:r.height,bottom:r.bottom};
    if(n.getAttribute('data-dbest-home-notification-hidden')==='1'){
      n.removeAttribute('data-dbest-home-notification-hidden');
      n.style.removeProperty('visibility');
      n.style.removeProperty('pointer-events');
      n.removeAttribute('aria-hidden');
    }
  }
}
let autoSetupIdentity='';
async function autoSetup(){
  const id=ident(),supportedPortal=!!(id&&['Vendor','Vaahak','Service Partner'].includes(id.type));
  if(supportedPortal&&!window.DBEST_PARTNER_CONSENT?.pushAllowed())return;
  if(!supportsPush||(!isMemberApp()&&!supportedPortal)||Notification.permission!=='granted'||!id)return;
  const identity=id.type+':'+id.token;
  if(autoSetupIdentity===identity)return;
  autoSetupIdentity=identity;
  try{
    const s=await call({action:'status'},id),p=s?.preferences;
    const optedIn=!!(p&&(p.transactional||p.orders||p.rides||p.jobs||p.payments||p.wallet||p.interventions||p.announcements));
    if(!optedIn&&!supportedPortal)return;
    // Register this browser even if another device is already registered.
    await ensure();
  }catch(e){console.warn('DBest push setup',e);autoSetupIdentity=''}
}
function portalPermissionPrompt(){
  if(/vendor|vaahak|servicepartner|service-partner/i.test(path)){document.getElementById('dbestVaahakPushPrompt')?.remove();return}
  const id=ident();
  let box=document.getElementById('dbestVaahakPushPrompt');
  if(!id||!['Vendor','Vaahak','Service Partner'].includes(id.type)||!supportsPush){box?.remove();return}
  const permission=Notification.permission;
  if(permission==='granted'||permission==='denied'){box?.remove();return}
  if(!box){
    box=document.createElement('aside');box.id='dbestVaahakPushPrompt';
    box.style.cssText='position:fixed;left:14px;right:14px;bottom:96px;max-width:520px;margin:auto;z-index:2147483645;padding:13px 15px;border:1px solid #dbe6f5;border-radius:16px;background:#fff;box-shadow:0 12px 32px #13233c30;font:700 13px system-ui;color:#20314d';
    document.body.appendChild(box);
  }
  if(box.dataset.role===id.type)return;
  box.dataset.role=id.type;
  box.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:12px"><span><b>Turn on '+id.type+' alerts</b><br><small>Receive order, ride or service requests as push notifications.</small></span><button type="button" style="border:0;border-radius:11px;padding:10px 13px;background:#175cff;color:#fff;font-weight:800;white-space:nowrap">Allow</button></div>';
  box.querySelector('button').onclick=async()=>{await enable();if(Notification.permission==='granted')box.remove()};
}
function syncFloating(){removeFloating();portalPermissionPrompt();autoSetup()}
let pushSyncQueued=false;
function queuePushSync(){if(pushSyncQueued)return;pushSyncQueued=true;requestAnimationFrame(()=>{pushSyncQueued=false;syncFloating()})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(syncFloating,400),{once:true});else setTimeout(syncFloating,400);
window.DBEST_DOM_WORK.watch('.navin,#dbestPushEnable,#dbestVaahakPushPrompt,.sectionOverlay,.classicDash',queuePushSync);
window.addEventListener('dbest:session-sync',queuePushSync);window.addEventListener('storage',queuePushSync);
window.addEventListener('hashchange',queuePushSync);window.addEventListener('popstate',queuePushSync);window.addEventListener('pageshow',queuePushSync);
window.DBEST_PUSH={enable,disable,ensure,setPartnerConsent:async allowed=>call({action:'preferences',transactional:allowed,orders:allowed,rides:allowed,jobs:allowed},ident()),status:async()=>call({action:'status'},ident()),version:'partner-alert-registration-v14'};
})();
