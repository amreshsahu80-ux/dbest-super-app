(function(){
'use strict';
const writeSignal=()=>typeof AbortSignal.timeout==='function'?AbortSignal.timeout(15000):undefined;
const token=()=>{try{return localStorage.getItem('dbest_vendor_live_token')||''}catch(_){return ''}};
function el(tag,txt,cls){const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e}
function btn(txt,fn){const b=el('button',txt);b.type='button';b.onclick=fn;return b}
function install(){
 const panel=document.getElementById('panel-catalogue'),standalone=document.getElementById('dbestVendorMasterRoot');
 if(!panel&&!standalone)return;
 if(document.getElementById('dbestVendorMasterLive'))return;
 const root=el('section',null,'dbestVendorMaster');root.id='dbestVendorMasterLive';
 if(standalone)standalone.append(root);else panel.querySelector('.card').prepend(root);
 const style=el('style');style.textContent='.dbestVendorMaster{padding:14px;margin:0 0 18px;background:#f5f8ff;border:1px solid #d8e4f6;border-radius:16px;color:#18304e}.dbestVendorMaster h3{margin:0 0 6px}.dbestVendorMaster .vm-tools{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.dbestVendorMaster button,.dbestVendorMaster select,.dbestVendorMaster input{font:inherit;border:1px solid #c9d7eb;border-radius:9px;padding:9px;min-height:40px}.dbestVendorMaster button{background:#17489a;color:white;font-weight:700;cursor:pointer}.dbestVendorMaster button:disabled{opacity:.55;cursor:default}.dbestVendorMaster button[aria-pressed=true]{background:#113365}.dbestVendorMaster .vm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(155px,1fr));gap:10px}.dbestVendorMaster .vm-card{background:white;border:1px solid #dce5f2;border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:7px;min-width:0}.dbestVendorMaster .vm-card img{width:100%;height:120px;object-fit:contain;background:#f6f8fc;border-radius:8px}.dbestVendorMaster .vm-card input{width:100%;min-width:0}.dbestVendorMaster .vm-muted{font-size:12px;color:#52647d}.dbestVendorMaster .vm-status{margin:10px 0;font-size:14px}.dbestVendorMaster .vm-more{margin-top:12px}';document.head.append(style);
 const title=el('h3','DBest Master Catalogue'),hint=el('div','Browse approved products, select items and publish your price and stock.','vm-muted');
 const tools=el('div',null,'vm-tools'),status=el('div','', 'vm-status'),grid=el('div',null,'vm-grid');status.setAttribute('role','status');
 let mode='discover',category='',page=0,total=0,sequence=0,controller=null,session='',started=false;
 const mine=btn('My Catalogue',()=>switchMode('mine')),discover=btn('Browse Master Catalogue',()=>switchMode('discover')),filter=el('select');filter.setAttribute('aria-label','Approved category');filter.onchange=()=>{category=filter.value;load(true)};
 const more=btn('Load more',()=>load(false));more.className='vm-more';more.hidden=true;
 const photos=el('a','Product photo tools');photos.href='/vendor-catalogue-offers.html';tools.append(discover,mine,filter,photos);root.append(title,hint,tools,status,grid,more);
 function buttons(){discover.setAttribute('aria-pressed',String(mode==='discover'));mine.setAttribute('aria-pressed',String(mode==='mine'))}
 function switchMode(next){if(mode===next&&started)return;mode=next;category='';load(true)}
 function categories(list){const sig=JSON.stringify(list);if(filter.dataset.signature===sig)return;filter.dataset.signature=sig;filter.replaceChildren();const all=el('option','All approved categories');all.value='';filter.append(all);for(const c of list){const opt=el('option',c);opt.value=c;filter.append(opt)}filter.value=category}
 async function request(method,query,body,signal){
  const t=token();if(!t)throw Error('Vendor login required. Open the Vendor portal to sign in.');
  const r=await fetch('/api/runtime-config?mode=vendor-catalogue'+(query?'&'+query:''),{method,headers:{Authorization:'Bearer '+t,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',signal});
  const d=await r.json().catch(()=>({}));if(!r.ok||!d.ok)throw Error(d.error||'Catalogue unavailable');return d;
 }
 async function read(query,signal){for(let attempt=0;attempt<2;attempt++){try{return await request('GET',query,null,signal)}catch(e){if(signal.aborted||attempt||/session|eligible|category|login/i.test(e.message))throw e;await new Promise(r=>setTimeout(r,400))}}}
 function retry(message,fn){status.replaceChildren(el('span',message),document.createTextNode(' '),btn('Retry',fn))}
 async function load(reset){
  const n=++sequence;if(controller)controller.abort();controller=new AbortController();const local=controller;
  const timer=setTimeout(()=>local.abort(),12000);
  if(reset){page=0;total=0;grid.replaceChildren()}started=true;buttons();more.hidden=true;status.textContent='Loading catalogue…';
  const q=new URLSearchParams({page:String(page),catalogueMode:mode});if(category)q.set('category',category);
  try{const d=await read(q,local.signal);if(n!==sequence||!root.isConnected)return;
   categories(Array.isArray(d.approvedCategories)?d.approvedCategories:[]);total=Number(d.total)||0;
   const frag=document.createDocumentFragment();for(const x of d.items||[])frag.append(card(x,d));grid.append(frag);
   const count=grid.children.length;status.textContent=count?count+' of '+total+' products':(mode==='mine'?'No selected products yet. Browse the master catalogue to add items.':'No products in this approved category.');
   page++;more.hidden=count>=total||!(d.items||[]).length;
  }catch(e){if(n!==sequence)return;retry(/session|eligible|login/i.test(e.message)?'Please sign in again or check your vendor approval.':'Catalogue could not load. Please try again.',()=>load(reset))}
  finally{clearTimeout(timer)}
 }
 function card(x,permissions){
  const c=el('article',null,'vm-card');if(x.image_src){const img=el('img');img.src=x.image_src;img.alt=x.product_title||'';img.loading='lazy';img.decoding='async';img.onerror=()=>img.remove();c.append(img)}
  c.append(el('b',x.product_title||x.sku),el('div',[x.sku,x.category,x.brand,x.variant_pack].filter(Boolean).join(' · '),'vm-muted'));
  const msg=el('div','', 'vm-muted');msg.setAttribute('role','status');let selected=!!x.selected;
  const select=btn(selected?'✓ Selected':'＋ Select',async()=>{select.disabled=true;msg.textContent='Saving selection…';try{const d=await request('POST',null,{action:'select',sku:x.sku,selected:!selected},writeSignal());selected=d.selected===true;select.textContent=selected?'✓ Selected':'＋ Select';msg.textContent=d.notice||'Selection saved.'}catch(e){msg.textContent='Could not confirm selection. Refresh to check.'}finally{select.disabled=false}});
  c.append(select);
  const inputs={};for(const [key,label,value,min,step] of [['price','Selling price ₹',x.offer?.price_inclusive_gst??'',0.01,'0.01'],['mrp','MRP ₹ (optional)',x.offer?.mrp??x.mrp_inr??'',0,'0.01'],['stock','Stock',x.offer?.stock??'',0,'1']]){
   const l=el('label',label,'vm-muted'),i=el('input');i.type='number';i.min=String(min);i.step=step;i.value=String(value);l.append(i);inputs[key]=i;c.append(l);
  }
  const save=btn('Save price & stock',async()=>{if(!inputs.price.reportValidity()||!inputs.stock.reportValidity()||!inputs.mrp.reportValidity()||inputs.price.value===''||inputs.stock.value===''){msg.textContent='Enter a selling price and stock.';return}
   save.disabled=true;msg.textContent='Saving…';try{const d=await request('POST',null,{sku:x.sku,price:Number(inputs.price.value),mrp:inputs.mrp.value===''?null:Number(inputs.mrp.value),stock:Number(inputs.stock.value)},writeSignal());selected=true;select.textContent='✓ Selected';msg.textContent=d.notice||'Offer saved.'}catch(e){msg.textContent='Could not confirm save. Refresh to check before retrying.'}finally{save.disabled=false}
  });save.disabled=permissions.can_price===false||permissions.can_stock===false;c.append(save,msg);return c;
 }

 // Show the approved master catalogue directly on Vendor Home as well as in Catalogue.
 function installHome(){
  const current=document.getElementById('panel-current'),dash=document.getElementById('dash');
  if(!current||!dash||document.getElementById('dbestVendorMasterHome'))return;
  const home=el('section',null,'dbestVendorMaster vm-home');home.id='dbestVendorMasterHome';
  const head=el('div',null,'vm-home-head'),title=el('h3','DBest Master Catalogue');
  const browse=btn('Browse all products',()=>openCatalogue(''));
  head.append(title,browse);const hint=el('div','Products available for your approved categories.','vm-muted');
  const message=el('div','', 'vm-status'),preview=el('div',null,'vm-home-grid');
  message.setAttribute('role','status');home.append(head,hint,message,preview);
  current.prepend(home);
  const style=el('style');style.textContent='.vm-home{margin-bottom:14px!important;background:#fff!important}.vm-home-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.vm-home-head h3{font-size:18px;margin:0}.vm-home-head button{font-size:13px;min-height:36px}.vm-home-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.vm-home-product{border:1px solid #dce5f2;border-radius:12px;background:#f8faff;overflow:hidden;min-width:0}.vm-home-product button{width:100%;text-align:left;background:transparent;color:#18304e;border:0;padding:9px;display:flex;flex-direction:column;gap:5px;overflow-wrap:anywhere}.vm-home-product img{width:100%;height:85px;object-fit:contain;background:#fff;border-radius:7px}.vm-home-product small{color:#52647d}';document.head.append(style);
  let lastToken='',lastLoad=0,seq=0,controller=null;
  function openCatalogue(cat){
   const nav=document.querySelector('[data-bottom-section="catalogue"]');if(!nav)return;
   nav.click();activate();mode='discover';category=cat||'';filter.value=category;
   if(cat)load(true);
   requestAnimationFrame(()=>root.scrollIntoView({behavior:'smooth',block:'start'}));
  }
  async function update(force=false){
   const t=token(),visible=!dash.classList.contains('hidden')&&!current.classList.contains('hidden');
   if(t!==lastToken){lastToken=t;lastLoad=0;seq++;controller?.abort();preview.replaceChildren();message.replaceChildren()}
   if(!visible)return;
   if(!t){message.textContent='Sign in to view your approved catalogue.';return}
   if(!force&&lastLoad&&Date.now()-lastLoad<60000)return;
   const n=++seq;controller?.abort();controller=new AbortController();const local=controller;
   const timer=setTimeout(()=>local.abort(),12000);lastLoad=Date.now();message.textContent='Loading master catalogue…';
   try{
    const d=await request('GET',new URLSearchParams({page:'0',catalogueMode:'discover'}),null,local.signal);
    if(n!==seq||token()!==t||!home.isConnected)return;
    const rows=Array.isArray(d.items)?d.items:[];preview.replaceChildren();
    for(const x of rows.slice(0,4)){
     const card=el('article',null,'vm-home-product'),b=btn('',()=>openCatalogue(x.category));
     if(x.image_src){const img=el('img');img.src=x.image_src;img.alt='';img.loading='lazy';img.onerror=()=>img.remove();b.append(img)}
     b.append(el('b',x.product_title||x.sku),el('small',x.category||''));card.append(b);preview.append(card);
    }
    message.textContent=rows.length?'Showing '+Math.min(4,rows.length)+' of '+Number(d.total||rows.length)+' approved products.':'No master products are available for your approved categories.';
   }catch(e){
    if(n!==seq)return;preview.replaceChildren();lastLoad=0;
    message.replaceChildren(el('span',/session|eligible|category|login/i.test(e.message)?'Please sign in again or check your vendor approval.':'Master catalogue could not load.'),document.createTextNode(' '),btn('Retry',()=>update(true)));
   }finally{clearTimeout(timer)}
  }
  const observer=new MutationObserver(()=>update());observer.observe(current,{attributes:true,attributeFilter:['class']});observer.observe(dash,{attributes:true,attributeFilter:['class']});
  document.addEventListener('dbest:dashboard-refresh',()=>update());window.addEventListener('storage',()=>update());void update();
 }
 function activate(){if(!standalone&&(panel.classList.contains('hidden')||document.getElementById('dash')?.classList.contains('hidden')))return;
  const t=token();if(t!==session){session=t;started=false;sequence++;controller?.abort();grid.replaceChildren();category='';mode='discover';filter.removeAttribute('data-signature')}
  if(!started){if(!t){status.textContent='Sign in to the Vendor portal to browse your approved catalogue.';return}load(true)}
 }
 if(panel)new MutationObserver(activate).observe(panel,{attributes:true,attributeFilter:['class']});
 installHome();activate();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();