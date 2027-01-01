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

async function googleAddress(address,token,placeId=''){
 if(!await mapsReady()||!window.google?.maps?.Geocoder)return null;
 try{
  const result=await Promise.race([new google.maps.Geocoder().geocode(placeId?{placeId,region:'IN'}:{address,region:'IN'}),new Promise((_,reject)=>setTimeout(()=>reject(Error('timeout')),8000))]);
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

let leafletLoad=null;
function leafletReady(){
 if(window.L?.map)return Promise.resolve(window.L);
 if(leafletLoad)return leafletLoad;
 leafletLoad=new Promise((resolve,reject)=>{
  const cssId='dbest-delivery-leaflet-css',jsId='dbest-delivery-leaflet-js';
  if(!document.getElementById(cssId)){
   const css=document.createElement('link');css.id=cssId;css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.append(css);
  }
  let script=document.getElementById(jsId),timer;
  const finish=()=>{clearTimeout(timer);if(window.L?.map)resolve(window.L);else{script?.remove();reject(Error('map_unavailable'))}};
  if(!script){script=document.createElement('script');script.id=jsId;script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';script.async=true;}
  script.addEventListener('load',finish,{once:true});script.addEventListener('error',finish,{once:true});
  timer=setTimeout(finish,9000);if(!script.isConnected)document.head.append(script);
 }).catch(e=>{leafletLoad=null;throw e});
 return leafletLoad;
}
function closePin(form,host,refreshQuote=false){
 if(host?._closeDeliveryPin){host._closeDeliveryPin(refreshQuote);return}
 delete form.dataset.pinEditing;if(host)host.replaceChildren();
}
function validDeliveryText(value){const s=String(value||'').trim();return s.length>=4&&s.length<=220&&/[\p{L}\p{N}]/u.test(s)}
function openPin(form,host,useGps,selectedPoint=null,confirmable=false){
 const field=form.querySelector('textarea[name="address"]'),address=field?.value.trim()||'';
 if(!validDeliveryText(address)){host.textContent='Enter at least 4 characters for the delivery address.';field?.focus();return}
 closePin(form,host,false);
 form.dataset.pinEditing='1';delete form.dataset.quoteTotal;delete form.dataset.quoteError;
 form.dataset.quoteSeq=String((Number(form.dataset.quoteSeq)||0)+1);
 const quote=form.querySelector('#dbestOfferQuote');if(quote)quote.textContent='Confirm your delivery pin to calculate charges.';
 const panel=document.createElement('div');panel.className='dbestPinPanel';host.replaceChildren(panel);
 const note=document.createElement('div');note.setAttribute('role','status');note.textContent='Loading delivery map…';panel.append(note);
 const mapDiv=document.createElement('div');mapDiv.className='dbestPinMap';mapDiv.setAttribute('aria-label','Choose delivery location on map');panel.append(mapDiv);
 const actions=document.createElement('div');actions.className='dbestAddressActions';panel.append(actions);
 const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b};
 let point=null,map=null,marker=null,provider='',interacted=false,closed=false;
 const alive=()=>!closed&&panel.isConnected&&field.value.trim()===address;
 const confirm=button('Confirm delivery pin',async()=>{
  if(!point||!alive())return;
  const token=window.DBEST_MEMBER_LIVE?.getToken?.()||'';if(!token){note.textContent='Please sign in again.';return}
  confirm.disabled=true;note.textContent='Confirming delivery location…';
  try{
   const areas=await deliverySearchAreas(form);if(!alive())return;
   if(!withinDeliveryAreas(point,areas)){note.textContent='This pin is outside the delivery area of one or more selected sellers (up to 15 km). Choose another location or seller.';confirm.disabled=false;return}
   const r=await fetch(base+'/functions/v1/marketplace-master-order-live',{method:'POST',headers:{'Content-Type':'application/json',apikey:apiKey,'x-dbest-member-token':token},body:JSON.stringify({action:'confirm_pinned_delivery_address',address,lat:point.lat,lng:point.lng,confirmed:true}),signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(15000):undefined});
   const d=await r.json();if(!alive())return;
   if(!r.ok||!d.proof||!Number.isFinite(Number(d.lat))||!Number.isFinite(Number(d.lng)))throw Error();
   closePin(form,host,false);if(!installMatch(form,address,d))throw Error();
   form.dispatchEvent(new CustomEvent('dbest:pin-confirmed'));
  }catch(_){if(alive()){note.textContent='Could not confirm the pin. Please retry.';confirm.disabled=false}}
 });confirm.disabled=true;
 const gps=button('Use phone location',()=>captureGps());
 const cancel=button('Cancel',()=>closePin(form,host,true));
 actions.append(gps,confirm,cancel);
 function choosePoint(lat,lng,move=false){
  lat=Number(lat);lng=Number(lng);if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>85||Math.abs(lng)>180||(lat===0&&lng===0))return;
  point={lat,lng};interacted=true;confirm.disabled=false;
  if(marker){if(provider==='leaflet')marker.setLatLng([lat,lng]);else marker.setPosition(point)}
  if(move&&map){if(provider==='leaflet')map.setView([lat,lng],17);else{map.setCenter(point);map.setZoom(17)}}
  note.textContent='Pin selected. Check its position, then confirm.';
 }
 function captureGps(){
  if(!window.isSecureContext||!navigator.geolocation){note.textContent='Phone location is unavailable. Choose a point on the map.';return}
  gps.disabled=true;note.textContent='Getting phone location…';
  navigator.geolocation.getCurrentPosition(p=>{gps.disabled=false;if(alive())choosePoint(p.coords.latitude,p.coords.longitude,true)},()=>{gps.disabled=false;if(alive())note.textContent='Location access failed. Allow location or choose a point on the map.'},{enableHighAccuracy:true,timeout:15000,maximumAge:0});
 }
 host._closeDeliveryPin=(refreshQuote)=>{
  closed=true;try{if(provider==='leaflet')map?.remove();else if(marker)marker.setMap(null)}catch(_){}
  delete host._closeDeliveryPin;delete form.dataset.pinEditing;host.replaceChildren();
  form.dispatchEvent(new CustomEvent('dbest:pin-closed'));if(refreshQuote&&current().addressText===address&&current().proof)void refresh();
 };
 const loc=current(),known=loc.addressText===address&&Number.isFinite(loc.lat)&&Number.isFinite(loc.lng);
 const device=loc.source==='device'&&Date.now()-Number(loc.timestamp||0)<300000&&Number.isFinite(loc.lat)&&Number.isFinite(loc.lng);
 const center=known||device?{lat:loc.lat,lng:loc.lng}:{lat:22.5,lng:79};
 async function drawMap(){
  try{
   const L=await leafletReady();if(!alive())return;
   const initial=point||selectedPoint||center;provider='leaflet';map=L.map(mapDiv,{scrollWheelZoom:false}).setView([initial.lat,initial.lng],point||selectedPoint?17:known||device?16:5);
   L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
   const icon=L.divIcon({className:'dbestPinMarker',html:'<span>📍</span>',iconSize:[32,36],iconAnchor:[16,34]});
   marker=L.marker([initial.lat,initial.lng],{draggable:true,icon}).addTo(map);
   map.on('click',e=>choosePoint(e.latlng.lat,e.latlng.lng));
   marker.on('dragend',()=>{const p=marker.getLatLng();choosePoint(p.lat,p.lng)});
   map.on('tileerror',()=>{if(alive()&&!point)note.textContent='Map tiles are unavailable. Try phone location or enter coordinates below.'});
   if(!interacted)note.textContent=selectedPoint?'Map starts near the seller. Move the pin to your actual delivery location.':'Tap the delivery point or drag the pin to its exact position.';
   requestAnimationFrame(()=>{if(alive())map.invalidateSize()});
  }catch(_){
   if(!alive())return;
   if(!await mapsReady()||!alive()){if(alive())note.textContent='Map unavailable. Use phone location or enter coordinates below.';return}
   try{
    const initial=point||selectedPoint||center;provider='google';map=new google.maps.Map(mapDiv,{center:initial,zoom:point||selectedPoint?17:known||device?16:5,streetViewControl:false,mapTypeControl:false});
    marker=new google.maps.Marker({map,position:initial,draggable:true});
    map.addListener('click',e=>{if(e.latLng)choosePoint(e.latLng.lat(),e.latLng.lng())});
    marker.addListener('dragend',e=>{if(e.latLng)choosePoint(e.latLng.lat(),e.latLng.lng())});
    if(!interacted)note.textContent='Tap the delivery point or drag the pin to its exact position.';
   }catch(_){note.textContent='Map unavailable. Use phone location or enter coordinates below.'}
  }
 }
 // Address lookup only centers the map. A user must explicitly confirm the pin.
 let lookupSeq=0;
 async function centerOnAddress(search=address,manual=false){
  if(!manual&&(known||device||confirmable))return;
  const lookup=++lookupSeq;
  const token=window.DBEST_MEMBER_LIVE?.getToken?.()||'';if(!token||!base||!apiKey)return;
  try{
   const r=await fetch(base+'/functions/v1/marketplace-master-order-live',{method:'POST',headers:{'Content-Type':'application/json',apikey:apiKey,'x-dbest-member-token':token},body:JSON.stringify({action:'resolve_delivery_address',address:search}),signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(20000):undefined});
   const d=await r.json();if(!r.ok||lookup!==lookupSeq||!alive()||interacted)return;
   const rows=d.proof?[{lat:d.lat,lon:d.lng,label:d.label}]:Array.isArray(d.results)?d.results:[];
   const valid=rows.filter(x=>x.lat!=null&&x.lon!=null&&Number.isFinite(Number(x.lat))&&Number.isFinite(Number(x.lon))&&Math.abs(Number(x.lat))<=85&&Math.abs(Number(x.lon))<=180);
   if(!valid.length){if(!point)note.textContent='Address not found. Use phone location or move the map and tap the delivery point.';return}
   const centerAt=x=>{
    if(!alive()||interacted||!map||!marker)return;
    const p={lat:Number(x.lat),lng:Number(x.lon)};
    if(provider==='leaflet'){map.setView([p.lat,p.lng],16);marker.setLatLng([p.lat,p.lng])}
    else{map.setCenter(p);map.setZoom(16);marker.setPosition(p)}
    note.textContent='Map centered on the match. Check the exact delivery point and tap or drag the pin.';
   };
   if(valid.length===1){if(map)centerAt(valid[0]);else pendingCenter=valid[0]}
   else{
    matches.replaceChildren();note.textContent='Choose the matching area, then place the delivery pin.';
    for(const row of valid.slice(0,5)){const b=button(String(row.label||'Map match'),()=>{if(!map){pendingCenter=row;return}centerAt(row);matches.replaceChildren()});matches.append(b)}
   }
  }catch(_){if(alive()&&lookup===lookupSeq&&!interacted)note.textContent='Address search unavailable. Use phone location or tap the map.'}
 }
 let pendingCenter=null;const matches=document.createElement('div');matches.className='dbestPinMatches';panel.append(matches);
 const searchRow=document.createElement('div');searchRow.className='dbestPinSearch';
 const searchInput=document.createElement('input');searchInput.type='text';searchInput.maxLength=220;searchInput.value=address;searchInput.setAttribute('aria-label','Village or nearby landmark');searchInput.placeholder='Village or nearby landmark';
 const searchMap=button('Find nearby landmark',()=>{
  const q=searchInput.value.trim();if(!validDeliveryText(q)){note.textContent='Enter a village or landmark to search.';return}
  point=null;interacted=false;confirm.disabled=true;note.textContent='Finding a nearby map location…';matches.replaceChildren();void centerOnAddress(q,true);
 });
 searchInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();searchMap.click()}});
 searchRow.append(searchInput,searchMap);panel.insertBefore(searchRow,mapDiv);
 const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Enter coordinates instead';details.append(summary);
 const lat=document.createElement('input'),lng=document.createElement('input');
 for(const [el,label,min,max] of [[lat,'Latitude',-85,85],[lng,'Longitude',-180,180]]){el.type='number';el.step='any';el.min=String(min);el.max=String(max);el.placeholder=label;el.setAttribute('aria-label',label);details.append(el)}
 details.append(button('Set coordinates',()=>{if(!lat.value.trim()||!lng.value.trim()||!lat.reportValidity()||!lng.reportValidity()){note.textContent='Enter valid latitude and longitude.';return}choosePoint(lat.value,lng.value,true)}));panel.append(details);
 if(confirmable&&selectedPoint){choosePoint(selectedPoint.lat,selectedPoint.lng);note.textContent='Seller location selected. Confirm only if your delivery is at this pin.'}
 void drawMap().then(()=>{if(pendingCenter&&alive()&&!interacted&&map&&marker){
  const p={lat:Number(pendingCenter.lat),lng:Number(pendingCenter.lon)};
  if(provider==='leaflet'){map.setView([p.lat,p.lng],16);marker.setLatLng([p.lat,p.lng])}else{map.setCenter(p);map.setZoom(16);marker.setPosition(p)}
  note.textContent='Map centered on the match. Tap or drag the pin to confirm the exact point.';
 }});
 if(!useGps)void centerOnAddress();else captureGps();
 panel.scrollIntoView({behavior:'smooth',block:'nearest'});
}

