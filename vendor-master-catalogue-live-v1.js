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

 // Keep the order queue clear. Catalogue tools open only when requested.
 function installCatalogueShortcut(){
  const current=document.getElementById('panel-current'),dash=document.getElementById('dash');
  if(!current||!dash||document.getElementById('dbestVendorCatalogueShortcut'))return;
  const shortcut=btn('Master Catalogue',()=>{
   const nav=document.querySelector('[data-bottom-section="catalogue"]');if(!nav)return;
   const changed=mode!=='discover'||category!=='',wasStarted=started;
   mode='discover';category='';filter.value='';
   nav.click();activate();if(changed&&wasStarted)load(true);
   requestAnimationFrame(()=>root.scrollIntoView({behavior:'smooth',block:'start'}));
  });
  shortcut.id='dbestVendorCatalogueShortcut';shortcut.className='dbestVendorCatalogueShortcut';
  shortcut.setAttribute('aria-label','Open Master Catalogue');shortcut.hidden=true;
  const style=el('style');style.textContent='.dbestVendorCatalogueShortcut{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:calc(78px + env(safe-area-inset-bottom));z-index:34;display:flex;align-items:center;gap:8px;border:1px solid #b8caff;border-radius:999px;background:linear-gradient(135deg,#17489a,#2965ec);color:#fff;padding:12px 17px;font:800 14px system-ui;box-shadow:0 5px 18px #17489a40;cursor:pointer}.dbestVendorCatalogueShortcut[hidden]{display:none!important}.dbestVendorCatalogueShortcut:before{content:"▦";font-size:20px;line-height:1}body:has(#vendorMenu.open) .dbestVendorCatalogueShortcut{display:none!important}body:has(.dbestVendorCatalogueShortcut:not([hidden])) #panel-current{padding-bottom:72px}';
  document.head.append(style);dash.append(shortcut);
  function sync(){shortcut.hidden=dash.classList.contains('hidden')||current.classList.contains('hidden')||!token()}
  const observer=new MutationObserver(sync);observer.observe(current,{attributes:true,attributeFilter:['class']});observer.observe(dash,{attributes:true,attributeFilter:['class']});
  window.addEventListener('storage',sync);document.addEventListener('dbest:dashboard-refresh',sync);sync();
 }
 function activate(){if(!standalone&&(panel.classList.contains('hidden')||document.getElementById('dash')?.classList.contains('hidden')))return;
  const t=token();if(t!==session){session=t;started=false;sequence++;controller?.abort();grid.replaceChildren();category='';mode='discover';filter.removeAttribute('data-signature')}
  if(!started){if(!t){status.textContent='Sign in to the Vendor portal to browse your approved catalogue.';return}load(true)}
 }
 if(panel)new MutationObserver(activate).observe(panel,{attributes:true,attributeFilter:['class']});
 installCatalogueShortcut();activate();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();