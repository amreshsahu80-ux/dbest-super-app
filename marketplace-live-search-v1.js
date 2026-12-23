(function(){
'use strict';
const cfg=window.DBEST_RUNTIME_CONFIG||{},base=String(cfg.supabaseUrl||'').replace(/\/$/,''),key=String(cfg.supabasePublishableKey||'');
const state={seq:0,timer:null,rows:[],query:'',type:'',host:null};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function location(){
 try{if(typeof commerceLocation!=='undefined'&&commerceLocation&&commerceLocation.lat!=null&&commerceLocation.lng!=null&&Number.isFinite(Number(commerceLocation.lat))&&Number.isFinite(Number(commerceLocation.lng)))return {lat:Number(commerceLocation.lat),lng:Number(commerceLocation.lng)}}catch(_){}
 const x=window.DBEST_MARKETPLACE_CONTROLLER_V3?.customerLocation?.();
 return x&&Number.isFinite(Number(x.lat))&&Number.isFinite(Number(x.lng))?{lat:Number(x.lat),lng:Number(x.lng)}:null;
}
async function search(query,type){
 if(!base||!key)throw Error('Search is unavailable.');
 const loc=location(),headers={'apikey':key,'Content-Type':'application/json'};
 if(key.startsWith('eyJ'))headers.Authorization='Bearer '+key;
 const r=await fetch(base+'/functions/v1/marketplace-local-catalog-live',{method:'POST',cache:'no-store',headers,body:JSON.stringify({action:'public_search',query,marketType:type||'',...(loc?{customerLat:loc.lat,customerLng:loc.lng}:{})})});
 const d=await r.json();if(!r.ok)throw Error('Search is unavailable. Please retry.');return Array.isArray(d.results)?d.results:[];
}
function styles(){if(document.getElementById('dbestMarketSearchStyles'))return;const s=document.createElement('style');s.id='dbestMarketSearchStyles';s.textContent=`
.dbestMarketSearchResults{margin:14px 0;display:grid;gap:10px}
.dbestMarketSearchResults .dbestSearchRow{border:1px solid #dbe4f1;border-radius:16px;background:#fff;padding:14px;display:grid;gap:6px}
.dbestMarketSearchResults .dbestSearchRow b{font-size:17px;color:#172b4d}
.dbestMarketSearchResults small{color:#526174}
.dbestMarketSearchResults button{border:0;border-radius:10px;background:#195cff;color:white;padding:9px 13px;justify-self:start;font-weight:700}
.shopPage.dbestSearching .dbestMarketplaceOffers,.shopPage.dbestSearching #dbestSharedMasterShelf,.shopPage.dbestSearching > .productGrid,.shopPage.dbestSearching .vendorStrip,.shopPage.dbestSearching .categoryRow{display:none!important}
`;document.head.appendChild(s)}
function paint(host,rows){
 if(!host?.isConnected)return;
 host.innerHTML=rows.length?rows.map((r,i)=>`<article class="dbestSearchRow"><b>${esc(r.name)}</b><span>${esc(r.vendor_name)}${r.city?' · '+esc(r.city):''}</span><strong>₹${Number(r.listed_price||0).toLocaleString('en-IN')}</strong><small>${r.availability==='eligible'?'Delivery area eligible':r.availability==='outside_area'?'Outside your delivery area':'Check delivery availability'}</small><button type="button" data-dbs-action="${r.availability==='eligible'?'view':'location'}" data-dbs-index="${i}">${r.availability==='eligible'?'View seller':'Check delivery'}</button></article>`).join(''):'<div class="notice">No matching active listings found.</div>';
}
function schedule(host,query,type){
 clearTimeout(state.timer);const seq=++state.seq;state.host=host;state.query=query;state.type=type||'';state.rows=[];
 if(query.trim().length<2){host.innerHTML='<div class="notice">Enter at least two characters.</div>';return}
 host.innerHTML='<div class="notice">Searching live listings…</div>';
 state.timer=setTimeout(async()=>{try{const rows=await search(query,type);if(seq!==state.seq)return;state.rows=rows;paint(host,rows)}catch(e){if(seq===state.seq&&host.isConnected)host.innerHTML='<div class="notice">Search is unavailable. Please try again.</div>'}},220);
}
function open(query){
 styles();sectionScreen(`${sectionTopBar('🔎 Marketplace Search',esc(query),'openCommerceHub()')}<div class="sectionContent dbestSearchPage"><div id="dbestMarketSearchResults" class="dbestMarketSearchResults"></div></div>`);
 const host=document.getElementById('dbestMarketSearchResults');if(host)schedule(host,query,'');
}
function onInput(input){
 const page=input?.closest('.shopPage');if(!page)return;
 styles();const query=String(input.value||'').trim(),type=typeof marketState!=='undefined'?marketState.type:'';
 let host=page.querySelector('.dbestMarketSearchResults');
 if(query.length<2){page.classList.remove('dbestSearching');host?.remove();if(state.host===host){clearTimeout(state.timer);++state.seq}return}
 if(!host){host=document.createElement('div');host.className='dbestMarketSearchResults';input.closest('.shopToolbar')?.insertAdjacentElement('afterend',host)}
 if(!host.isConnected)return;page.classList.add('dbestSearching');schedule(host,query,type);
}
function checkLocation(){
 const host=state.host;if(!navigator.geolocation){if(host)host.insertAdjacentHTML('afterbegin','<div class="notice">Location is unavailable on this device.</div>');return}
 navigator.geolocation.getCurrentPosition(pos=>{
  try{if(typeof commerceLocation!=='undefined'){commerceLocation.lat=pos.coords.latitude;commerceLocation.lng=pos.coords.longitude;commerceLocation.accuracy=pos.coords.accuracy;commerceLocation.timestamp=pos.timestamp}}catch(_){}
  window.dispatchEvent(new CustomEvent('dbest-location-changed'));
  if(host?.isConnected)schedule(host,state.query,state.type);
 },()=>{if(host?.isConnected)host.insertAdjacentHTML('afterbegin','<div class="notice">Allow location access to check delivery.</div>')},{enableHighAccuracy:true,timeout:12000,maximumAge:60000});
}
async function view(row){
 if(!row)return;
 const controller=window.DBEST_MARKETPLACE_CONTROLLER_V3;
 if(controller?.loadSnapshot)await controller.loadSnapshot(true);
 if(typeof marketState!=='undefined')marketState={type:row.market_type,category:'All',vendor:row.vendor_id,search:''};
 window.openMarketplace(row.market_type,'All',row.vendor_id);
}
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-dbs-action]');if(!b||!b.closest('.dbestMarketSearchResults'))return;
 const row=state.rows[Number(b.dataset.dbsIndex)];
 if(b.dataset.dbsAction==='location')checkLocation();else if(b.dataset.dbsAction==='view')view(row);
});
window.DBEST_MARKETPLACE_SEARCH={open,onInput};
})();