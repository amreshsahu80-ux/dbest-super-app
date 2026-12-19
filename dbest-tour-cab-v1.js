(function () {
  'use strict';
  const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = x => '₹' + Number(x || 0).toLocaleString('en-IN');
  const icons = {
    pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    car:'<path d="m3 14 2-6h14l2 6v5h-3v-2H6v2H3zM3 14h18M7 8l2-4h6l2 4"/><path d="M6 15h2m8 0h2"/>',
    route:'<circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h10a4 4 0 0 1 0 8H7a3 3 0 0 0 0 6h10"/>',
    back:'<path d="m15 18-6-6 6-6"/>'
  };
  const icon = k => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[k]+'</svg>';
  let dialog, state, api, busy=false, pushed=false, closing=false, timer, searchSeq=0;
  const cfg = () => Object.assign({},window.DBEST_RUNTIME_CONFIG,window.DBEST_RUNTIME_SECRETS);
  const token = () => { try { return localStorage.getItem('dbest_member_live_token') || ''; } catch (_) { return ''; } };
  const ist = d => new Date(d.getTime()+330*60000).toISOString().slice(0,16);
  function fresh() {
    return {step:1,pickup:null,destination:null,stops:[],start:'',end:'',passengers:1,returnToPickup:true,quotes:[],selected:null,requestKey:null,fields:{},error:'',result:null};
  }
  function styles() {
    if(document.getElementById('dbest-tour-css')) return;
    const s=document.createElement('style');s.id='dbest-tour-css';s.textContent=`
#dbest-tour{box-sizing:border-box;border:0;padding:0;color:#172740;background:#f3f6fb;width:min(100%,680px);max-width:100%;height:min(94dvh,920px);max-height:100%;border-radius:24px;box-shadow:0 18px 65px #14244645;font:15px/1.45 system-ui,-apple-system,sans-serif;overflow:hidden}
#dbest-tour::backdrop{background:#15234170}
#dbest-tour *{box-sizing:border-box}
#dbest-tour .dt-shell{height:100%;display:flex;flex-direction:column}
#dbest-tour .dt-head{display:flex;align-items:center;gap:12px;padding:16px 18px;background:white;border-bottom:1px solid #e0e6ef}
#dbest-tour .dt-head h2{margin:0;font-size:20px;line-height:1.2;color:#142744}
#dbest-tour .dt-head small,#dbest-tour .muted{color:#596b82;font-size:13px}
#dbest-tour button{font:inherit;cursor:pointer}
#dbest-tour button:disabled{opacity:.55;cursor:wait}
#dbest-tour .dt-icon{border:1px solid #dbe3ef;background:#f4f7fd;color:#2555ad;border-radius:13px;width:42px;height:42px;display:grid;place-items:center;flex-shrink:0}
#dbest-tour svg{width:21px;height:21px}
#dbest-tour .dt-body{overflow:auto;overscroll-behavior:contain;padding:16px;flex:1}
#dbest-tour .dt-steps{display:flex;gap:6px;margin:0 0 15px}
#dbest-tour .dt-steps span{height:4px;flex:1;border-radius:8px;background:#dce4f0}
#dbest-tour .dt-steps .active{background:#315df2}
#dbest-tour .dt-card{background:#fff;border:1px solid #dfe6f0;border-radius:20px;padding:16px;margin-bottom:12px}
#dbest-tour h3{font-size:19px;margin:0 0 5px;color:#172740}
#dbest-tour p{margin:5px 0 12px}
#dbest-tour label{display:block;font-size:13px;font-weight:700;color:#435671;margin:12px 0 5px}
#dbest-tour input:not([type=checkbox]),#dbest-tour select{width:100%;min-width:0;border:1px solid #ccd7e7;border-radius:13px;background:#f8faff;padding:12px;color:#172740;font:inherit;outline-color:#315df2}
#dbest-tour .dt-row{display:flex;gap:8px;align-items:center}
#dbest-tour .dt-row>*{min-width:0}
#dbest-tour .dt-row>input{flex:1}
#dbest-tour .dt-link{border:0;background:transparent;color:#2855bb;font-weight:700;padding:8px 2px}
#dbest-tour .dt-primary{width:100%;border:0;background:#315df2;color:white;border-radius:15px;padding:14px;font-weight:750;min-height:50px}
#dbest-tour .dt-foot{padding:12px 16px max(12px,env(safe-area-inset-bottom));background:#fff;border-top:1px solid #dfe6f0}
#dbest-tour .dt-results{border:1px solid #dce5f2;border-radius:13px;overflow:hidden;margin-top:4px}
#dbest-tour .dt-result{display:block;text-align:left;width:100%;border:0;border-bottom:1px solid #e5eaf3;background:#fff;color:#233c60;padding:11px}
#dbest-tour .dt-result:last-child{border:0}
#dbest-tour .dt-vehicle{width:100%;text-align:left;background:white;border:1px solid #dce4ef;border-radius:17px;padding:13px;margin:0 0 9px;color:#172740}
#dbest-tour .dt-vehicle.selected{border:2px solid #315df2;background:#eef3ff;padding:12px}
#dbest-tour .dt-vehicle .dt-row{justify-content:space-between}
#dbest-tour .dt-car{background:#eaf0ff;color:#315df2;border-radius:13px;padding:9px;display:grid;place-items:center}
#dbest-tour .dt-price{font-size:19px;color:#234ab8;font-weight:800;white-space:nowrap}
#dbest-tour .dt-notice{background:#edf3ff;border-radius:13px;padding:11px;color:#344c73;font-size:13px;margin:10px 0}
#dbest-tour .dt-error{background:#fff0ed;color:#9b2e21;padding:12px;border-radius:12px;margin:0 0 10px}
#dbest-tour .dt-stop{border-top:1px solid #e2e8f1;margin-top:12px;padding-top:3px}
@media(max-width:700px){#dbest-tour{margin:0;width:100%;height:100dvh;max-height:100dvh;border-radius:0}#dbest-tour .dt-body{padding:12px}}
`;document.head.appendChild(s);
  }
  function mount() {
    if(dialog) return;
    styles();dialog=document.createElement('dialog');dialog.id='dbest-tour';dialog.setAttribute('aria-label','DBest Tour Cab');document.body.appendChild(dialog);
    dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
    dialog.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b||busy)return;
      const act=b.dataset.act;if(!act)return;
      if(act==='close')return close();
      if(act==='back'){if(state.step===1)return close();state.step=state.step>=4?1:state.step-1;state.error='';render();return;}
      if(act==='add'){if(state.stops.length<8){state.stops.push(null);render();}return;}
      if(act==='remove'){const i=Number(b.dataset.i);state.stops.splice(i,1);const f={pickup:state.fields.pickup,destination:state.fields.destination};state.stops.forEach((p,n)=>{f['stop'+n]=p?.label||'';});state.fields=f;render();return;}
      if(act==='pick'){selectResult(b);return;}
      if(act==='gps'){gps();return;}
      if(act==='estimate'){estimate();return;}
      if(act==='vehicle'){state.selected=b.dataset.key;render();return;}
      if(act==='review'){state.step=3;state.error='';render();return;}
      if(act==='request'){submit();return;}
      if(act==='history'){historyView();return;}
      if(act==='new'){state=fresh();render();return;}
      if(act==='login'){location.href='/preview-member-login-v2.html?return=%2F';}
    });
    dialog.addEventListener('input',e=>{
      const el=e.target,k=el.dataset.field;if(!k)return;
      if(k==='start'||k==='end')state[k]=el.value;
      else if(k==='passengers')state.passengers=Number(el.value);
      else if(k==='returnToPickup')state.returnToPickup=el.checked;
      else {
        state.fields[k]=el.value;setPoint(k,null);
        clearTimeout(timer);const seq=++searchSeq;
        const box=dialog.querySelector('[data-results="'+k+'"]');if(box)box.innerHTML='';
        if(el.value.trim().length>=3)timer=setTimeout(()=>suggest(k,el.value.trim(),seq),450);
      }
    });
    window.addEventListener('popstate',e=>{
      if(closing){closing=false;e.stopImmediatePropagation();return;}
      if(dialog.open&&pushed&&!e.state?.dbestTour){pushed=false;dialog.close();e.stopImmediatePropagation();}
    },true);
  }
  function setPoint(k,p) {
    if(k==='pickup'||k==='destination')state[k]=p;
    else if(k.startsWith('stop'))state.stops[Number(k.slice(4))]=p;
  }
  function field(k,label,p,extra='') {
    const val=state.fields[k] ?? p?.label ?? '';
    return '<label for="dt-'+k+'">'+label+'</label><div class="dt-row"><input id="dt-'+k+'" data-field="'+k+'" autocomplete="off" placeholder="Search a place or address" value="'+esc(val)+'">'+extra+'</div><div data-results="'+k+'"></div>';
  }
  function head(title,sub) {
    return '<div class="dt-head"><button type="button" class="dt-icon" data-act="back" aria-label="Back">'+icon('back')+'</button><div style="flex:1"><h2>'+title+'</h2><small>'+sub+'</small></div><button type="button" class="dt-icon" data-act="close" aria-label="Close">✕</button></div>';
  }
  function render() {
    if(!dialog)return;
    const steps=state.step<=3?'<div class="dt-steps">'+[1,2,3].map(n=>'<span class="'+(n<=state.step?'active':'')+'"></span>').join('')+'</div>':'';
    let body='',foot='',title='Tour Cab',sub='Plan your journey';
    if(state.step===1) {
      body=steps+'<div class="dt-card"><h3>Plan your tour</h3><p class="muted">Choose your route and sightseeing stops.</p>'+
        field('pickup','Pickup location',state.pickup,'<button type="button" class="dt-icon" data-act="gps" aria-label="Use current location">◎</button>')+
        field('destination','Tour destination',state.destination)+
        state.stops.map((p,i)=>'<div class="dt-stop">'+field('stop'+i,'Place '+(i+1),p,'<button type="button" class="dt-icon" data-act="remove" data-i="'+i+'" aria-label="Remove place">✕</button>')+'</div>').join('')+
        (state.stops.length<8?'<button type="button" class="dt-link" data-act="add">＋ Add sightseeing place</button>':'')+
        '<label style="display:flex;align-items:center;gap:9px"><input type="checkbox" data-field="returnToPickup" '+(state.returnToPickup?'checked':'')+'> Return to pickup location</label></div>'+
        '<div class="dt-card"><h3>Dates & travellers</h3><label for="dt-start">Pickup date and time</label><input id="dt-start" type="datetime-local" data-field="start" min="'+ist(new Date())+'" value="'+esc(state.start)+'">'+
        '<label for="dt-end">Drop date and time</label><input id="dt-end" type="datetime-local" data-field="end" min="'+esc(state.start||ist(new Date()))+'" value="'+esc(state.end)+'">'+
        '<label for="dt-pass">Passengers</label><select id="dt-pass" data-field="passengers">'+Array.from({length:60},(_,i)=>'<option '+(state.passengers===i+1?'selected':'')+'>'+(i+1)+'</option>').join('')+'</select><p class="muted">Times are in India Standard Time.</p></div>';
      foot='<button type="button" class="dt-primary" data-act="estimate">Compare vehicles</button><button type="button" class="dt-link" data-act="history">My tour requests</button>';
    } else if(state.step===2) {
      sub='Step 2 of 3 · Choose a vehicle';
      body=steps+'<div class="dt-card"><h3>Vehicle estimates</h3><p class="muted">'+esc(state.destination.label)+'</p><div class="dt-notice">'+state.quotes[0]?.routeKm+' km route · '+state.quotes[0]?.days+' billing day(s). Estimates include vehicle, fuel and driver allowances.</div></div>'+
       state.quotes.map(q=>'<button type="button" class="dt-vehicle '+(state.selected===q.vehicleKey?'selected':'')+'" data-act="vehicle" data-key="'+esc(q.vehicleKey)+'"><div class="dt-row"><span class="dt-car">'+icon('car')+'</span><div style="flex:1"><strong>'+esc(q.label)+'</strong><div class="muted">Up to '+q.seats+' seats</div></div><span class="dt-price">'+money(q.total)+'</span></div></button>').join('')+
       '<div class="dt-notice">Tolls, parking, permits and applicable taxes are extra where applicable. Final charges depend on the supplier.</div>';
      foot='<button type="button" class="dt-primary" data-act="review" '+(!state.selected?'disabled':'')+'>Review journey</button>';
    } else if(state.step===3) {
      sub='Step 3 of 3 · Review';
      const q=state.quotes.find(x=>x.vehicleKey===state.selected);
      body=steps+'<div class="dt-card"><h3>Journey review</h3><p><b>Pickup</b><br>'+esc(state.pickup.label)+'</p><p><b>Destination</b><br>'+esc(state.destination.label)+'</p>'+
        state.stops.map((p,i)=>'<p><b>Place '+(i+1)+'</b><br>'+esc(p.label)+'</p>').join('')+
        '<p><b>Drop</b><br>'+esc(state.returnToPickup?state.pickup.label:state.stops.at(-1)?.label||state.destination.label)+'</p>'+
        '<p><b>Pickup</b> '+esc(state.start.replace('T',' '))+'<br><b>Drop</b> '+esc(state.end.replace('T',' '))+'</p><p><b>Passengers</b> '+state.passengers+'</p></div>'+
        '<div class="dt-card"><h3>'+esc(q.label)+'</h3><p>'+q.routeKm+' km route · '+q.billKm+' billable km · '+q.days+' day(s)</p><div class="dt-price">'+money(q.total)+' estimated total</div>'+
        '<p class="muted">Includes vehicle, fuel, driver allowance and applicable night halt allowance.</p><p class="muted">Tolls, parking, state permits and applicable taxes are extra where applicable.</p></div>'+
        '<div class="dt-notice">Submitting sends a request for supplier confirmation. No payment is collected here.</div>';
      foot='<button type="button" class="dt-primary" data-act="request">Request this vehicle</button>';
    } else if(state.step===4) {
      sub='Request submitted';body='<div class="dt-card"><h3>Tour request received</h3><p>Your request is awaiting supplier confirmation.</p><p class="muted">Reference '+esc(state.result?.id)+'</p></div>';
      foot='<button type="button" class="dt-primary" data-act="history">View my tour requests</button>';
    } else if(state.step===5) {
      sub='My tour requests';body='<div class="dt-card"><h3>Tour requests</h3></div>'+
       (state.history||[]).map(r=>'<div class="dt-card"><strong>'+esc(r.estimate?.label||r.vehicle_key)+'</strong><p>'+esc(r.itinerary?.destination?.label)+'</p><p>'+money(r.confirmed_total||r.estimate?.total)+' · '+esc(r.status.replaceAll('_',' '))+'</p><small class="muted">'+esc(r.id)+'</small></div>').join('')+
       (!(state.history||[]).length?'<p class="muted">No tour requests yet.</p>':'');
      foot='<button type="button" class="dt-primary" data-act="new">Plan another tour</button>';
    }
    dialog.innerHTML='<div class="dt-shell">'+head(title,sub)+'<div class="dt-body">'+(state.error?'<div class="dt-error" role="alert">'+esc(state.error)+'</div>':'')+body+
      (state.error==='Please sign in to your DBest account to continue.'?'<button type="button" class="dt-link" data-act="login">Sign in</button>':'')+'</div><div class="dt-foot">'+foot+'</div></div>';
  }
  function error(msg) {state.error=msg;render();dialog.querySelector('.dt-body').scrollTop=0;}
  async function suggest(k,q,seq) {
    const box=dialog.querySelector('[data-results="'+k+'"]');if(!box)return;
    box.innerHTML='<div class="dt-notice">Searching places…</div>';
    try {
      const rows=await api.search(q,'p');
      if(seq!==searchSeq||!box.isConnected)return;
      box._rows=rows;box.className='dt-results';box.innerHTML=rows.length?rows.slice(0,6).map((r,i)=>'<button type="button" class="dt-result" data-act="pick" data-k="'+k+'" data-i="'+i+'">'+esc(r.label)+'</button>').join(''):'<div class="dt-notice">No places found. Try a more specific address.</div>';
    } catch (_) {if(box.isConnected)box.innerHTML='<div class="dt-notice">Place search unavailable. Try again.</div>';}
  }
  async function selectResult(b) {
    const k=b.dataset.k,box=dialog.querySelector('[data-results="'+k+'"]'),row=box?._rows?.[Number(b.dataset.i)];if(!row)return;
    const p=await api.resolve(row);if(!p||!Number.isFinite(+p.lat)||!Number.isFinite(+p.lng))return error('Could not resolve this place. Please search again.');
    const y=dialog.querySelector('.dt-body').scrollTop;setPoint(k,{label:p.label,lat:+p.lat,lng:+p.lng});state.fields[k]=p.label;state.error='';render();dialog.querySelector('.dt-body').scrollTop=y;
  }
  function gps() {
    if(!navigator.geolocation)return error('Location is unavailable. Search for your pickup instead.');
    const b=dialog.querySelector('[data-act="gps"]');b.disabled=true;
    navigator.geolocation.getCurrentPosition(async p=>{
      const lat=p.coords.latitude,lng=p.coords.longitude;
      let label='Current location';
      try {label=await api.reverse(lat,lng)||label;}catch(_){}
      if(!dialog.open||state.step!==1)return;
      state.pickup={label,lat,lng};state.fields.pickup=label;state.error='';render();
    },()=>{if(b.isConnected){b.disabled=false;error('Location permission unavailable. Search for your pickup instead.');}},{enableHighAccuracy:true,timeout:12000,maximumAge:30000});
  }
  async function call(body) {
    if(body.action!=='estimate'&&!token())throw new Error('Please sign in to your DBest account to continue.');
    const c=cfg(),base=String(c.supabaseUrl||'').replace(/\/$/,'');
    const r=await fetch(base+'/functions/v1/tour-cab-live',{method:'POST',headers:{'content-type':'application/json',apikey:c.supabasePublishableKey||c.supabaseAnonKey||'','x-dbest-member-token':token()},body:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
    const j=await r.json();
    if(r.status===401)throw new Error('Please sign in to your DBest account to continue.');
    if(!r.ok) {const e=new Error(r.status===429?'Too many estimate requests. Please try again shortly.':j.error==='route_unavailable'?'Route estimation is temporarily unavailable. Please try again.':j.error==='estimate_changed'?'The estimate changed. Review the updated price.':'Unable to complete the request. Check your journey details and try again.');e.data=j;throw e;}
    return j;
  }
  const trip=()=>({pickup:state.pickup,destination:state.destination,stops:state.stops,start:state.start,end:state.end,passengers:state.passengers,returnToPickup:state.returnToPickup});
  async function estimate() {
    if(!state.pickup||!state.destination||state.stops.some(p=>!p))return error('Select a pickup, destination and each added place from the search results.');
    if(!state.start||!state.end||state.end<=state.start||state.start<ist(new Date()))return error('Choose a future pickup and a later drop date and time.');
    busy=true;const b=dialog.querySelector('[data-act="estimate"]');b.disabled=true;b.textContent='Calculating estimates…';
    try {
      const j=await call({action:'estimate',itinerary:trip()});
      if(!j.quotes?.length)throw new Error('No configured vehicle has enough seats for this group.');
      const order=['sedan','ertiga','innova','crysta','traveller','urbania','bus_ac','bus_non_ac'];
      state.quotes=j.quotes.sort((a,b)=>order.indexOf(a.vehicleKey)-order.indexOf(b.vehicleKey));state.selected=null;state.requestKey=null;state.step=2;state.error='';
    }catch(e){state.error=e.message||'Unable to calculate estimates.';}finally{busy=false;render();dialog.querySelector('.dt-body').scrollTop=0;}
  }
  async function submit() {
    const q=state.quotes.find(x=>x.vehicleKey===state.selected);if(!q)return;
    if(!state.requestKey)state.requestKey=crypto.randomUUID();
    busy=true;const b=dialog.querySelector('[data-act="request"]');b.disabled=true;b.textContent='Submitting…';
    try {const j=await call({action:'request',itinerary:trip(),vehicleKey:q.vehicleKey,expectedTotal:q.total,requestKey:state.requestKey});state.result=j.request;state.step=4;state.error='';}
    catch(e){if(e.data?.error==='estimate_changed'&&e.data.quote){state.quotes=state.quotes.map(x=>x.vehicleKey===q.vehicleKey?e.data.quote:x);}state.error=e.message||'Unable to submit.';}
    finally{busy=false;render();dialog.querySelector('.dt-body').scrollTop=0;}
  }
  async function historyView() {
    busy=true;
    try{const j=await call({action:'history'});state.history=j.requests||[];state.step=5;state.error='';}
    catch(e){state.error=e.message||'Unable to load requests.';}finally{busy=false;render();}
  }
  function close() {
    if(busy)return;
    if(dialog?.open)dialog.close();
    if(pushed&&history.state?.dbestTour){pushed=false;closing=true;history.back();}else pushed=false;
  }
  window.DBEST_TOUR_CAB={
    open(helpers) {
      api=helpers;mount();if(dialog.open)return;
      state=fresh();
      const p=helpers.pickup;if(p?.label&&Number.isFinite(+p.lat)&&Number.isFinite(+p.lng)){state.pickup={label:String(p.label).slice(0,250),lat:+p.lat,lng:+p.lng};}
      try{history.pushState({dbestTour:true},'',location.href);pushed=true;}catch(_){pushed=false;}
      render();dialog.showModal();
    }
  };
})();