const autoRequests=new WeakMap();
function installMatch(form,address,v,defer=false){
 const field=form.querySelector('textarea[name="address"]');if(form.dataset.pinEditing||!field||field.value.trim()!==address||!v.proof)return false;
 apply({source:'delivery_address',label:v.label,lat:Number(v.lat),lng:Number(v.lng),addressText:address,precision:v.precision||'address',proof:v.proof,proofExpiresAt:v.expiresAt});
 save(commerceLocation);form.dispatchEvent(new CustomEvent('dbest:address-confirmed'));if(!defer)void refresh();return true;
}
async function autoConfirm(form,force=false,defer=false){
 const field=form?.querySelector('textarea[name="address"]');if(!field||form.dataset.pinEditing)return false;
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
   if(googleMatch){if(!form.isConnected||form.dataset.pinEditing||field.value.trim()!==q)return false;if(current().proof&&current().addressText===q&&Number(current().proofExpiresAt)>Date.now())return true;return installMatch(form,q,googleMatch,defer)}
   if(!form.isConnected||form.dataset.pinEditing||field.value.trim()!==q)return false;
   entry.done=true;form.dispatchEvent(new CustomEvent('dbest:address-needs-area'));return false;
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
 form.addEventListener('dbest:pin-confirmed',()=>{selectionId++;status.textContent='Delivery pin confirmed.'});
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
  form._dbestSavedDelivery={token:token(),rows};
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
  catch(e){if(n!==requestId)return;delete form._dbestSavedDelivery;list.replaceChildren();status.textContent=e.message;status.append(' ',button('Retry',()=>reload()))}
 }
 const saveButton=button('Save this address',async()=>{
  const address=field.value.trim(),t=token();if(!validDeliveryText(address)){status.textContent='Enter at least 4 characters for the delivery address.';field.focus();return}
  if(busy)return;busy=true;saveButton.disabled=true;status.textContent='Saving address…';
  try{const x=current(),proof=x.addressText===address&&Number(x.proofExpiresAt)>Date.now()?x.proof:'';await call({action:'save',address,label:label.value,proof},t);await reload(t,'Address saved for future deliveries.')}
  catch(e){status.textContent=e.message}finally{busy=false;saveButton.disabled=false}
 });
 actions.append(label,saveButton);box.append(heading,list,actions,status);field.insertAdjacentElement('afterend',box);
 void reload();
}
// Address predictions are fetched only after typing pauses. Ignore responses for older input.
// Marketplace checkout suggestions must be serviceable by every selected physical seller.
function deliveryDistanceKm(a,b){
 const rad=x=>x*Math.PI/180,dLat=rad(b.lat-a.lat),dLng=rad(b.lng-a.lng);
 const h=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLng/2)**2;
 return 6371*2*Math.atan2(Math.sqrt(Math.max(0,h)),Math.sqrt(Math.max(0,1-h)));
}
function withinDeliveryAreas(point,areas){
 return !!point&&Number.isFinite(point.lat)&&Number.isFinite(point.lng)&&Math.abs(point.lat)<=85&&Math.abs(point.lng)<=180&&
  Array.isArray(areas)&&areas.length>0&&areas.every(a=>deliveryDistanceKm(point,a)<=Math.min(15,a.radiusKm)+1e-9);
}
function deliveryBounds(area){
 const dy=area.radiusKm/6371*180/Math.PI,dx=dy/Math.cos(area.lat*Math.PI/180);
 return {south:area.lat-dy,north:area.lat+dy,west:area.lng-dx,east:area.lng+dx};
}
const deliveryAreaCache=new WeakMap();
async function deliverySearchAreas(form){
 const token=window.DBEST_MEMBER_LIVE?.getToken?.()||'';
 const type=String(form.dataset.marketType||'');
 const cart=typeof dbestOfferCartRead==='function'?dbestOfferCartRead():[];
 const groups=cart.filter(x=>(!type||type==='all'||x.marketType===type)&&x.marketType!=='digital')
  .map(x=>({vendorId:x.vendorId,marketType:x.marketType}));
 const unique=[...new Map(groups.map(g=>[String(g.vendorId)+'|'+g.marketType,g])).values()];
 if(!token||!base||!apiKey||!unique.length)throw Error('delivery_area_unavailable');
 const signature=JSON.stringify(unique)+'|'+token,cached=deliveryAreaCache.get(form);
 if(cached?.signature===signature&&Date.now()-cached.time<60000)return cached.areas;
 const r=await fetch(base+'/functions/v1/marketplace-master-order-live',{method:'POST',cache:'no-store',
  headers:{'Content-Type':'application/json',apikey:apiKey,'x-dbest-member-token':token},
  body:JSON.stringify({action:'delivery_search_areas',groups:unique}),signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(12000):undefined});
 const d=await r.json();
 if(!r.ok||!Array.isArray(d.areas)||!d.areas.length||d.areas.some(x=>!Number.isFinite(x.lat)||!Number.isFinite(x.lng)||!Number.isFinite(x.radiusKm)||x.radiusKm<=0))throw Error('delivery_area_unavailable');
 deliveryAreaCache.set(form,{signature,time:Date.now(),areas:d.areas});return d.areas;
}
const predictionPoints=new Map();
async function predictionPoint(id){
 const cached=predictionPoints.get(id);if(cached&&Date.now()-cached.time<600000)return cached.point;
 const result=await Promise.race([new google.maps.Geocoder().geocode({placeId:id,region:'IN'}),new Promise((_,reject)=>setTimeout(()=>reject(Error('timeout')),8000))]);
 const row=result.results?.[0],loc=row?.geometry?.location;if(!loc||!row.types?.some(t=>['street_address','premise','subpremise'].includes(t)))return null;
 const point={lat:loc.lat(),lng:loc.lng()};
 if(predictionPoints.size>=200)predictionPoints.delete(predictionPoints.keys().next().value);
 predictionPoints.set(id,{point,time:Date.now()});return point;
}
async function googleDeliveryPredictions(query,areas){
 if(!areas.length||!await mapsReady()||!window.google?.maps)return [];
 const maps=window.google.maps;
 const places=typeof maps.importLibrary==='function'?await maps.importLibrary('places'):maps.places;
 const anchor=areas.reduce((a,b)=>a.radiusKm<=b.radiusKm?a:b),bounds=deliveryBounds(anchor);
 const request={input:query,includedRegionCodes:['in'],region:'in',locationRestriction:bounds};
 let rows=[];
 if(places?.AutocompleteSuggestion?.fetchAutocompleteSuggestions){
  const result=await places.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
  rows=(result.suggestions||[]).map(s=>s.placePrediction).filter(Boolean).map(p=>({id:p.placeId,label:String(p.text?.text||'')}));
 }else if(typeof maps.places?.AutocompleteService==='function'){
  rows=await new Promise(resolve=>new maps.places.AutocompleteService().getPlacePredictions(
   {input:query,componentRestrictions:{country:'in'},bounds,strictBounds:true},(items,status)=>{
    resolve(status===maps.places.PlacesServiceStatus.OK?(items||[]).map(p=>({id:p.place_id,label:p.description})):[]);
   }));
 }
 const candidates=rows.filter(p=>p.id&&p.label).slice(0,5);
 const checked=await Promise.all(candidates.map(async p=>{
  try{const point=await predictionPoint(p.id);return withinDeliveryAreas(point,areas)?{...p,point}:null}catch(_){return null}
 }));
 return checked.filter(Boolean);
}
// A seller's saved landmark may be absent from map search. Offer its recorded pin for explicit confirmation.
function sellerAddressPredictions(query,areas){
 const words=s=>String(s||'').normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
 const stop=new Set(['near','at','the','of','and','no','ward','po','p','o','road','rd','street','st','india','school','house','flat']);
 const terms=s=>[...new Set(words(s).filter(w=>w.length>=3&&!/^\d+$/.test(w)&&!stop.has(w)))];
 const q=terms(query),normalized=words(query).join(' '),seen=new Set(),rows=[];
 for(const area of areas){
  if(!area.sellerId||!area.address||seen.has(area.sellerId))continue;
  const addressTerms=terms(area.address),nameTerms=terms(area.sellerName);
  const matches=ts=>ts.length>0&&ts.every(t=>q.some(w=>w===t||(w.length>=4&&t.startsWith(w))));
  const fullAddress=words(area.address).join(' ');
  const addressMatch=matches(addressTerms)&&(addressTerms.length>=2||(fullAddress.length>=12&&normalized.includes(fullAddress)));
  const nameMatch=nameTerms.length>=2&&matches(nameTerms);
  if(!addressMatch&&!nameMatch)continue;
  const point={lat:area.lat,lng:area.lng};if(!withinDeliveryAreas(point,areas))continue;
  seen.add(area.sellerId);
  const parts=[String(area.address).trim(),String(area.city||'').trim(),String(area.state||'').trim(),String(area.pincode||'').trim()].filter(Boolean);
  const canonical=parts.filter((v,i)=>!parts.slice(0,i).some(p=>p.toLowerCase().includes(v.toLowerCase()))).join(', ');
  const extra=String(query).trim();
  const addressText=addressMatch&&extra.length>String(area.address).length
   ?[extra,...parts.slice(1).filter(v=>!extra.toLowerCase().includes(v.toLowerCase()))].join(', ').slice(0,220):canonical.slice(0,220);
  rows.push({seller:true,point,addressText,label:'At '+(area.sellerName||'seller')+' · '+canonical+' · confirm seller pin'});
 }
 return rows.slice(0,5);
}
function savedAddressPredictions(form,query){
 const saved=form._dbestSavedDelivery,token=window.DBEST_MEMBER_LIVE?.getToken?.()||'';
 if(!saved||saved.token!==token)return [];
 const words=s=>String(s||'').normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
 const q=words(query);if(!q.length)return [];
 return (saved.rows||[]).filter(r=>q.every(t=>words(r.address_text).some(w=>w.startsWith(t))))
  .slice(0,4).map(r=>({saved:true,id:r.id,addressText:r.address_text,label:'Saved '+(r.label||'address')+' · '+r.address_text}));
}
const localSuggestionCache=new WeakMap();
async function localAddressPredictions(form,query,areas){
 const token=window.DBEST_MEMBER_LIVE?.getToken?.()||'';if(!token)return [];
 const key=JSON.stringify(areas.map(a=>[a.sellerId,a.marketType]))+'|'+token+'|'+query.toLowerCase();
 const cached=localSuggestionCache.get(form);if(cached?.key===key&&Date.now()-cached.time<60000)return cached.rows;
 const r=await fetch(base+'/functions/v1/marketplace-master-order-live',{method:'POST',cache:'no-store',
  headers:{'Content-Type':'application/json',apikey:apiKey,'x-dbest-member-token':token},
  body:JSON.stringify({action:'delivery_search_areas',groups:areas.map(a=>({vendorId:a.sellerId,marketType:a.marketType})),query}),
  signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(12000):undefined});
 const d=await r.json();if(!r.ok||!Array.isArray(d.suggestions))return [];
 const rows=d.suggestions.filter(x=>withinDeliveryAreas({lat:Number(x.lat),lng:Number(x.lng)},areas)).map(x=>{
  const addressText=[query.trim(),...(query.toLowerCase().includes(String(x.name).toLowerCase())?[]:['Near '+x.name]),x.city,x.pincode]
   .filter((v,i,arr)=>v&&!arr.slice(0,i).some(p=>String(p).toLowerCase().includes(String(v).toLowerCase()))).join(', ').slice(0,220);
  return {reference:true,point:{lat:Number(x.lat),lng:Number(x.lng)},addressText,label:'Nearby landmark · '+x.name+' · '+[x.address,x.city].filter(Boolean).join(', ')};
 });
 localSuggestionCache.set(form,{key,time:Date.now(),rows});return rows;
}

