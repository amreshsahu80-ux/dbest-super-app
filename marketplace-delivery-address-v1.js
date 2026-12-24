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
 if(form){delete form.dataset.quoteTotal;window.DBEST_OFFER_CHECKOUT_RECOVERY?.refreshQuote(form)}
 if(document.getElementById('dbestPublishedVendorOffers'))try{dbestLoadPublishedVendorOffers(type())}catch(_){}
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
let devicePending=false;
function useDevice(){devicePending=true;try{requestCommerceLocation(type())}catch(_){devicePending=false}setTimeout(()=>{devicePending=false},17000)}
function onDeviceLocation(x){if(!devicePending)return;devicePending=false;save(null);paint();refresh()}
async function search(p){
 const input=p.querySelector('input'),out=p.querySelector('[data-results]'),btn=p.querySelector('[data-search]'),q=input.value.trim();
 if(q.length<4){out.textContent='Enter a street or locality, city and PIN code if available.';return}
 if(!base||!apiKey){out.textContent='Address search is unavailable. Please retry.';return}
 btn.disabled=true;out.textContent='Searching addresses…';
 try{
  const r=await fetch(base+'/functions/v1/location-search-live',{method:'POST',headers:{'Content-Type':'application/json',apikey:apiKey,Authorization:'Bearer '+apiKey},body:JSON.stringify({q,nearby:false}),cache:'no-store'});
  const d=await r.json();if(!r.ok)throw Error();
  const rows=Array.isArray(d.results)?d.results:[];out.replaceChildren();
  for(const row of rows.slice(0,8)){
   const x={source:'delivery_address',label:String(row.label||'')+(row.detail?', '+row.detail:''),lat:Number(row.lat),lng:Number(row.lon)};
   if(!valid(x)||row.lat==null||row.lon==null)continue;
   const b=document.createElement('button');b.type='button';b.className='dbestAddressResult';b.textContent=x.label+' · Use this address';
   b.onclick=()=>{choose(x);input.value=x.label;out.textContent='Address selected. Add house/flat and landmark in the delivery details.'};
   out.appendChild(b);
  }
  if(!out.children.length)out.textContent='No matching address found. Try street, locality, city and PIN code.';
 }catch(_){out.textContent='Address search could not be reached. Please retry or use device location.'}
 finally{btn.disabled=false}
}
function mount(host){
 if(!host||host.querySelector('[data-dbest-delivery-picker]'))return;
 const p=document.createElement('div');p.dataset.dbestDeliveryPicker='1';p.className='dbestDeliveryPicker';
 p.innerHTML='<b>Delivery address</b><div data-current class="dbestAddressCurrent"></div><label>Search delivery address<input type="search" placeholder="Street, locality, city or PIN code" autocomplete="off"></label><div class="dbestAddressActions"><button type="button" data-search>Search address</button><button type="button" data-device>Use device location</button></div><small>Search sends the address you enter to the map search service. Select the matching delivery point.</small><div data-results role="status"></div>';
 host.appendChild(p);p.querySelector('[data-search]').onclick=()=>search(p);p.querySelector('[data-device]').onclick=useDevice;
 p.querySelector('input').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();search(p)}});
 paint();
}
function mountCheckout(host){
 if(!host||host.querySelector('[data-dbest-delivery-picker]'))return;
 const form=host.closest('form'),field=form?.querySelector('textarea[name="address"]');if(!form||!field)return;
 const p=document.createElement('div');p.dataset.dbestDeliveryPicker='1';p.className='dbestDeliveryPicker';
 p.innerHTML='<b>Confirm the delivery address</b><div data-current class="dbestAddressCurrent"></div><small>Enter the full delivery address above, including locality, city and PIN. Search and confirm its matching map location to calculate distance and charges. Search sends the address to the map service.</small><div class="dbestAddressActions"><button type="button" data-search>Find this address on map</button></div><div data-results role="status"></div>';
 host.appendChild(p);field.maxLength=220;
 const loc=current();if(!field.value.trim()&&loc.source==='delivery_address')field.value=loc.addressText||loc.label||'';
 const state=p.querySelector('[data-current]'),out=p.querySelector('[data-results]'),button=p.querySelector('[data-search]');
 function show(){const x=current(),ok=!!x.proof&&x.addressText===field.value.trim()&&Number(x.proofExpiresAt)>Date.now();state.textContent=ok?'Confirmed map point: '+x.label:'Address needs map confirmation.'}
 field.addEventListener('input',()=>{
  const x=current();if(x.proof){delete x.proof;delete x.addressText;delete x.proofExpiresAt;save(null)}
  delete form.dataset.quoteTotal;delete form.dataset.quoteError;form.dataset.quoteSeq=String((Number(form.dataset.quoteSeq)||0)+1);
  out.replaceChildren();show();
 });
 button.onclick=async()=>{
  const q=field.value.trim();if(q.length<4||q.length>220){out.textContent='Enter a full address, city and PIN code.';return}
  if(!base||!apiKey){out.textContent='Address search is unavailable.';return}
  button.disabled=true;out.textContent='Searching for the entered address…';
  try{
   const r=await fetch(base+'/functions/v1/location-search-live',{method:'POST',headers:{'Content-Type':'application/json',apikey:apiKey,Authorization:'Bearer '+apiKey},body:JSON.stringify({q,nearby:false}),cache:'no-store'});
   const d=await r.json();if(!r.ok)throw Error();if(field.value.trim()!==q)return;
   out.replaceChildren();
   for(const row of (Array.isArray(d.results)?d.results:[]).slice(0,8)){
    if(row.lat==null||row.lon==null||!Number.isFinite(Number(row.lat))||!Number.isFinite(Number(row.lon)))continue;
    const b=document.createElement('button');b.type='button';b.className='dbestAddressResult';
    b.textContent=[row.label,row.detail].filter(Boolean).join(', ')+' · Confirm match';
    b.onclick=async()=>{
     if(field.value.trim()!==q){out.textContent='Address changed. Search again.';return}
     const token=window.DBEST_MEMBER_LIVE?.getToken?.()||'';if(!token){out.textContent='Sign in before confirming the address.';return}
     b.disabled=true;out.textContent='Confirming delivery point…';
     try{
      const res=await fetch(base+'/functions/v1/marketplace-master-order-live',{method:'POST',headers:{'Content-Type':'application/json',apikey:apiKey,'x-dbest-member-token':token},body:JSON.stringify({action:'confirm_delivery_address',address:q,lat:Number(row.lat),lng:Number(row.lon)}),cache:'no-store'});
      const v=await res.json();if(!res.ok||!v.proof)throw Error(v.error||'address_search_unavailable');
      if(field.value.trim()!==q){out.textContent='Address changed. Search again.';return}
      apply({source:'delivery_address',label:v.label,lat:Number(v.lat),lng:Number(v.lng),addressText:q,proof:v.proof,proofExpiresAt:v.expiresAt});
      save(commerceLocation);out.textContent='Delivery point confirmed.';show();refresh();
     }catch(_){out.textContent='Could not confirm this map match. Search again and select the matching address.'}
    };out.appendChild(b);
   }
   if(!out.children.length)out.textContent='No match found. Add the street, locality, city or PIN and search again.';
  }catch(_){out.textContent='Address search is unavailable. Please retry.'}
  finally{button.disabled=false}
 };
 show();if(current().proof&&current().addressText===field.value.trim())refresh();
}
function start(){
 if(!document.getElementById('dbestAddressPickerStyle')){
  const st=document.createElement('style');st.id='dbestAddressPickerStyle';st.textContent=
   '.dbestDeliveryPicker{border:1px solid #dce4f1;border-radius:14px;padding:14px;margin:10px 0;background:#fff;color:#172b48;display:grid;gap:9px}.dbestDeliveryPicker label{display:grid;gap:5px;font-weight:600}.dbestDeliveryPicker input{width:100%!important;min-width:0;height:44px;padding:8px 12px;border:1px solid #cbd6e6;border-radius:10px}.dbestAddressCurrent,.dbestDeliveryPicker small{color:#52647d;font-size:13px;overflow-wrap:anywhere}.dbestAddressActions{display:flex;gap:8px;flex-wrap:wrap}.dbestAddressActions button,.dbestAddressResult{border:1px solid #c9d8ef;background:#eef4ff;color:#174ca5;border-radius:10px;padding:9px 12px;font-weight:650}.dbestAddressResult{display:block;width:100%;text-align:left;margin-top:5px;overflow-wrap:anywhere}#dbestOfferCheckout input[type=radio],#dbestOfferCheckout input[type=checkbox]{width:18px!important;height:18px!important;min-width:18px!important;min-height:18px!important;margin:0 8px 0 0!important;vertical-align:middle;accent-color:#1761ff}#dbestOfferCheckout fieldset label{display:flex!important;align-items:center;gap:4px}';
  document.head.appendChild(st);
 }
 let queued=false;const scan=()=>{queued=false;mount(document.getElementById('dbestBrowseDeliveryAddress'));mountCheckout(document.getElementById('dbestCheckoutDeliveryAddress'))};
 const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(scan)}};
 new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true});schedule();
}
restore();window.DBEST_DELIVERY_ADDRESS={onDeviceLocation,choose,restore};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();