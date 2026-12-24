(function(){
'use strict';
const cfg=window.DBEST_RUNTIME_CONFIG||{},base=String(cfg.supabaseUrl||'').replace(/\/$/,''),key=String(cfg.supabasePublishableKey||'');
if(!base||!key)return;
const uploadApi=base+'/functions/v1/marketplace-upload-requests',quoteApi=base+'/functions/v1/marketplace-multi-vendor-quotes';
const liveHost=['dbest4u.com','www.dbest4u.com'].includes(String(location.hostname||'').toLowerCase());
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function token(){try{return window.DBEST_MEMBER_LIVE?.getToken?.()||''}catch(_){return''}}
async function call(url,body,member=true){const t=member?token():'';const h={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};if(member)h['x-dbest-member-token']=t;const r=await fetch(url,{method:'POST',headers:h,cache:'no-store',body:JSON.stringify(body)}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Request failed ('+r.status+')');return d}
function say(m){try{typeof toast==='function'?toast(m):alert(m)}catch(_){}}
function getLoc(){const ok=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));try{if(typeof commerceLocation!=='undefined'&&ok(commerceLocation.lat)&&ok(commerceLocation.lng))return {lat:Number(commerceLocation.lat),lng:Number(commerceLocation.lng)}}catch(_){}try{const x=window.DBEST_TOP_LIVE_LOCATION;if(x&&ok(x.lat)&&ok(x.lng))return {lat:Number(x.lat),lng:Number(x.lng)}}catch(_){}return null}
let nativeCameraRequest=null;
window.DBEST_BULK_NATIVE_CAMERA_RESULT=function(id,chunk,done,error){
 const r=nativeCameraRequest;if(!r||r.id!==id)return;
 if(error){clearTimeout(r.timer);nativeCameraRequest=null;if(error!=='cancelled')showNativeCameraError(error,r.onFile);return}
 r.parts.push(chunk||'');r.length+=(chunk||'').length;
 if(r.length>11200000){clearTimeout(r.timer);nativeCameraRequest=null;say('Photo is too large. Please retry.');return}
 if(!done)return;
 clearTimeout(r.timer);nativeCameraRequest=null;
 try{const binary=atob(r.parts.join('')),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  r.onFile(new File([bytes],'order-list-'+Date.now()+'.jpg',{type:'image/jpeg'}));
 }catch(_){say('The photo could not be read. Please retry.')}
};
function showNativeCameraError(error,onFile){
 document.getElementById('dbestNativeCameraError')?.remove();
 const box=document.createElement('div');box.id='dbestNativeCameraError';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
 box.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#101828bb;display:grid;place-items:center;padding:16px';
 const denied=error==='permission_denied';
 box.innerHTML='<div style="background:white;color:#17243b;border-radius:18px;padding:20px;width:min(100%,420px);box-sizing:border-box"><b style="font-size:20px">Camera unavailable</b><p data-message></p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" data-retry>Try again</button><button type="button" class="btn soft" data-settings>App settings</button><button type="button" class="btn soft" data-close>Close</button></div></div>';
 box.querySelector('[data-message]').textContent=denied?'Camera permission was denied. Open DBest app settings, allow Camera, then return and try again.':error==='camera_unavailable'?'No camera app is available on this device. You can choose an image or PDF instead.':'The camera could not complete the photo. Please try again.';
 const settings=box.querySelector('[data-settings]');settings.hidden=!denied;settings.onclick=()=>{box.remove();window.DBestNativeCamera?.openSettings?.()};
 box.querySelector('[data-close]').onclick=()=>box.remove();box.querySelector('[data-retry]').onclick=()=>{box.remove();openBulkCamera(onFile)};document.body.appendChild(box);
}
function openBulkCamera(onFile){
 if(typeof window.DBestNativeCamera?.takePhoto==='function'){
  if(nativeCameraRequest)return;
  const id='bulk_'+Date.now()+'_'+Math.random().toString(36).slice(2);
  const timer=setTimeout(()=>{if(nativeCameraRequest?.id===id){nativeCameraRequest=null;say('Camera request timed out. Please try again.')}},600000);
  nativeCameraRequest={id,onFile,parts:[],length:0,timer};
  try{window.DBestNativeCamera.takePhoto(id)}catch(_){clearTimeout(timer);nativeCameraRequest=null;showNativeCameraError('camera_unavailable',onFile)}
  return;
 }
 if(!navigator.mediaDevices?.getUserMedia||!window.isSecureContext){
  say('Camera preview requires a secure, camera-enabled browser or updated DBest app. You can still choose an image.');return;
 }
 document.getElementById('dbestBulkCameraModal')?.dbestClose?.();
 const modal=document.createElement('div');modal.id='dbestBulkCameraModal';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','Take order list photo');
 modal.style.cssText='position:fixed;inset:0;z-index:2147483647;background:rgba(8,16,32,.83);display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box';
 modal.innerHTML='<div style="width:min(100%,480px);max-height:94vh;overflow:auto;background:#fff;color:#17243b;border-radius:18px;padding:16px;box-sizing:border-box"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-size:20px">Take Photo</b><button type="button" data-close style="border:0;background:#edf2fa;border-radius:10px;padding:9px 13px">Close</button></div><video autoplay playsinline muted style="width:100%;max-height:55vh;min-height:150px;background:#101828;border-radius:12px;margin-top:12px;object-fit:contain"></video><div data-status role="status" style="font-size:14px;margin:10px 0">Opening camera…</div><button type="button" data-capture disabled style="width:100%;padding:13px;border:0;border-radius:12px;background:#175cff;color:#fff;font-weight:800">Capture Photo</button><button type="button" data-retry hidden style="width:100%;margin-top:8px;padding:10px;border:0;border-radius:10px">Retry camera</button></div>';
 document.body.appendChild(modal);
 const video=modal.querySelector('video'),status=modal.querySelector('[data-status]'),capture=modal.querySelector('[data-capture]'),retry=modal.querySelector('[data-retry]');
 video.controls=false;video.style.display='none';capture.hidden=true;
 let stream=null,closed=false,attempt=0;
 function stop(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}video.srcObject=null}
 function close(){if(closed)return;closed=true;attempt++;stop();modal.remove();window.removeEventListener('pagehide',close);window.removeEventListener('popstate',close);document.removeEventListener('keydown',keyDown)}
 modal.dbestClose=close;
 function keyDown(e){if(e.key==='Escape'){e.preventDefault();close()}}
 window.addEventListener('pagehide',close);window.addEventListener('popstate',close);document.addEventListener('keydown',keyDown);
 modal.querySelector('[data-close]').onclick=close;
 async function start(){
  const current=++attempt;stop();video.style.display='none';capture.hidden=true;capture.disabled=true;retry.hidden=true;status.textContent='Opening camera…';
  try{
   let media;
   try{media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false})}
   catch(e){if(e.name!=='OverconstrainedError')throw e;media=await navigator.mediaDevices.getUserMedia({video:true,audio:false})}
   if(closed||current!==attempt){media.getTracks().forEach(t=>t.stop());return}
   stream=media;video.srcObject=media;await video.play();
   if(closed||current!==attempt)return;
   const ready=()=>{if(!closed&&video.videoWidth&&video.videoHeight){video.style.display='block';capture.hidden=false;capture.disabled=false;status.textContent='Position your order list in the frame.'}};
   video.onloadedmetadata=ready;ready();
  }catch(e){
   if(closed||current!==attempt)return;stop();video.style.display='none';capture.hidden=true;capture.disabled=true;retry.hidden=false;
   status.textContent=e.name==='NotAllowedError'||e.name==='PermissionDeniedError'?'Camera permission was denied. Allow Camera in Android app settings or your browser site settings, then retry.':e.name==='NotFoundError'?'No camera is available on this device. Choose an image or PDF instead.':e.name==='NotReadableError'?'Camera is in use or unavailable. Close other camera apps and retry.':'Could not open camera. Check camera permissions and WebView support, then retry.';
  }
 }
 retry.onclick=start;
 capture.onclick=()=>{
  if(!stream||!video.videoWidth||!video.videoHeight)return;
  capture.disabled=true;
  const canvas=document.createElement('canvas'),scale=Math.min(1,2560/Math.max(video.videoWidth,video.videoHeight));
  canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
  const ctx=canvas.getContext('2d');if(!ctx){status.textContent='Could not capture photo. Please retry.';capture.disabled=false;return}
  ctx.drawImage(video,0,0,canvas.width,canvas.height);
  canvas.toBlob(blob=>{
   if(closed)return;
   if(!blob){status.textContent='Could not capture photo. Please retry.';capture.disabled=false;return}
   const file=new File([blob],'order-list-'+Date.now()+'.jpg',{type:'image/jpeg'});close();onFile(file);
  },'image/jpeg',.92);
 };
 void start();
}
async function prepareBulkFile(raw){
 const max=8388608,type=String(raw.type||'').toLowerCase(),name=String(raw.name||'order-list');
 if(type==='application/pdf'||(!type&&/\.pdf$/i.test(name))){
  if(!raw.size||raw.size>max)throw new Error('PDF must be 8 MB or smaller.');
  return type==='application/pdf'?raw:new File([raw],name,{type:'application/pdf'});
 }
 if(!type.startsWith('image/')&&!/\.(jpe?g|png|webp|heic|heif)$/i.test(name))throw new Error('Choose an image or PDF.');
 if((type==='image/jpeg'||type==='image/png')&&raw.size>0&&raw.size<=max)return raw;
 const url=URL.createObjectURL(raw);
 try{
  const img=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('This photo format cannot be read. Choose a JPEG or PNG photo.'));i.src=url});
  let scale=Math.min(1,2560/Math.max(img.naturalWidth,img.naturalHeight));
  if(!Number.isFinite(scale)||scale<=0)throw new Error('Invalid image dimensions.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw new Error('Image preparation unavailable.');
  for(let attempt=0;attempt<5;attempt++){
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',Math.max(.65,.92-attempt*.06)));
   if(blob&&blob.size>0&&blob.size<=max)return new File([blob],name.replace(/\.[^.]*$/,'')+'.jpg',{type:'image/jpeg'});
   scale*=.8;
  }
  throw new Error('Photo is too large. Choose a smaller image.');
 }finally{URL.revokeObjectURL(url)}
}
function draw(initialType){
 if(typeof sectionScreen!=='function')return;
 sectionScreen(`${typeof sectionTopBar==='function'?sectionTopBar('📄 Upload a Bulk Order','Send one list to nearby Marketplace vendors','openCommerceHub()'):''}<div class="sectionContent shopPage"><div class="sectionHero"><b>Upload Bulk Order</b><small>Upload your grocery, restaurant or medicine list and invite up to five nearby vendors to quote. No order or payment is created by uploading.</small></div><div class="checkoutCard"><div id="bulkStatus" class="notice">Member login and delivery location are required.</div><div class="serviceFormGrid"><div class="sf"><label>Category</label><select id="bulkCategory"><option value="grocery">Grocery & FMCG</option><option value="restaurant">Restaurant & Food</option><option value="medicine">Medicines</option></select></div><div class="sf"><label>Delivery location</label><button class="btn soft" id="bulkLocation" type="button">Use current location</button><small id="bulkLocLabel">Location not set</small></div><div class="sf full"><label>Order list photo or PDF (max 8 MB)</label><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn soft" id="bulkTakePhoto">📷 Take Photo</button><button type="button" class="btn soft" id="bulkChooseFile">🖼️ Choose image / PDF</button></div> <input id="bulkFile" type="file" accept="image/jpeg,image/png,application/pdf" hidden><small id="bulkFileLabel" role="status" style="display:block;margin-top:6px">No file selected</small></div><div class="sf full"><label>Nearby vendors (choose up to 5)</label><div id="bulkVendors" class="notice">Set your location to find eligible vendors.</div></div><div class="sf full"><button class="btn" type="button" id="bulkSubmit">Upload and request quotes</button></div></div><div id="bulkResult"></div></div></div>`);
 const status=document.getElementById('bulkStatus'),locLabel=document.getElementById('bulkLocLabel'),vendorHost=document.getElementById('bulkVendors'),cat=document.getElementById('bulkCategory');
 if(['grocery','restaurant','medicine'].includes(initialType))cat.value=initialType;
 if(!liveHost)status.textContent='Preview only: uploads and vendor invitations are disabled here to protect live order data.';
 let location=getLoc(),vendors=[];
 if(!token()){status.textContent=liveHost?'Log in with your DBest member account before uploading.':'Preview only: uploads and vendor invitations are disabled here to protect live order data.'}
 let preparedFile=null,prepareSeq=0;
 const fileInput=document.getElementById('bulkFile'),fileLabel=document.getElementById('bulkFileLabel'),submit=document.getElementById('bulkSubmit');
 document.getElementById('bulkTakePhoto').onclick=()=>openBulkCamera(file=>prepare(file));
 document.getElementById('bulkChooseFile').onclick=()=>{fileInput.value='';fileInput.click()};
 async function prepare(raw){
  const seq=++prepareSeq;preparedFile=null;if(!raw){fileLabel.textContent='No file selected';return}
  fileLabel.textContent='Preparing file…';submit.disabled=true;
  try{
   const file=await prepareBulkFile(raw);
   if(seq!==prepareSeq)return;
   preparedFile=file;fileLabel.textContent=file.name+' · '+Math.ceil(file.size/1024)+' KB';
  }catch(e){if(seq===prepareSeq)fileLabel.textContent=e.message||'Could not read this file. Choose another image or PDF.'}
  finally{if(seq===prepareSeq)submit.disabled=false}
 }
 fileInput.onchange=()=>prepare(fileInput.files?.[0]);
 function paintLocation(){locLabel.textContent=location?'Location ready • '+location.lat.toFixed(4)+', '+location.lng.toFixed(4):'Location not set'}
 async function loadVendors(){if(!location){vendorHost.textContent='Set your location to find eligible vendors.';return}vendorHost.textContent='Finding nearby approved vendors…';try{const d=await call(uploadApi,{action:'available_vendors',category:cat.value,lat:location.lat,lng:location.lng},false);vendors=d.vendors||[];vendorHost.innerHTML=vendors.length?vendors.map((v,i)=>'<label style="display:flex;gap:8px;align-items:center;padding:8px;border-bottom:1px solid #edf0f5"><input type="checkbox" data-bulk-vendor="'+esc(v.id)+'" '+(i<5?'checked':'')+'><span><b>'+esc(v.name)+'</b><small style="display:block;color:#687386">'+esc(v.city||'Eligible nearby vendor')+'</small></span></label>').join(''):'No approved vendor serves this location in the selected category.';vendorHost.querySelectorAll('[data-bulk-vendor]').forEach(el=>el.onchange=()=>{const selected=[...vendorHost.querySelectorAll('[data-bulk-vendor]:checked')];if(selected.length>5){el.checked=false;say('Select up to five vendors.')}})}catch(e){vendorHost.textContent='Could not load vendors: '+e.message}}
 document.getElementById('bulkLocation').onclick=()=>{if(!navigator.geolocation){say('Location is unavailable on this device.');return}locLabel.textContent='Getting location…';navigator.geolocation.getCurrentPosition(p=>{location={lat:p.coords.latitude,lng:p.coords.longitude};paintLocation();loadVendors()},e=>{locLabel.textContent='Location permission required';say(e.message)},{enableHighAccuracy:true,timeout:15000,maximumAge:60000})};
 cat.onchange=loadVendors;
 paintLocation();if(location)loadVendors();
 document.getElementById('bulkSubmit').onclick=async()=>{
   if(!liveHost){say('This preview is read-only. No upload or vendor request was sent.');return}
   if(!token()){say('Please log in as a DBest member first.');return}
   if(!location){say('Set your delivery location first.');return}
   const file=preparedFile;if(!file){say('Take a photo or choose an order list image or PDF.');return}
   if(file.size<1||file.size>8388608){say('File must be 8 MB or smaller.');return}
   const selected=[...vendorHost.querySelectorAll('[data-bulk-vendor]:checked')].map(x=>x.getAttribute('data-bulk-vendor'));if(!selected.length||selected.length>5){say('Choose one to five eligible vendors.');return}
   if(!confirm('This creates a bulk quote request and invites the selected vendors. It does not place an order, take payment or dispatch delivery. Continue?'))return;
   const btn=document.getElementById('bulkSubmit'),result=document.getElementById('bulkResult');btn.disabled=true;btn.textContent='Uploading…';
   try{
    const made=await call(uploadApi,{action:'create_request',category:cat.value,vendorId:selected[0],filename:file.name,mimeType:file.type,fileSize:file.size,lat:location.lat,lng:location.lng});
    const objectPath=String(made.objectPath||'').split('/').map(encodeURIComponent).join('/'),signed=new URL(base+'/storage/v1/object/upload/sign/marketplace-private-uploads/'+objectPath);signed.searchParams.set('token',made.uploadToken);
    const put=await fetch(signed.href,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':file.type,'x-upsert':'false'},body:file});if(!put.ok)throw new Error('Secure file upload failed.');
    await call(uploadApi,{action:'finalize_upload',requestId:made.requestId});
    await call(quoteApi,{action:'invite_vendors',requestId:made.requestId,vendorIds:selected});
    result.innerHTML='<div class="notice" style="margin-top:12px"><b>Bulk quote request sent.</b><br>Request ID: '+esc(made.requestId)+'<br>Invited '+selected.length+' eligible vendor(s). This is only a quote request; no order or delivery has been created.</div>';btn.textContent='Request sent';
   }catch(e){result.innerHTML='<div class="notice" style="margin-top:12px;color:#a12b2b">Upload was not completed: '+esc(e.message)+'. If the request was created, use My Marketplace Orders to check its status.</div>';btn.disabled=false;btn.textContent='Retry upload'}
 };
}
function attach(){
 const page=document.querySelector('#m .shopPage');if(!page||page.querySelector('.cartList,.checkoutCard,.orderSummary'))return;
 const offers=page.querySelector('#dbestPublishedVendorOffers'),hub=page.querySelector('.marketHubGrid');if(!offers&&!hub)return;
 if(document.getElementById('marketplaceBulkOrderEntry'))return;
 let type='grocery';try{type=marketState.type||'grocery'}catch(_){}
 if(offers&&!['grocery','restaurant','medicine'].includes(type))return;
 const b=document.createElement('button');b.id='marketplaceBulkOrderEntry';b.type='button';b.className='btn soft';b.style.cssText='margin:10px 0;width:100%';b.textContent='📄 Upload Bulk Order';b.onclick=()=>draw(type);
 if(offers)offers.parentElement.insertBefore(b,offers);else hub.parentElement.insertBefore(b,hub);
}
let queued=false;function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;attach()})}
new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true});schedule();
window.openMarketplaceBulkOrder=draw;
})();