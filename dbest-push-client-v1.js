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
  document.getElementById('dbestPushEnable')?.remove();document.getElementById('dbestPushToast')?.remove();
  if(!isMemberHome())return;
  const seen=new Set(),targets=[];
  const nodes=Array.from(document.querySelectorAll('*'));
  for(const node of nodes){
    if(node.matches('.dbest-saathi-launcher,.dbest-saathi-panel')||node.closest('.dbest-saathi-launcher,.dbest-saathi-panel,#dbestSaathiLauncher,#dbestSaathiPanel'))continue;
    const rect=node.getBoundingClientRect(),style=getComputedStyle(node);
    if(rect.width<18||rect.height<18||style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0)continue;
    if(rect.bottom<innerHeight-220)continue;
    const imageLabel=node.matches('img,svg')?[node.getAttribute('alt'),node.getAttribute('title'),node.getAttribute('src'),node.getAttribute('aria-label')].filter(Boolean).join(' '):Array.from(node.querySelectorAll('img')).map(img=>[img.alt,img.title,img.src].join(' ')).join(' ');
    const label=[node.getAttribute('aria-label'),node.getAttribute('title'),node.innerText||node.textContent,imageLabel].filter(Boolean).join(' ').replace(/\\s+/g,' ').trim();
    const named=/(?:notification|app alerts|whatsapp|whats app|🔔|bell|push alert)/i.test(label);
    const bottomLeftIcon=rect.left<150&&rect.width<=160&&rect.height<=160;
    const bottomStripFrame=node.tagName==='IFRAME'&&rect.height<=190&&rect.width>=innerWidth*.65;
    const bottomBar=(style.position==='fixed'||style.position==='sticky')&&rect.top>=innerHeight-220&&rect.height<=190&&rect.width>=innerWidth*.65;
    if(!named&&!bottomLeftIcon&&!bottomStripFrame&&!bottomBar)continue;
    let target=node;
    if(node.matches('img,svg'))target=node.closest('button,a,[role="button"],[onclick],[tabindex]')||node.parentElement||node;
    if((bottomLeftIcon||bottomStripFrame||bottomBar)&&target.parentElement&&target.parentElement!==document.body){
      const pr=target.parentElement.getBoundingClientRect();
      if(pr.left<150&&pr.bottom>=innerHeight-220&&pr.width<=180&&pr.height<=180)target=target.parentElement;
    }
    if(!seen.has(target)){seen.add(target);targets.push(target)}
  }
  targets.sort((a,b)=>{const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return (y.width*y.height)-(x.width*x.height)});
  targets.forEach(node=>{if(node.isConnected)node.remove()});
}
let autoSetupStarted=false;
async function autoSetup(){
  const id=ident();
  const supportedPortal=!!(id&&['Vendor','Vaahak','Service Partner'].includes(id.type));
  if(!supportsPush||autoSetupStarted||(!isMemberApp()&&!supportedPortal)||Notification.permission!=='granted')return;
  if(!id)return;
  autoSetupStarted=true;
  try{
    const s=await call({action:'status'},id),p=s?.preferences;
    const optedIn=!!(p&&(p.transactional||p.orders||p.rides||p.jobs||p.payments||p.wallet||p.interventions||p.announcements));
    if(!optedIn)return;
    if(!(s.devices||[]).some(d=>d.active&&d.permission_status==='granted'))await ensure();
  }catch(e){console.warn('DBest push setup',e);autoSetupStarted=false}
}
function syncFloating(){removeFloating();autoSetup()}
let pushSyncQueued=false;
function queuePushSync(){if(pushSyncQueued)return;pushSyncQueued=true;requestAnimationFrame(()=>{pushSyncQueued=false;syncFloating()})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(syncFloating,400),{once:true});else setTimeout(syncFloating,400);
const pushObs=new MutationObserver(queuePushSync);pushObs.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style']});
window.addEventListener('hashchange',queuePushSync);window.addEventListener('popstate',queuePushSync);window.addEventListener('pageshow',queuePushSync);
window.DBEST_PUSH={enable,disable,ensure,status:async()=>call({action:'status'},ident()),version:'registration-consent-v9'};
})();
