(function(){
'use strict';
const V='20270101-cab-tour-destinations-v3';
if(window.DBEST_CAB_ENTRY_CAPTURE?.version===V)return;
const ASSET_V='20270101-cab-tour-destinations-v3';
let opening=false,ensurePromise=null;

function preload(src){
  try{
    if(document.querySelector('link[data-dbest-cab-preload="'+src+'"]'))return;
    const l=document.createElement('link');l.rel='preload';l.as='script';l.href=src;l.setAttribute('data-dbest-cab-preload',src);document.head.appendChild(l)
  }catch(_){ }
}
function warm(){
  preload('/cab-selected-ui-v3.js?v='+ASSET_V);
  preload('/cab-planned-ui-v2.js?v='+ASSET_V);
}
function scheduleWarm(){
  if('requestIdleCallback' in window)requestIdleCallback(warm,{timeout:5000});
  else setTimeout(warm,2500)
}
function load(src,attr){return new Promise((resolve,reject)=>{
  let s=document.querySelector('script['+attr+']'),created=false;
  if(s?.dataset.loaded==='1')return resolve();
  if(!s){s=document.createElement('script');s.src=src;s.async=true;s.setAttribute(attr,'1');created=true}
  let timer;
  const cleanup=()=>{clearTimeout(timer);s.removeEventListener('load',ok);s.removeEventListener('error',bad)};
  const ok=()=>{cleanup();s.dataset.loaded='1';resolve()};
  const bad=()=>{cleanup();s.remove();reject(Error('Cab component could not load'))};
  s.addEventListener('load',ok,{once:true});s.addEventListener('error',bad,{once:true});timer=setTimeout(bad,10000);
  if(created)(document.body||document.documentElement).appendChild(s);
})}
async function ensureApproved(){
  const ready=window.DBEST_CAB_SELECTED_UI;
  if(ready&&typeof ready.open==='function')return ready;
  if(!ensurePromise)ensurePromise=(async()=>{
    warm();
    await load('/cab-selected-ui-v3.js?v='+ASSET_V,'data-dbest-cab-selected-ui-v3');
    const base=window.DBEST_CAB_SELECTED_UI;
    if(!base||typeof base.open!=='function')throw new Error('Selected Cab UI unavailable');
    try{await load('/cab-planned-ui-v2.js?v='+ASSET_V,'data-dbest-cab-planned-ui-v2')}catch(e){console.warn('DBest Cab enhancement load warning',e)}
    return window.DBEST_CAB_SELECTED_UI||base
  })().finally(()=>{ensurePromise=null});
  return ensurePromise
}
function optimizeImages(){
  try{document.querySelectorAll('#dbestSelectedCabModal img,#dbestCabSelectedModal img,.dbestCabSelected img,.cabSelected img,.cab6Page img').forEach(img=>{img.loading='lazy';img.decoding='async'})}catch(_){ }
}
async function openApproved(){
  if(opening)return;opening=true;
  let overlay=null;
  const loading=setTimeout(()=>{
    overlay=document.createElement('div');overlay.setAttribute('role','status');overlay.setAttribute('aria-live','polite');
    overlay.style.cssText='position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:#f3f7fc;color:#1b3d69;font:700 16px system-ui';
    overlay.textContent='Opening Cab Bookings…';document.body.appendChild(overlay);
  },120);
  let deadline;
  try{
    const u=await Promise.race([ensureApproved(),new Promise((_,reject)=>{deadline=setTimeout(()=>reject(Error('Cab loading timed out')),22000)})]);
    if(u&&typeof u.open==='function'){
      window.DBEST_ACTIVE_CAB_VERSION='SELECTED_REALMAP_CARPOOL_V1';
      u.open();requestAnimationFrame(optimizeImages);return
    }
    throw new Error('Cab UI unavailable')
  }catch(e){
    console.error('DBest Cab entry',e);
    try{typeof toast==='function'?toast('Cab booking could not open. Please retry.'):alert('Cab booking could not open. Please retry.')}catch(_){ }
  }finally{clearTimeout(deadline);clearTimeout(loading);overlay?.remove();setTimeout(()=>{opening=false},80)}
}
function isCabEntry(el){
  if(!el)return false;const b=el.closest?.('button,a,[role="button"]');if(!b)return false;
  if(b.matches?.('.service-car'))return true;
  const oc=String(b.getAttribute?.('onclick')||'').replace(/\s+/g,'');
  return oc.includes("openService('car')")||oc.includes('openService("car")')||oc.includes('openRidePlatform()')
}
document.addEventListener('pointerdown',e=>{if(isCabEntry(e.target))warm()},{capture:true,passive:true});
document.addEventListener('click',e=>{
  if(!isCabEntry(e.target))return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();openApproved()
},true);

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',scheduleWarm,{once:true});else scheduleWarm();
window.DBEST_CAB_ENTRY_CAPTURE={version:V,open:openApproved,ensure:ensureApproved,warm};
})();