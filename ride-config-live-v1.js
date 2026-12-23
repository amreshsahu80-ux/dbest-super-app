(function(){'use strict';if(window.DBEST_RIDE_CONFIG_LIVE)return;
const VERSION='1.1.0',KEY='d2_ride_config';
const cfg=()=>window.DBEST_RUNTIME_CONFIG||{};
const endpoint=()=>String(cfg().supabaseUrl||'').replace(/\/$/,'')+'/functions/v1/ride-config-live';
const headers=(owner=false)=>{const h={'apikey':cfg().supabasePublishableKey||'','Authorization':'Bearer '+(cfg().supabasePublishableKey||'')};if(owner){const t=sessionStorage.getItem('dbest_owner_session_token')||'';if(t)h['x-dbest-owner-token']=t;}return h};
let live=null,pending=null;
function applyConfig(config){
  if(!config||!Array.isArray(config.vehicles))return;
  let merged=config;
  try{merged={...JSON.parse(localStorage.getItem(KEY)||'{}'),...config}}catch(_){}
  try{if(typeof rideConfig!=='undefined'&&rideConfig){Object.assign(rideConfig,config);merged={...rideConfig,...config}}}catch(_){}
  try{localStorage.setItem(KEY,JSON.stringify(merged))}catch(_){} 
  window.dispatchEvent(new CustomEvent('dbest:ride-config-updated',{detail:config}));
}
async function load(){
  if(pending)return pending;
  pending=(async()=>{try{
    const r=await fetch(endpoint(),{headers:headers(),cache:'no-store'}),d=await r.json();
    if(!r.ok||!Array.isArray(d.config?.vehicles)||!d.config.vehicles.length)throw new Error(d.error||'ride_config_load_failed');
    live=d.config;applyConfig(live);return live;
  }catch(e){console.warn('DBest live ride config unavailable',e);return null}})().finally(()=>{pending=null});
  return pending;
}
async function publish(config){const r=await fetch(endpoint(),{method:'POST',headers:{...headers(true),'Content-Type':'application/json'},body:JSON.stringify({config})}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'ride_config_publish_failed');live=d.config;applyConfig(live);return live}
function get(){return live}
window.DBEST_RIDE_CONFIG_LIVE={version:VERSION,load,publish,get};load();
function wrap(name){let tries=0,t=setInterval(()=>{tries++;const fn=window[name];if(typeof fn==='function'&&!fn.__dbestLiveRideConfig){const w=function(){const out=fn.apply(this,arguments);setTimeout(()=>{try{const x=JSON.parse(localStorage.getItem(KEY)||'null');if(x)publish(x).catch(e=>console.error('Ride config publish failed',e))}catch(_){ }},50);return out};w.__dbestLiveRideConfig=true;window[name]=w;clearInterval(t)}if(tries>40)clearInterval(t)},250)}
['saveRideRules','saveRideVehicle','saveRoundTripRules'].forEach(wrap);
})();