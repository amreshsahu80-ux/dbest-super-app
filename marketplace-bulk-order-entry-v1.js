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
 sectionScreen(`${typeof sectionTopBar==='function'?sectionTopBar('📄 Upload a Bulk Order','Send one list to nearby Marketplace vendors','openCommerceHub()'):''}<div class="sectionContent shopPage"><div class="sectionHero"><b>Upload Bulk Order</b><small>Upload your grocery, restaurant or medicine list and invite up to five nearby vendors to quote. No order or payment is created by uploading.</small></div><div class="checkoutCard"><div id="bulkStatus" class="notice">Member login and delivery location are required.</div><div class="serviceFormGrid"><div class="sf"><label>Category</label><select id="bulkCategory"><option value="grocery">Grocery & FMCG</option><option value="restaurant">Restaurant & Food</option><option value="medicine">Medicines</option></select></div><div class="sf"><label>Delivery location</label><button class="btn soft" id="bulkLocation" type="button">Use current location</button><small id="bulkLocLabel">Location not set</small></div><div class="sf full"><label>Order list photo or PDF (max 8 MB)</label><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn soft" id="bulkTakePhoto">📷 Take Photo</button><button type="button" class="btn soft" id="bulkChooseFile">🖼️ Choose image / PDF</button></div><input id="bulkCamera" type="file" accept="image/*" capture="environment" hidden><input id="bulkFile" type="file" accept="image/jpeg,image/png,application/pdf" hidden><small id="bulkFileLabel" role="status" style="display:block;margin-top:6px">No file selected</small></div><div class="sf full"><label>Nearby vendors (choose up to 5)</label><div id="bulkVendors" class="notice">Set your location to find eligible vendors.</div></div><div class="sf full"><button class="btn" type="button" id="bulkSubmit">Upload and request quotes</button></div></div><div id="bulkResult"></div></div></div>`);
 const status=document.getElementById('bulkStatus'),locLabel=document.getElementById('bulkLocLabel'),vendorHost=document.getElementById('bulkVendors'),cat=document.getElementById('bulkCategory');
 if(['grocery','restaurant','medicine'].includes(initialType))cat.value=initialType;
 if(!liveHost)status.textContent='Preview only: uploads and vendor invitations are disabled here to protect live order data.';
 let location=getLoc(),vendors=[];
 if(!token()){status.textContent=liveHost?'Log in with your DBest member account before uploading.':'Preview only: uploads and vendor invitations are disabled here to protect live order data.'}
 let preparedFile=null,prepareSeq=0;
 const camera=document.getElementById('bulkCamera'),fileInput=document.getElementById('bulkFile'),fileLabel=document.getElementById('bulkFileLabel'),submit=document.getElementById('bulkSubmit');
 document.getElementById('bulkTakePhoto').onclick=()=>{camera.value='';camera.click()};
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
 camera.onchange=()=>prepare(camera.files?.[0]);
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