function deliveryLocalityFields(address){
 const s=String(address||'').trim(),ward=s.match(/\bward(?:\s+(?:no\.?|number))?\s*\d+\s*[, -]*(.*)$/i);
 const pin=(s.match(/\b[1-9]\d{5}\b/)||[])[0]||'';
 const first=s.split(/\b(?:near|opp(?:osite)?|behind|ward|house|flat)\b|,/i)[0].trim();
 const tail=String(ward?.[1]||'').replace(/\b[1-9]\d{5}\b/g,'').replace(/^[,\s-]+|[,\s-]+$/g,'');
 return {locality:first||tail||'',context:[tail,pin].filter(Boolean).join(' ')};
}
function mountDeliveryAreaEstimator(form,field,after){
 const panel=document.createElement('div');panel.className='dbestManualAddress';
 const heading=document.createElement('b');heading.textContent='Estimate delivery by village or area';
 const hint=document.createElement('div');hint.textContent='No GPS required. Keep your full address above. Choose the closest known locality for an estimated distance and charge.';
 const locality=document.createElement('input'),context=document.createElement('input');
 locality.type=context.type='text';locality.maxLength=80;context.maxLength=100;
 locality.placeholder='Village / locality';context.placeholder='Town or PIN (optional)';
 locality.setAttribute('aria-label','Village or locality');context.setAttribute('aria-label','Town or PIN');
 const search=document.createElement('button');search.type='button';search.textContent='Find delivery area';
 const results=document.createElement('div');results.setAttribute('role','status');
 panel.append(heading,hint,locality,context,search,results);after.insertAdjacentElement('afterend',panel);
 let revision=0;
 function reset(){
  revision++;const f=deliveryLocalityFields(field.value);locality.value=f.locality;context.value=f.context;
  results.replaceChildren();panel.hidden=!validDeliveryText(field.value);search.disabled=false;
 }
 field.addEventListener('input',reset);reset();
 for(const el of [locality,context])el.addEventListener('input',()=>{revision++;results.replaceChildren();search.disabled=false});
 async function call(body){
  const token=window.DBEST_MEMBER_LIVE?.getToken?.()||'';if(!token)throw Error('Please sign in again.');
  const r=await fetch(base+'/functions/v1/marketplace-master-order-live',{method:'POST',cache:'no-store',
   headers:{'Content-Type':'application/json',apikey:apiKey,'x-dbest-member-token':token},body:JSON.stringify(body),
   signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(35000):undefined});
  const d=await r.json();if(!r.ok)throw Error('Area search is unavailable. Please retry.');return d;
 }
 search.onclick=async()=>{
  const address=field.value.trim(),place=locality.value.trim(),ctx=context.value.trim(),n=++revision;
  if(!validDeliveryText(address)||place.length<3){results.textContent='Enter the village or town to search.';return}
  search.disabled=true;results.textContent='Finding the delivery area…';
  try{
   const areas=await deliverySearchAreas(form);const d=await call({action:'find_delivery_locality',address,locality:place,context:ctx});
   if(n!==revision||!form.isConnected||field.value.trim()!==address)return;
   const candidates=(d.candidates||[]).filter(x=>withinDeliveryAreas({lat:Number(x.lat),lng:Number(x.lng)},areas));
   results.replaceChildren();
   if(!candidates.length){results.textContent='No matching area within the sellers’ delivery range. Try the town or PIN as the village, or check the spelling.';return}
   const note=document.createElement('div');note.textContent='Choose the area that contains your address. Distance and charges are estimates, and the seller must confirm serviceability.';results.append(note);
   for(const candidate of candidates){
    const b=document.createElement('button');b.type='button';b.className='dbestAddressResult';
    b.textContent=(candidate.level==='town_or_postal_area'?'Town / postal area estimate · ':'Area estimate · ')+candidate.label;
    b.onclick=async()=>{
     if(n!==revision||field.value.trim()!==address)return;
     b.disabled=true;results.textContent='Confirming area estimate…';
     try{
      const v=await call({action:'confirm_delivery_locality',address,selection:candidate.selection,confirmed:true});
      if(n!==revision||field.value.trim()!==address)return;
      if(!v.proof||!installMatch(form,address,v))throw Error('Could not confirm this area. Please retry.');
      results.textContent='Area estimate selected. Review the delivery charges below.';
     }catch(e){if(n===revision)results.textContent=e.message||'Could not confirm this area.'}
    };results.append(b);
   }
  }catch(e){if(n===revision)results.textContent=e.message||'Area search is unavailable. Please retry.'}
  finally{if(n===revision)search.disabled=false}
 };
 for(const el of [locality,context])el.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();search.click()}});
 form.addEventListener('dbest:address-needs-area',()=>{panel.hidden=false;results.textContent='Choose a delivery area to calculate an estimate.'});
 return panel;
}

