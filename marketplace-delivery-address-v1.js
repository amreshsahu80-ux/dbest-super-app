(function(){
'use strict';
const KEY='dbest_marketplace_delivery_address_v1',cfg=window.DBEST_RUNTIME_CONFIG||{},base=String(cfg.supabaseUrl||'').replace(/\/$/,''),apiKey=String(cfg.supabasePublishableKey||'');
function valid(x){return !!x&&x.source==='delivery_address'&&typeof x.label==='string'&&x.label.length>=4&&Number.isFinite(x.lat)&&Number.isFinite(x.lng)&&Math.abs(x.lat)<=90&&Math.abs(x.lng)<=180}
function saved(){try{const x=JSON.parse(sessionStorage.getItem(KEY)||'null');return valid(x)?x:null}catch(_){return null}}
function save(x){try{if(x)sessionStorage.setItem(KEY,JSON.stringify(x));else sessionStorage.removeItem(KEY)}catch(_){}}
function apply(x){commerceLocation={...x,timestamp:Date.now(),source:'delivery_address'};return commerceLocation}
function restore(){const x=saved();if(x){try{apply(x)}catch(_){}}}
function type(){try{return marketState.type||'grocery'}catch(_){return'grocery'}}
function refresh(){
 const form=document.getElementById('dbestOfferCheckout');
 let quote=null;if(form){delete form.dataset.quoteTotal;quote=window.DBEST_OFFER_CHECKOUT_RECOVERY?.refreshQuote(form)}
 if(document.getElementById('dbestPublishedVendorOffers'))try{dbestLoadPublishedVendorOffers(type())}catch(_){}
 return quote;
}
function current(){try{return commerceLocation||{}}catch(_){return{}}}
function label(){return String(current().label||'')}
function paint(){
 document.querySelectorAll('[data-dbest-delivery-picker]').forEach(p=>{
  const l=p.querySelector('[data-current]'),x=current();if(l)l.textContent=x.label?(x.source==='delivery_address'?'Selected address: ':'Device location: ')+x.label:'No delivery address selected';
 });
}
function choose(x){
 const old=label();apply(x);save(commerceLocation);
 const a=document.querySelector('#dbestOfferCheckout textarea[name="address"]');
 if(a)a.value=x.label;
 paint();refresh();
}
let browsePending=false;
function browseHost(){return document.getElementById('dbestBrowseDeliveryAddress')}
function browseStatus(message,retry=false){
 const host=browseHost();if(!host)return;
 host.replaceChildren();host.hidden=!message;
 if(!message)return;
 const note=document.createElement('div');note.setAttribute('role','status');note.style.cssText='padding:8px 0;color:#52647d;font-size:14px';note.textContent=message;host.appendChild(note);
 if(retry){const b=document.createElement('button');b.type='button';b.className='mini';b.textContent='Enable / retry location';b.onclick=()=>browseLocation(true);host.appendChild(b)}
}
function browseLocation(force=false){
 const host=browseHost();if(!host)return;
 const x=current();
 if(!force&&x.source==='delivery_address'&&x.proof&&Number(x.proofExpiresAt)>Date.now()){browseStatus('');return}
 if(!force&&x.source==='device'&&Number.isFinite(x.lat)&&Number.isFinite(x.lng)&&Date.now()-Number(x.timestamp||0)<300000){
  browseStatus('');return;
 }
 if(browsePending){browseStatus('Finding nearby vendors…');return}
 if(!window.isSecureContext||!navigator.geolocation){browseStatus('Location is unavailable on this device. Open DBest over HTTPS and allow location access.',true);return}
 browsePending=true;browseStatus('Finding nearby vendors…');
 navigator.geolocation.getCurrentPosition(pos=>{
  browsePending=false;if(!browseHost())return;
  try{commerceLocation={lat:pos.coords.latitude,lng:pos.coords.longitude,accuracy:pos.coords.accuracy,timestamp:Date.now(),label:'Current location',source:'device'}}catch(_){browseStatus('Could not set your location. Please retry.',true);return}
  browseStatus('');
  if(document.getElementById('dbestPublishedVendorOffers'))try{dbestLoadPublishedVendorOffers(type())}catch(_){}
 },err=>{
  browsePending=false;if(!browseHost())return;
  browseStatus(err.code===1?'Allow location access to see nearby vendors.':'Could not fetch your location. Please retry.',true);
 },{enableHighAccuracy:true,timeout:15000,maximumAge:60000});
}
function mount(host){
 if(!host||host.dataset.locationMounted)return;
 host.dataset.locationMounted='1';browseLocation();
}
function onDeviceLocation(x){}

let mapsLoad=null;
async function mapsReady(){
 if(window.google?.maps?.Map)return true;
 if(mapsLoad)return mapsLoad;
 mapsLoad=(async()=>{
  let key='';for(let i=0;i<15&&!key;i++){key=String(window.DBEST_RUNTIME_CONFIG?.googleMapsApiKey||'').trim();if(!key)await new Promise(r=>setTimeout(r,200))}
  if(!key)return false;
  const existing=document.getElementById('cab6-google')||document.getElementById('dbest-delivery-google');
  return new Promise(resolve=>{
   let s=existing;if(!s){s=document.createElement('script');s.id='dbest-delivery-google';s.async=true;s.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(key)+'&v=weekly'}
   let done=false;const finish=()=>{if(done)return;done=true;resolve(!!window.google?.maps?.Map)};
   s.addEventListener('load',finish,{once:true});s.addEventListener('error',finish,{once:true});if(!existing)document.head.appendChild(s);setTimeout(finish,8000);
  });
 })();try{return await mapsLoad}finally{mapsLoad=null}
}

async function googleAddress(address,token){
 if(!await mapsReady()||!window.google?.maps?.Geocoder)return null;
 try{
  const result=await Promise.race([new google.maps.Geocoder().geocode({address,region:'IN'}),new Promise((_,reject)=>setTimeout(()=>reject(Error('timeout')),8000))]);
  const pin=(address.match(/\b[1-9]\d{5}\b/)||[])[0];
  const row=(result.results||[]).find(r=>{
   const types=r.types||[],g=r.geometry,components=r.address_components||[];
   const postal=components.find(c=>c.types?.includes('postal_code'))?.long_name;
   const country=components.find(c=>c.types?.includes('country'))?.short_name;
   return !r.partial_match&&country==='IN'&&(!pin||postal===pin)&&types.some(t=>['street_address','premise','subpremise'].includes(t))&&['ROOFTOP','RANGE_INTERPOLATED'].includes(g?.location_type);
  });
  if(!row)return null;
  const loc=row.geometry.location,lat=loc.lat(),lng=loc.lng();
  const r=await fetch(base+'/functions/v1/marketplace-master-order-live',{method:'POST',headers:{'Content-Type':'application/json',apikey:apiKey,'x-dbest-member-token':token},body:JSON.stringify({action:'resolve_geocoded_delivery_address',address,lat,lng,label:row.formatted_address})});
  const d=await r.json();return r.ok&&d.proof?d:null;
 }catch(_){return null}
}

function openPin(form,host,useGps){
 const field=form.querySelector('textarea[name="address"]'),address=field?.value.trim()||'';
 if(address.length<12){host.textContent='Enter the delivery address first.';return}
 host.replaceChildren();
 const panel=document.createElement('div');panel.style.cssText='display:grid;gap:9px;margin-top:8px';host.appendChild(panel);
 const note=document.createElement('small');note.textContent=useGps?'Fetching phone location…':'Loading map…';panel.appendChild(note);
 const mapDiv=document.createElement('div');mapDiv.style.cssText='height:250px;border-radius:12px;overflow:hidden;display:none';panel.appendChild(mapDiv);
 const confirm=document.createElement('button');confirm.type='button';confirm.className='btn';confirm.textContent='Confirm delivery location';confirm.disabled=true;panel.appendChild(confirm);
 const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancel';panel.appendChild(cancel);cancel.onclick=()=>host.replaceChildren();
 let point=null,map=null;
 async function showMap(center,zoom){
  const ok=await mapsReady();if(!panel.isConnected)return;
  if(!ok){if(!point)note.textContent='Map unavailable. Use your phone location if you are at the delivery address.';return}
  try{
   mapDiv.style.display='block';
   map=new google.maps.Map(mapDiv,{center,zoom,streetViewControl:false,mapTypeControl:false,fullscreenControl:false});
   const marker=new google.maps.Marker({map,position:center,draggable:true});
   map.addListener('click',e=>{if(!e.latLng)return;point={lat:e.latLng.lat(),lng:e.latLng.lng()};marker.setPosition(point);confirm.disabled=false;note.textContent='Check the pin, then confirm.'});
   marker.addListener('dragend',e=>{if(!e.latLng)return;point={lat:e.latLng.lat(),lng:e.latLng.lng()};confirm.disabled=false;note.textContent='Check the pin, then confirm.'});
   if(!useGps){point=null;confirm.disabled=true;note.textContent='Tap the delivery point or drag the marker to set it.';marker.addListener('click',()=>{const p=marker.getPosition();if(p){point={lat:p.lat(),lng:p.lng()};confirm.disabled=false;note.textContent='Check the pin, then confirm.'}})}
  }catch(_){mapDiv.style.display='none';if(!point)note.textContent='Map unavailable. Try phone location if you are at the delivery address.'}
 }
 if(useGps){
  if(!window.isSecureContext||!navigator.geolocation){note.textContent='Phone location is unavailable. Choose a pin on the map.';return}
  navigator.geolocation.getCurrentPosition(p=>{
   if(!panel.isConnected)return;point={lat:p.coords.latitude,lng:p.coords.longitude};confirm.disabled=false;
   note.textContent='Phone location captured. Confirm only if the entered delivery address is here.';
   showMap(point,17);
  },()=>{note.textContent='Location access was unavailable. Allow location or choose a pin on the map.'},{enableHighAccuracy:true,timeout:15000,maximumAge:0});
 }else{
  const x=current(),center=Number.isFinite(x.lat)&&Number.isFinite(x.lng)?{lat:x.lat,lng:x.lng}:{lat:22.5,lng:79};
  showMap(center,Number.isFinite(x.lat)?15:5);
  mapsReady().then(ok=>{if(!ok||!panel.isConnected)return;
   new google.maps.Geocoder().geocode({address,region:'IN'}).then(res=>{
    if(!panel.isConnected||!map||point||!res.results?.length)return;
    map.setCenter(res.results[0].geometry.location);map.setZoom(15);
   }).catch(()=>{});
  });
 }
 confirm.onclick=async()=>{
  if(!point||field.value.trim()!==address)return;
  const token=window.DBEST_MEMBER_LIVE?.getToken?.()||'';if(!token){note.textContent='Please sign in again.';return}
  confirm.disabled=true;note.textContent='Confirming delivery location…';
  try{
   const r=await fetch(base+'/functions/v1/marketplace-master-order-live',{method:'POST',headers:{'Content-Type':'application/json',apikey:apiKey,'x-dbest-member-token':token},body:JSON.stringify({action:'confirm_pinned_delivery_address',address,lat:point.lat,lng:point.lng,confirmed:true})});
   const d=await r.json();if(!r.ok||!d.proof||!installMatch(form,address,d))throw Error();
   host.replaceChildren();
  }catch(_){note.textContent='Could not confirm the location. Please retry.';confirm.disabled=false}
 };
}

const autoRequests=new WeakMap();
function installMatch(form,address,v,defer=false){
 const field=form.querySelector('textarea[name="address"]');if(!field||field.value.trim()!==address||!v.proof)return false;
 apply({source:'delivery_address',label:v.label,lat:Number(v.lat),lng:Number(v.lng),addressText:address,precision:v.precision||'address',proof:v.proof,proofExpiresAt:v.expiresAt});
 save(commerceLocation);form.dispatchEvent(new CustomEvent('dbest:address-confirmed'));if(!defer)void refresh();return true;
}
async function autoConfirm(form,force=false,defer=false){
 const field=form?.querySelector('textarea[name="address"]');if(!field)return false;
 const q=field.value.trim();let x=current();
 const cached=saved();if(cached?.proof&&cached.addressText===q&&Number(cached.proofExpiresAt)>Date.now()){apply(cached);if(!defer){form.dispatchEvent(new CustomEvent('dbest:address-confirmed'));void refresh()}return true}
 if(x.proof&&x.addressText===q&&Number(x.proofExpiresAt)>Date.now()){if(!defer){form.dispatchEvent(new CustomEvent('dbest:address-confirmed'));void refresh()}return true;}
 if(q.length<12||q.length>220||q.split(/\s+/).length<3)return false;
 const old=autoRequests.get(form);
 if(old?.q===q){if(old.promise)return old.promise;if(old.done&&!force)return false}
 const token=window.DBEST_MEMBER_LIVE?.getToken?.()||'';if(!token||!base||!apiKey)return false;
 const entry={q,promise:null,done:false};autoRequests.set(form,entry);
 form.dispatchEvent(new CustomEvent('dbest:address-progress'));
 entry.promise=(async()=>{
  try{
   const googleMatch=await googleAddress(q,token);
   if(googleMatch){if(!form.isConnected||field.value.trim()!==q)return false;if(current().proof&&current().addressText===q&&Number(current().proofExpiresAt)>Date.now())return true;return installMatch(form,q,googleMatch,defer)}
   const r=await fetch(base+'/functions/v1/marketplace-master-order-live',{method:'POST',headers:{'Content-Type':'application/json',apikey:apiKey,'x-dbest-member-token':token},body:JSON.stringify({action:'resolve_delivery_address',address:q}),cache:'no-store'});
   const v=await r.json();if(!r.ok)throw Error(v.error||'address_search_unavailable');
   if(!form.isConnected||field.value.trim()!==q)return false;
   if(current().proof&&current().addressText===q&&Number(current().proofExpiresAt)>Date.now())return true;
   if(v.proof)return installMatch(form,q,v,defer);
   entry.done=true;form.dispatchEvent(new CustomEvent('dbest:address-choices',{detail:Array.isArray(v.results)?v.results:[]}));return false;
  }catch(_){if(form.isConnected&&field.value.trim()===q)form.dispatchEvent(new CustomEvent('dbest:address-error'));return false}
  finally{entry.promise=null}
 })();return entry.promise;
}
// Saved addresses belong to the signed-in member. Every selection still requires a fresh delivery check.
function mountSavedAddresses(form,field){
 if(!form||!field||form.querySelector('[data-dbest-saved-addresses]'))return;
 const box=document.createElement('div');box.dataset.dbestSavedAddresses='1';box.className='dbestSavedAddresses';
 const heading=document.createElement('b');heading.textContent='Saved delivery addresses';
 const list=document.createElement('div'),actions=document.createElement('div'),status=document.createElement('div');
 status.setAttribute('role','status');status.className='dbestSavedAddressStatus';
 actions.className='dbestSavedAddressActions';
 const label=document.createElement('select');label.setAttribute('aria-label','Address label');
 for(const name of ['Home','Work','Other']){const option=document.createElement('option');option.value=name;option.textContent=name;label.append(option)}
 function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b}
 let busy=false,requestId=0,selectionId=0;
 field.addEventListener('input',()=>{selectionId++});
 const token=()=>window.DBEST_MEMBER_LIVE?.getToken?.()||'';
 async function call(body,session){
  if(!session||!base||!apiKey)throw Error('Sign in to use saved addresses.');
  const r=await fetch(base+'/functions/v1/dbest-member-delivery-addresses',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json',apikey:apiKey,'x-dbest-member-token':session},body:JSON.stringify(body),signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(12000):undefined});
  const d=await r.json().catch(()=>({}));if(!r.ok||!d.ok)throw Error(r.status===401?'Please sign in again to use saved addresses.':'Saved addresses are unavailable. Please retry.');
  if(token()!==session||!box.isConnected)throw Error('Session changed. Reopen checkout.');
  return d;
 }
 function draw(rows){
  list.replaceChildren();
  for(const row of rows){
   const item=document.createElement('div');item.className='dbestSavedAddressRow';
   const use=button((row.label||'Other')+' · '+row.address_text,async()=>{
    const t=token();
    field.value=row.address_text;field.dispatchEvent(new Event('input',{bubbles:true}));const selection=++selectionId;
    const stillSelected=()=>selection===selectionId&&form.isConnected&&field.value.trim()===row.address_text;
    status.textContent='Checking saved delivery location…';
    try{
     const d=await call({action:'resolve',id:row.id},t);if(!stillSelected())return;
     let confirmed=false;
     if(d.address!==row.address_text){status.textContent='This address changed. Reload saved addresses.';return}
     if(d.location)confirmed=installMatch(form,row.address_text,d.location,true);
     else {
      confirmed=await autoConfirm(form,true,true);
      if(confirmed&&stillSelected()){
       const x=current();if(x.proof)void call({action:'remember_location',id:row.id,proof:x.proof},t).catch(()=>{});
      }
     }
     if(!stillSelected())return;
     if(!confirmed){status.textContent='Location needs review. Choose a match or set the delivery pin below.';return}
     status.textContent='Calculating delivery distance and charges…';
     const total=await refresh();if(!stillSelected())return;
     status.textContent=total>0?'Delivery location and charges updated.':'Location checked. Review the delivery calculation below.';
    }catch(e){if(stillSelected())status.textContent=e.message}
   });use.className='dbestSavedAddressUse';
   const remove=button('Remove',async()=>{
    if(busy||!window.confirm('Remove this saved delivery address?'))return;
    busy=true;remove.disabled=true;const t=token();
    try{await call({action:'delete',id:row.id},t);await reload(t,'Address removed.')}
    catch(e){status.textContent=e.message}finally{busy=false;remove.disabled=false}
   });remove.className='dbestSavedAddressRemove';
   item.append(use,remove);list.append(item);
  }
 }
 async function reload(t=token(),message=''){
  const n=++requestId;status.textContent=message||'Loading saved addresses…';
  try{const d=await call({action:'list'},t);if(n!==requestId)return;draw(d.addresses||[]);status.textContent=message||((d.addresses||[]).length?'Choose an address to use it.':'No saved addresses yet.');}
  catch(e){if(n!==requestId)return;list.replaceChildren();status.textContent=e.message;status.append(' ',button('Retry',()=>reload()))}
 }
 const saveButton=button('Save this address',async()=>{
  const address=field.value.trim(),t=token();if(address.length<12){status.textContent='Enter a complete delivery address first.';field.focus();return}
  if(busy)return;busy=true;saveButton.disabled=true;status.textContent='Saving address…';
  try{const x=current(),proof=x.addressText===address&&Number(x.proofExpiresAt)>Date.now()?x.proof:'';await call({action:'save',address,label:label.value,proof},t);await reload(t,'Address saved for future deliveries.')}
  catch(e){status.textContent=e.message}finally{busy=false;saveButton.disabled=false}
 });
 actions.append(label,saveButton);box.append(heading,list,actions,status);field.insertAdjacentElement('afterend',box);
 void reload();
}
function mountCheckout(host){
 if(!host||host.querySelector('[data-dbest-delivery-picker]'))return;
 const form=host.closest('form'),field=form?.querySelector('textarea[name="address"]');if(!form||!field)return;
 mountSavedAddresses(form,field);
 const p=document.createElement('div');p.dataset.dbestDeliveryPicker='1';p.className='dbestDeliveryPicker';
 p.innerHTML='<b>Delivery distance</b><div data-current class="dbestAddressCurrent"></div><small>Distance is calculated from the delivery address. If the landmark is not found, use your phone location when you are there, or set a pin.</small><div class="dbestAddressActions"><button type="button" data-search>Recalculate address</button><button type="button" data-gps>Use my location</button><button type="button" data-map>Set delivery pin</button></div><div data-results role="status"></div><div data-pin></div>';
 host.appendChild(p);field.maxLength=220;
 const loc=saved()||current();if(!field.value.trim()&&loc.source==='delivery_address')field.value=loc.addressText||loc.label||'';
 const state=p.querySelector('[data-current]'),out=p.querySelector('[data-results]'),button=p.querySelector('[data-search]');
 function show(){const x=current(),ok=!!x.proof&&x.addressText===field.value.trim()&&Number(x.proofExpiresAt)>Date.now();state.textContent=ok?(x.precision==='pin'?'Delivery pin confirmed.':x.precision==='area'?'Approximate delivery area: '+x.label+'. Distance and charges are estimates.':'Delivery location: '+x.label):'Distance will be calculated after you enter the address.'}
 field.addEventListener('input',()=>{
  const x=current();if(x.proof){delete x.proof;delete x.addressText;delete x.proofExpiresAt;save(null)}
  delete form.dataset.quoteTotal;delete form.dataset.quoteError;form.dataset.quoteSeq=String((Number(form.dataset.quoteSeq)||0)+1);
  autoRequests.delete(form);out.replaceChildren();p.querySelector('[data-pin]').replaceChildren();show();
 });
 field.addEventListener('blur',()=>autoConfirm(form));
 button.onclick=()=>autoConfirm(form,true);
 const pinHost=p.querySelector('[data-pin]');p.querySelector('[data-gps]').onclick=()=>openPin(form,pinHost,true);p.querySelector('[data-map]').onclick=()=>openPin(form,pinHost,false);
 form.addEventListener('dbest:address-progress',()=>{out.textContent='Calculating delivery location…'});
 form.addEventListener('dbest:address-confirmed',()=>{out.textContent='';show()});
 form.addEventListener('dbest:address-error',()=>{out.textContent='Address lookup is unavailable. Please retry.'});
 form.addEventListener('dbest:address-choices',e=>{
  out.textContent=e.detail.length?'Several map matches are possible. Choose the correct one.':'Address not found. Use your location if you are there, or set a delivery pin.';
  const q=field.value.trim();
  for(const row of e.detail){
   if(row.lat==null||row.lon==null)continue;
   const b=document.createElement('button');b.type='button';b.className='dbestAddressResult';
   b.textContent=[row.label,row.detail].filter(Boolean).join(', ')+' · Select';
   b.onclick=async()=>{
    if(field.value.trim()!==q){out.textContent='Address changed. Recalculate again.';return}
    const token=window.DBEST_MEMBER_LIVE?.getToken?.()||'';if(!token){out.textContent='Please sign in.';return}
    b.disabled=true;out.textContent='Confirming delivery point…';
    try{
     const r=await fetch(base+'/functions/v1/marketplace-master-order-live',{method:'POST',headers:{'Content-Type':'application/json',apikey:apiKey,'x-dbest-member-token':token},body:JSON.stringify({action:'confirm_delivery_address',address:q,lat:Number(row.lat),lng:Number(row.lon)}),cache:'no-store'});
     const v=await r.json();if(!r.ok||!v.proof)throw Error();if(!installMatch(form,q,v))out.textContent='Address changed. Recalculate again.';
    }catch(_){out.textContent='Could not confirm this match. Please recalculate.'}
   };out.appendChild(b);
  }
 });
 show();if(current().proof&&current().addressText===field.value.trim())refresh();
}
function start(){
 if(!document.getElementById('dbestAddressPickerStyle')){
  const st=document.createElement('style');st.id='dbestAddressPickerStyle';st.textContent=
   '.dbestSavedAddresses{display:grid;gap:8px;margin:10px 0;color:#172b48}.dbestSavedAddressActions,.dbestSavedAddressRow{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.dbestSavedAddresses button,.dbestSavedAddresses select{font:600 14px/1.35 system-ui;border:1px solid #c9d8ef;border-radius:10px;padding:9px 11px;background:#eef4ff;color:#174ca5}.dbestSavedAddressUse{flex:1;min-width:0;text-align:left;overflow-wrap:anywhere}.dbestSavedAddressStatus{font-size:13px;color:#52647d}.dbestDeliveryPicker{border:1px solid #dce4f1;border-radius:14px;padding:14px;margin:10px 0;background:#fff;color:#172b48;display:grid;gap:9px}.dbestDeliveryPicker label{display:grid;gap:5px;font-weight:600}.dbestDeliveryPicker input{width:100%!important;min-width:0;height:44px;padding:8px 12px;border:1px solid #cbd6e6;border-radius:10px}.dbestAddressCurrent,.dbestDeliveryPicker small{color:#52647d;font-size:13px;overflow-wrap:anywhere}.dbestAddressActions{display:flex;gap:8px;flex-wrap:wrap}.dbestAddressActions button,.dbestAddressResult{border:1px solid #c9d8ef;background:#eef4ff;color:#174ca5;border-radius:10px;padding:9px 12px;font-weight:650}.dbestAddressResult{display:block;width:100%;text-align:left;margin-top:5px;overflow-wrap:anywhere}#dbestOfferCheckout input[type=radio],#dbestOfferCheckout input[type=checkbox]{width:18px!important;height:18px!important;min-width:18px!important;min-height:18px!important;margin:0 8px 0 0!important;vertical-align:middle;accent-color:#1761ff}#dbestOfferCheckout fieldset label{display:flex!important;align-items:center;gap:4px}';
  document.head.appendChild(st);
 }
 let queued=false;const scan=()=>{queued=false;mount(document.getElementById('dbestBrowseDeliveryAddress'));mountCheckout(document.getElementById('dbestCheckoutDeliveryAddress'))};
 const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(scan)}};
 new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true});schedule();
}
restore();window.DBEST_DELIVERY_ADDRESS={onDeviceLocation,restore,autoConfirm,browseLocation};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();