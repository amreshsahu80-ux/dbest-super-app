(function(){
'use strict';
const VERSION='20260930-cab-live-handoff-v7';
if(window.DBEST_CAB_LIVE_HANDOFF?.version===VERSION)return;
const cfg=window.DBEST_RUNTIME_CONFIG||{};
const BASE=String(cfg.supabaseUrl||'').replace(/\/$/,'');
const KEY=cfg.supabasePublishableKey||'';
if(!BASE||!KEY)return;
const LIVE=BASE+'/functions/v1/vaahak-live';
const DISPATCH=BASE+'/functions/v1/vaahak-dispatch-live';
const VOICE=BASE+'/functions/v1/partner-voice-alert';
const RECOVER=BASE+'/functions/v1/vaahak-customer-session-live';
const inFlight=new Map();
function headers(){return {'apikey':KEY,'Authorization':'Bearer '+KEY,'Content-Type':'application/json'}}
function txList(){try{if(Array.isArray(window.txs))return window.txs}catch(_){ }try{if(typeof txs!=='undefined'&&Array.isArray(txs))return txs}catch(_){ }return []}
function userList(){try{if(Array.isArray(window.users))return window.users}catch(_){ }try{if(typeof users!=='undefined'&&Array.isArray(users))return users}catch(_){ }return []}
function findTx(txId){return txList().find(t=>String(t?.id)===String(txId))||null}
function ridePayload(txId){const x=findTx(txId);if(!x)return null;const r=x?.ride||x?.meta?.ride||{},u=userList().find(v=>String(v?.id)===String(x?.userId))||{},pickup=String(r.pickup||r.from||'').trim(),drop=String(r.drop||r.dropoff||r.to||'').trim(),fare=Number(r.originalFare||x?.meta?.points?.originalFare||x.amount||x.total||r.fare||0),customerPayable=Number(x.amount||x.total||fare),distance=Number(r.distance||r.distanceKm||0);if(!pickup||!drop||!Number.isFinite(fare)||fare<=0)return null;return {txId:String(txId),customerName:String((r.riderFor==='other'||r.rider==='other')&&r.riderName?r.riderName:(u.name||x.user||x.customerName||'')),customerMobile:String((r.riderFor==='other'||r.rider==='other')&&r.riderMobile?r.riderMobile:(u.mobile||x.customerMobile||'')),customerEmail:String((r.riderFor==='other'||r.rider==='other')?(r.riderEmail||''):(u.email||x.customerEmail||'')),customerMemberId:String(u.id||x.userId||''),pickup,drop,pickupLat:r.pickupCoords?.lat??r.pickupLat??null,pickupLng:r.pickupCoords?.lng??r.pickupLng??null,dropLat:r.dropCoords?.lat??r.dropLat??null,dropLng:r.dropCoords?.lng??r.dropLng??null,distanceKm:distance,fare,customerPayable,pointsDiscount:Number(r.pointsDiscount||x?.meta?.points?.discount||0),vehicleType:String(r.vehicleName||r.vehicleId||r.vehicleType||''),bookingType:String(r.bookingType||r.tripType||'Ride'),tripType:String(r.tripType||'oneway'),roundTrip:!!r.roundTrip,sameVehicle:!!r.sameVehicle,nightHalt:!!r.nightHalt,tollsExtra:!!r.tollsExtra,stops:Array.isArray(r.stops)?r.stops.slice(0,3):[],stopCoords:Array.isArray(r.stopCoords)?r.stopCoords.slice(0,3):[],returnPickup:r.returnPickup||null,returnDrop:r.returnDrop||null,scheduledAt:r.scheduledAt||null}}
async function post(url,body){const res=await fetch(url,{method:'POST',cache:'no-store',headers:headers(),body:JSON.stringify(body)});let data={};try{data=await res.json()}catch(_){ }if(!res.ok){const e=new Error(data.error||('Request failed '+res.status));e.status=res.status;e.data=data;throw e}return data}
function saveCustomerToken(id,token){try{if(id&&token){localStorage.setItem('dbest_live_customer_token_'+id,String(token));localStorage.setItem('dbest_ride_customer_token_'+id,String(token));return true}}catch(_){ }return false}
function hasCustomerToken(id){try{return !!(localStorage.getItem('dbest_live_customer_token_'+id)||localStorage.getItem('dbest_ride_customer_token_'+id))}catch(_){return false}}
async function recoverCustomerSession(payload){const d=await post(RECOVER,{action:'recover',txId:payload.txId,customerMemberId:payload.customerMemberId,customerMobile:payload.customerMobile,pickup:payload.pickup,drop:payload.drop,fare:payload.fare});if(!d?.customerToken)throw new Error('customer_session_recovery_failed');saveCustomerToken(payload.txId,d.customerToken);setTimeout(()=>window.DBEST_RIDE_LIVE_UI_FINALIZER?.refresh?.(),50);return d}
function loadScript(src,attr){if(document.querySelector('script['+attr+']'))return;const s=document.createElement('script');s.src=src;s.async=true;s.setAttribute(attr,'1');(document.head||document.documentElement).appendChild(s)}
function ensureCustomerLiveLayers(){setTimeout(()=>loadScript('/ride-live-ui-finalizer.js?v=20260914-ride-live-v25','data-dbest-ride-live-v25'),200);setTimeout(()=>{if(String(window.DBEST_RUNTIME_CONFIG?.googleMapsApiKey||'').trim())loadScript('/customer-google-live-tracking-v1.js?v=20260914-customer-map-v3','data-dbest-customer-google-map-v3')},900)}
function scheduleVoice(jobId,txId){let attempts=0;const run=async()=>{attempts++;try{const d=await post(VOICE,jobId?{jobId}:{txId});if(d?.called||d?.reason==='already_alerted'||d?.reason==='job_not_open')return;const retryable=['too_early','no_active_offer','partner_not_eligible'].includes(String(d?.reason||''));if(retryable&&attempts<6){const wait=Math.max(4000,Math.min(15000,Number(d?.retryAfterMs||7000)));setTimeout(run,wait)}}catch(e){if(attempts<4)setTimeout(run,8000)}};setTimeout(run,28000)}
function handoffNotice(id,message,canRetry){
 const page=document.querySelector('.ridePage');if(!page)return;
 let box=document.getElementById('dbestRideHandoffNotice');
 if(!box){box=document.createElement('div');box.id='dbestRideHandoffNotice';box.setAttribute('role','status');box.style.cssText='margin:10px 0;padding:12px;border:1px solid #d5e2fa;border-radius:14px;background:#f2f6ff;color:#173d83;font-weight:700';page.prepend(box)}
 box.replaceChildren(document.createTextNode(message));
 if(canRetry){const b=document.createElement('button');b.type='button';b.textContent='Retry';b.style.cssText='margin-left:10px;padding:7px 12px;border:0;border-radius:8px;background:#1859e6;color:white';b.onclick=()=>createLiveJob(id).catch(()=>{});box.appendChild(b)}
}
function storedToken(id){try{return localStorage.getItem('dbest_live_customer_token_'+id)||localStorage.getItem('dbest_ride_customer_token_'+id)||''}catch(_){return ''}}
async function createLiveJob(txId){
 const id=String(txId||'').trim();if(!id)return null;if(inFlight.has(id))return inFlight.get(id);
 const p=(async()=>{
  let payload=null;for(let i=0;i<20&&!payload;i++){payload=ridePayload(id);if(!payload)await new Promise(r=>setTimeout(r,150))}
  if(!payload)throw new Error('ride_details_unavailable');
  const tx=findTx(id),method=String(tx?.ride?.paymentMethod||tx?.meta?.ride?.paymentMethod||'').toLowerCase();
  if(method==='payu'&&String(tx?.paymentStage||tx?.meta?.paymentStage||'').toLowerCase()!=='paid')throw new Error('payment_pending');
  handoffNotice(id,'Connecting to ride dispatch…',false);
  let out=null;const token=storedToken(id);
  if(token){try{const st=await post(LIVE,{action:'ride_status',txId:id,customerToken:token});if(st?.job)out=st}catch(_){}}
  if(!out){try{out=await post(LIVE,{action:'create_ride',...payload})}catch(e){
   if(e.message!=='ride_already_created')throw e;
   const r=await recoverCustomerSession(payload);out={job:r.job,customerToken:r.customerToken};
  }}
  if(out?.customerToken)saveCustomerToken(id,out.customerToken);
  if(!out?.job?.id)throw new Error('dispatch_job_unavailable');
  try{localStorage.setItem('dbest_live_ride_'+id,'1')}catch(_){}
  document.getElementById('dbestRideHandoffNotice')?.remove();
  try{await post(DISPATCH,{action:'tick',jobId:out.job.id})}catch(e){console.warn('Dispatch refresh failed',e.message)}
  if(out.job.status==='Open')scheduleVoice(out.job.id,id);
  setTimeout(()=>window.DBEST_RIDE_LIVE_UI_FINALIZER?.refresh?.(),80);
  return out;
 })().catch(e=>{console.warn('Ride dispatch handoff failed',e.message);
  handoffNotice(id,e.message==='payment_pending'?'Complete payment to request this ride.':'Unable to send the ride request. Please retry.',e.message!=='payment_pending');throw e;
 }).finally(()=>inFlight.delete(id));inFlight.set(id,p);return p
}
// Booking and payment completion call createLiveJob explicitly. Opening a
// historical or unpaid ride screen must never create a new request.
window.DBEST_CAB_LIVE_HANDOFF={version:VERSION,createLiveJob,recoverCustomerSession};
})();