function mountAutocomplete(form,field,pinHost){
 const box=document.createElement('div');box.className='dbestAddressSuggestions';box.id='dbestDeliverySuggestions';box.hidden=true;
 box.setAttribute('role','listbox');box.setAttribute('aria-label','Address suggestions');
 field.insertAdjacentElement('afterend',box);
 mountDeliveryAreaEstimator(form,field,box);
 field.setAttribute('role','combobox');field.setAttribute('aria-autocomplete','list');field.setAttribute('aria-controls',box.id);field.setAttribute('aria-expanded','false');
 let timer=0,revision=0,active=-1,rows=[],selecting=false,selectionId=0;
 function hide(){clearTimeout(timer);revision++;rows=[];active=-1;box.replaceChildren();box.hidden=true;field.setAttribute('aria-expanded','false');field.removeAttribute('aria-activedescendant')}
 function highlight(i){active=i;Array.from(box.children).forEach((el,n)=>el.setAttribute('aria-selected',String(n===i)));if(i>=0)field.setAttribute('aria-activedescendant',box.children[i].id)}
 async function select(row){
  if(!row)return;hide();selecting=true;
  field.value=row.seller||row.saved||row.reference?row.addressText:row.label;field.dispatchEvent(new Event('input',{bubbles:true}));hide();field.focus();
  selecting=false;const selected=++selectionId;form.dataset.addressSelecting='1';
  const address=field.value.trim(),token=window.DBEST_MEMBER_LIVE?.getToken?.()||'';
  try{
   const areas=await deliverySearchAreas(form);
   if(selected!==selectionId||!form.isConnected||field.value.trim()!==address)return;
   if(row.saved){
    const r=await fetch(base+'/functions/v1/dbest-member-delivery-addresses',{method:'POST',cache:'no-store',
     headers:{'Content-Type':'application/json',apikey:apiKey,'x-dbest-member-token':token},
     body:JSON.stringify({action:'resolve',id:row.id})});
    const d=await r.json();
    if(selected!==selectionId||!form.isConnected||field.value.trim()!==address)return;
    if(r.ok&&d.location?.proof&&withinDeliveryAreas({lat:Number(d.location.lat),lng:Number(d.location.lng)},areas)&&installMatch(form,address,d.location))return;
    openPin(form,pinHost,false,{lat:areas[0].lat,lng:areas[0].lng});return;
   }
   if(!withinDeliveryAreas(row.point,areas)){
    box.replaceChildren();const note=document.createElement('div');note.className='dbestAddressSearchNote';note.textContent='This address is outside the selected sellers’ delivery area.';box.append(note);box.hidden=false;return;
   }
   if(row.seller){openPin(form,pinHost,false,row.point,true);return}
   if(row.reference)return;
   const match=token?await googleAddress(address,token,row.id):null;
   if(selected!==selectionId||!form.isConnected||field.value.trim()!==address)return;
   if(match&&withinDeliveryAreas({lat:Number(match.lat),lng:Number(match.lng)},areas)&&installMatch(form,address,match))return;
   if(match&&!withinDeliveryAreas({lat:Number(match.lat),lng:Number(match.lng)},areas)){
    box.replaceChildren();const note=document.createElement('div');note.className='dbestAddressSearchNote';note.textContent='This address is outside the selected sellers’ delivery area.';box.append(note);box.hidden=false;return;
   }
   if(selected===selectionId&&form.isConnected&&field.value.trim()===address)openPin(form,pinHost,false,row.point);
  }catch(_){
   if(selected===selectionId&&form.isConnected){box.replaceChildren();const note=document.createElement('div');note.className='dbestAddressSearchNote';note.textContent='Delivery area could not be checked. Please retry.';box.append(note);box.hidden=false}

  }finally{if(selected===selectionId)delete form.dataset.addressSelecting}
 }
 function render(found,finished){
  rows=found;box.replaceChildren();active=-1;field.removeAttribute('aria-activedescendant');
  rows.forEach((row,i)=>{
   const option=document.createElement('button');option.type='button';option.id=box.id+'-'+i;option.setAttribute('role','option');option.setAttribute('aria-selected','false');option.textContent=row.label;
   option.addEventListener('pointerdown',e=>e.preventDefault());option.onclick=()=>void select(row);box.append(option);
  });
  box.hidden=!rows.length;field.setAttribute('aria-expanded',String(!!rows.length));
  if(!rows.length&&finished){const note=document.createElement('div');note.className='dbestAddressSearchNote';note.textContent='No exact map match. Choose a village or town estimate below.';box.append(note);box.hidden=false}
 }
 field.addEventListener('input',()=>{
  hide();if(selecting)return;
  selectionId++;delete form.dataset.addressSelecting;
  const query=field.value.trim(),id=revision;if(query.length<4||query.length>220)return;
  timer=setTimeout(async()=>{
   try{
    const areas=await deliverySearchAreas(form);
    if(id!==revision||!form.isConnected||field.value.trim()!==query)return;
    const local=savedAddressPredictions(form,query);
    render(local.slice(0,5),false);
    const alive=()=>id===revision&&form.isConnected&&document.activeElement===field&&field.value.trim()===query;
    let nearby=[],places=[];
    const update=finished=>{if(alive())render([...local,...nearby,...places].slice(0,5),finished)};
    await Promise.all([
     Promise.resolve(),
     googleDeliveryPredictions(query,areas).then(v=>{places=v;update(false)}).catch(()=>{})
    ]);
    update(true);
   }catch(_){if(id===revision){hide();const note=document.createElement('div');note.className='dbestAddressSearchNote';note.textContent='Delivery area suggestions are unavailable. Please retry.';box.append(note);box.hidden=false}}
  },400);
 });
 field.addEventListener('keydown',e=>{
  if(e.key==='Escape'){hide();return}
  if(!rows.length)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();highlight((active+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length)}
  else if(e.key==='Enter'&&active>=0){e.preventDefault();void select(rows[active])}
 });
 field.addEventListener('blur',hide);
}

