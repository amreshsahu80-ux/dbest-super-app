(function(){
 'use strict';
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const money=x=>'₹'+Number(x||0).toLocaleString('en-IN');
 let dialog,view='requests',rows=[],rates=[],err='',busy=false;
 const token=()=>{try{return window.DBEST_OWNER_AUTH_BRIDGE?.getOwnerToken?.()||sessionStorage.getItem('dbest_owner_session_token')||'';}catch(_){return '';}};
 async function call(body){
   const c=Object.assign({},window.DBEST_RUNTIME_CONFIG,window.DBEST_RUNTIME_SECRETS);
   if(!token())throw Error('Please sign in to the Owner Console again.');
   const key=c.supabasePublishableKey||c.supabaseAnonKey||'';
   const r=await fetch(String(c.supabaseUrl||'').replace(/\/$/,'')+'/functions/v1/tour-cab-live',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json','x-dbest-owner-token':token()},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
   const j=await r.json();if(!r.ok)throw Error(r.status===401?'Owner session expired. Sign in again.':'Unable to save or load. Refresh and try again.');return j;
 }
 function mount(){
   if(dialog)return;
   const css=document.createElement('style');css.textContent=`
   #dbest-owner-tour{border:0;border-radius:20px;width:min(94vw,760px);max-height:90dvh;padding:18px;color:#172740;font:15px/1.45 system-ui;background:#f5f7fc}
   #dbest-owner-tour::backdrop{background:#15234180}
   #dbest-owner-tour .ot-card{background:white;border:1px solid #dce4ef;border-radius:15px;padding:14px;margin:10px 0}
   #dbest-owner-tour button{font:inherit;cursor:pointer;border:1px solid #ccd7e7;border-radius:10px;padding:8px 12px;background:white;color:#244eaa;margin:3px}
   #dbest-owner-tour input,#dbest-owner-tour textarea{font:inherit;border:1px solid #ccd7e7;border-radius:9px;padding:8px;width:100%;box-sizing:border-box}
   #dbest-owner-tour label{display:block;margin:8px 0;color:#415575}
   #dbest-owner-tour h2,#dbest-owner-tour h3{margin:4px 0}#dbest-owner-tour p{margin:5px 0}
   #dbest-owner-tour .ot-error{color:#a83225;background:#fff0ed;padding:10px;border-radius:10px}
   `;document.head.appendChild(css);
   dialog=document.createElement('dialog');dialog.id='dbest-owner-tour';document.body.appendChild(dialog);
   dialog.addEventListener('click',e=>{
     const b=e.target.closest('button[data-ot]');if(!b||busy)return;
     const a=b.dataset.ot;if(a==='close')return dialog.close();
     if(a==='requests'||a==='rates'){view=a;return load();}
     if(a==='confirm'||a==='decline')return updateRequest(b,a);
     if(a==='save')return saveRate(b);
   });
 }
 function render(){
   dialog.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between"><h2>Tour Cab management</h2><button data-ot="close">Close</button></div>'+
    '<button data-ot="requests">Requests</button><button data-ot="rates">Rate settings</button>'+
    (err?'<p class="ot-error">'+esc(err)+'</p>':'')+
    (view==='requests'?(rows.length?rows.map(r=>{
      const t=r.itinerary||{};
      return '<div class="ot-card" data-id="'+esc(r.id)+'"><h3>'+esc(r.estimate?.label||r.vehicle_key)+'</h3><p>'+esc(t.pickup?.label)+' → '+esc(t.destination?.label)+'</p>'+
       (t.stops||[]).map(p=>'<p>Stop: '+esc(p.label)+'</p>').join('')+
       '<p>'+esc(t.start)+' to '+esc(t.end)+' · '+esc(t.passengers)+' passengers</p><p>Estimate '+money(r.estimate?.total)+' · '+esc(r.status.replaceAll('_',' '))+'</p><p>Booking: '+esc(r.booking_mode==='advance_5'?'5% advance':'Zero upfront')+' · Payment: '+esc(r.payment_status||'not collected')+'</p>'+(r.payment_status==='refund_due'?'<p class="ot-error">Refund required. Process the advance refund in Razorpay and record it for the customer.</p>':'')+'<p>Member '+esc(r.member_id)+' · '+esc(r.id)+'</p>'+
       (r.status==='pending_supplier_confirmation'?'<label>Supplier reference<input class="ot-ref" maxlength="120"></label><label>Confirmed customer total (₹)<input class="ot-total" type="number" min="1"></label><label>Customer note / decline reason<textarea class="ot-note" maxlength="500"></textarea></label><button data-ot="confirm">Confirm after supplier approval</button><button data-ot="decline">Decline</button>':('<p>'+esc(r.supplier_reference||'')+' '+esc(r.confirmation_note||'')+'</p>'))+'</div>';
    }).join(''):'<p>No tour requests yet.</p>'):rates.map(v=>
     '<div class="ot-card" data-key="'+esc(v.vehicle_key)+'"><h3>'+esc(v.label)+'</h3>'+
     [['rate_per_km','Cost per km (₹)'],['min_km_day','Minimum km per day'],['driver_day','Driver allowance per day (₹)'],['night_halt','Night halt per night (₹)']].map(([k,l])=>'<label>'+l+'<input type="number" min="'+(k==='min_km_day'?'250':'0')+'" step="'+(k==='min_km_day'?'1':'any')+'" data-rate="'+k+'" value="'+esc(v[k])+'"></label>').join('')+
     '<label><input style="width:auto" type="checkbox" data-rate="enabled" '+(v.enabled?'checked':'')+'> Available for estimates</label><button data-ot="save">Save rates</button></div>').join(''));
 }
 async function load(){busy=true;err='';dialog.innerHTML='<p>Loading…</p>';try{const j=await call({action:view==='requests'?'owner_list':'owner_rates'});if(view==='requests')rows=j.requests||[];else rates=j.rates||[];}catch(e){err=e.message;}finally{busy=false;render();}}
 async function updateRequest(b,action){
   const card=b.closest('[data-id]'),ref=card.querySelector('.ot-ref').value.trim(),total=Number(card.querySelector('.ot-total').value),note=card.querySelector('.ot-note').value.trim();
   if(action==='confirm'&&(!ref||!Number.isFinite(total)||total<=0)) {err='Enter the supplier reference and confirmed customer total.';return showError();}
   if(action==='decline'&&!note){err='Enter a reason for the customer.';return showError();}
   busy=true;try{await call({action:'owner_update',id:card.dataset.id,status:action==='confirm'?'confirmed':'declined',supplierReference:ref,confirmedTotal:total,note});await load();}catch(e){err=e.message;showError();}finally{busy=false;}
 }
 function showError(){let box=dialog.querySelector('.ot-error');if(!box){box=document.createElement('p');box.className='ot-error';dialog.prepend(box);}box.textContent=err;}
 async function saveRate(b){
   const card=b.closest('[data-key]'),rate={vehicle_key:card.dataset.key};
   card.querySelectorAll('[data-rate]').forEach(el=>rate[el.dataset.rate]=el.type==='checkbox'?el.checked:Number(el.value));
   busy=true;try{await call({action:'owner_rate_update',rate});await load();}catch(e){err=e.message;showError();}finally{busy=false;}
 }
 function inject(){
   const root=document.querySelector('.sectionContent.owner55');
   if(!root||!token()||document.getElementById('dbestOwnerTourButton'))return;
   const b=document.createElement('button');b.id='dbestOwnerTourButton';b.className='owner55Action';b.innerHTML='<span>🚐</span><b>Tour Cab</b><small>Requests & rates</small>';
   b.onclick=()=>{mount();view='requests';dialog.showModal();load();};root.appendChild(b);
 }
 let scheduled=false;new MutationObserver(()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;inject();});}).observe(document.documentElement,{childList:true,subtree:true});
 inject();
})();