function mountCheckout(host){
 if(!host||host.querySelector('[data-dbest-delivery-picker]'))return;
 const form=host.closest('form'),field=form?.querySelector('textarea[name="address"]');if(!form||!field)return;
 mountSavedAddresses(form,field);
 const p=document.createElement('div');p.dataset.dbestDeliveryPicker='1';p.className='dbestDeliveryPicker';
 p.innerHTML='<b>Delivery distance</b><div data-current class="dbestAddressCurrent"></div><small>Choose a village or town estimate above if the address is not on the map. Map tools are optional.</small><div class="dbestAddressActions"><button type="button" data-search>Check exact address</button></div><details><summary>Optional map tools</summary><div class="dbestAddressActions"><button type="button" data-gps>Use my location</button><button type="button" data-map>Set delivery pin</button></div></details><div data-results role="status"></div><div data-pin></div>';
 host.appendChild(p);field.maxLength=220;
 const loc=saved()||current();if(!field.value.trim()&&loc.source==='delivery_address')field.value=loc.addressText||loc.label||'';
 const state=p.querySelector('[data-current]'),out=p.querySelector('[data-results]'),button=p.querySelector('[data-search]');
 function show(){if(form.dataset.pinEditing){state.textContent='Confirm the new delivery pin to update charges.';return}const x=current(),ok=!!x.proof&&x.addressText===field.value.trim()&&Number(x.proofExpiresAt)>Date.now();state.textContent=ok?(x.precision==='pin'?'Delivery pin confirmed.':x.precision==='area'?'Approximate delivery area: '+x.label+'. Distance and charges are estimates.':'Delivery location: '+x.label):'Distance will be calculated after you enter the address.'}
 field.addEventListener('input',()=>{
  closePin(form,p.querySelector('[data-pin]'),false);
  const x=current();if(x.proof){delete x.proof;delete x.addressText;delete x.proofExpiresAt;save(null)}
  delete form.dataset.quoteTotal;delete form.dataset.quoteError;form.dataset.quoteSeq=String((Number(form.dataset.quoteSeq)||0)+1);
  autoRequests.delete(form);out.replaceChildren();p.querySelector('[data-pin]').replaceChildren();show();
 });

 button.onclick=()=>autoConfirm(form,true);
 const pinHost=p.querySelector('[data-pin]');mountAutocomplete(form,field,pinHost);p.querySelector('[data-gps]').onclick=()=>{openPin(form,pinHost,true);show()};p.querySelector('[data-map]').onclick=()=>{openPin(form,pinHost,false);show()};
 form.addEventListener('dbest:pin-closed',show);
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
   '.dbestManualAddress input{width:100%;box-sizing:border-box;padding:10px;border:1px solid #c9d8ef;border-radius:8px;font:inherit}.dbestManualAddress>button{padding:10px;border:0;border-radius:9px;background:#175cff;color:white;font-weight:650}.dbestPinSearch{display:flex;gap:6px;flex-wrap:wrap}.dbestPinSearch input{flex:1;min-width:130px;padding:8px;border:1px solid #c9d8ef;border-radius:8px}.dbestPinSearch button{padding:8px;border:1px solid #c9d8ef;border-radius:8px;background:#eef4ff;color:#174ca5}.dbestManualAddress[hidden]{display:none!important}.dbestManualAddress{display:grid;gap:8px;padding:10px;margin:6px 0;border:1px solid #c9d8ef;border-radius:10px;color:#52647d;font:500 14px/1.4 system-ui}.dbestAddressSearchNote{padding:10px;color:#52647d;font:500 13px/1.4 system-ui}.dbestAddressSuggestions[hidden]{display:none!important}.dbestAddressSuggestions{display:grid;position:relative;z-index:5;border:1px solid #c9d8ef;border-radius:10px;background:white;overflow:hidden;margin:4px 0}.dbestAddressSuggestions button{display:block;text-align:left;border:0;border-bottom:1px solid #e0e7f0;padding:12px;background:white;color:#172b48;font:500 14px/1.4 system-ui;white-space:normal}.dbestAddressSuggestions button[aria-selected=true]{background:#e8f0ff}.dbestPinPanel{display:grid;gap:10px;margin-top:8px;min-width:0}.dbestPinMap{height:280px;min-height:240px;border-radius:12px;overflow:hidden;isolation:isolate;background:#e8eef6}.dbestPinMarker{font-size:27px;line-height:36px;text-align:center}.dbestPinPanel details input{width:100%;margin:5px 0}.dbestPinMatches{display:grid;gap:5px}.dbestSavedAddresses{display:grid;gap:8px;margin:10px 0;color:#172b48}.dbestSavedAddressActions,.dbestSavedAddressRow{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.dbestSavedAddresses button,.dbestSavedAddresses select{font:600 14px/1.35 system-ui;border:1px solid #c9d8ef;border-radius:10px;padding:9px 11px;background:#eef4ff;color:#174ca5}.dbestSavedAddressUse{flex:1;min-width:0;text-align:left;overflow-wrap:anywhere}.dbestSavedAddressStatus{font-size:13px;color:#52647d}.dbestDeliveryPicker{border:1px solid #dce4f1;border-radius:14px;padding:14px;margin:10px 0;background:#fff;color:#172b48;display:grid;gap:9px}.dbestDeliveryPicker label{display:grid;gap:5px;font-weight:600}.dbestDeliveryPicker input{width:100%!important;min-width:0;height:44px;padding:8px 12px;border:1px solid #cbd6e6;border-radius:10px}.dbestAddressCurrent,.dbestDeliveryPicker small{color:#52647d;font-size:13px;overflow-wrap:anywhere}.dbestAddressActions{display:flex;gap:8px;flex-wrap:wrap}.dbestAddressActions button,.dbestAddressResult{border:1px solid #c9d8ef;background:#eef4ff;color:#174ca5;border-radius:10px;padding:9px 12px;font-weight:650}.dbestAddressResult{display:block;width:100%;text-align:left;margin-top:5px;overflow-wrap:anywhere}#dbestOfferCheckout input[type=radio],#dbestOfferCheckout input[type=checkbox]{width:18px!important;height:18px!important;min-width:18px!important;min-height:18px!important;margin:0 8px 0 0!important;vertical-align:middle;accent-color:#1761ff}#dbestOfferCheckout fieldset label{display:flex!important;align-items:center;gap:4px}';
  document.head.appendChild(st);
 }
 let queued=false;const scan=()=>{queued=false;mount(document.getElementById('dbestBrowseDeliveryAddress'));mountCheckout(document.getElementById('dbestCheckoutDeliveryAddress'))};
 const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(scan)}};
 new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true});schedule();
}
restore();window.DBEST_DELIVERY_ADDRESS={onDeviceLocation,restore,autoConfirm,browseLocation};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();