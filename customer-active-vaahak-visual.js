;(()=>{if(window.DBEST_DOM_WORK)return;
window.DBEST_DOM_WORK={watch(selector,run){
 let queued=false;
 const schedule=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;run()})};
 const matches=n=>n.nodeType===1&&(n.matches(selector)||!!n.querySelector(selector));
 const observer=new MutationObserver(records=>{for(const r of records){if([...r.addedNodes,...r.removedNodes].some(matches)){schedule();break}}});
 observer.observe(document.documentElement,{childList:true,subtree:true});return {observer,schedule};
}};
})();
(function(){
'use strict';
const VERSION='1.1.0',cfg=window.DBEST_RUNTIME_CONFIG||{},BASE=String(cfg.supabaseUrl||'').replace(/\/$/,''),KEY=cfg.supabasePublishableKey||'',API=BASE+'/functions/v1/marketplace-member-orders';
let wrapped=false;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function ensureMarketplacePaymentFlow(){if(window.DBEST_CUSTOMER_HANDOVER_UI||document.querySelector('script[data-dbest-customer-marketplace-payment]'))return;const s=document.createElement('script');s.src='/customer-marketplace-delivery-pin-ui-v1.js?v=20260916-pad5';s.async=true;s.setAttribute('data-dbest-customer-marketplace-payment','1');(document.body||document.documentElement).appendChild(s)}
function token(){try{return window.DBEST_MEMBER_LIVE?.getToken?.()||localStorage.getItem('dbest_member_live_token')||''}catch(e){return''}}
function headers(){const h={'apikey':KEY,'Content-Type':'application/json','x-dbest-member-token':token()};if(String(KEY).startsWith('eyJ'))h.Authorization='Bearer '+KEY;return h}
async function order(id){if(!token())return null;try{const r=await fetch(API,{method:'POST',cache:'no-store',headers:headers(),body:'{}'}),d=await r.json().catch(()=>({}));if(!r.ok)return null;return (d.orders||[]).find(x=>String(x.id)===String(id))||null}catch(e){return null}}
function css(){if(document.getElementById('dbestCustomerVaahakVisualCss'))return;const s=document.createElement('style');s.id='dbestCustomerVaahakVisualCss';s.textContent=`
.dbestCustomerVaahakCard{display:flex!important;align-items:center;gap:11px;background:linear-gradient(145deg,#fff,#f7faff)!important;border:1px solid #dfe7f4!important;border-radius:18px!important;padding:11px!important;margin-top:10px!important;box-shadow:0 8px 22px rgba(21,55,105,.06)}.dbestCustomerVaahakAvatar{width:58px;height:58px;border-radius:19px;overflow:hidden;background:#eef4ff;display:grid;place-items:center;font-size:27px;flex:0 0 58px}.dbestCustomerVaahakAvatar img{width:100%;height:100%;object-fit:cover}.dbestCustomerVaahakInfo{min-width:0;flex:1}.dbestCustomerVaahakInfo b{display:block;font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dbestCustomerVaahakInfo small{display:block;color:#687386;font-size:11px;margin-top:3px}.dbestCustomerCall{display:grid;place-items:center;width:42px;height:42px;border-radius:14px;background:#1765ff;color:#fff;text-decoration:none;font-size:20px;flex:0 0 42px}.shopPage .tabs{overflow-x:auto;white-space:nowrap;flex-wrap:nowrap!important}.shopPage .tabs button{font-size:12px!important;padding:8px 10px!important}.shopPage .sectionHero small{font-size:11px!important;line-height:1.35!important}
`;document.head.appendChild(s)}
function findVaahakBox(){return [...document.querySelectorAll('.sectionContent.shopPage > div')].find(x=>/^🛵\s*Vaahak/i.test((x.textContent||'').trim())||((x.textContent||'').includes('Vaahak')&&x.querySelector('a[href^="tel:"]')))||null}
async function decorate(id){css();ensureMarketplacePaymentFlow();const o=await order(id),v=o?.vaahak;if(!v?.name)return;const box=findVaahakBox();if(!box)return;const mob=String(v.mobile||'').replace(/\D/g,'');box.className='dbestCustomerVaahakCard';box.innerHTML=`<div class="dbestCustomerVaahakAvatar">${v.profile_photo_url?`<img src="${esc(v.profile_photo_url)}" alt="Vaahak photo">`:'🛵'}</div><div class="dbestCustomerVaahakInfo"><b>${esc(v.name)}</b><small>${esc(v.vehicle||'Vaahak')}${v.vehicle_no?' • '+esc(v.vehicle_no):''}${v.rating?' • ⭐ '+esc(v.rating):''}</small></div>${mob.length>=10?`<a class="dbestCustomerCall" href="tel:${esc(mob)}" aria-label="Call Vaahak">☎</a>`:''}`}
function wrap(){ensureMarketplacePaymentFlow();const obj=window.DBEST_CUSTOMER_ORDERS;if(!obj||wrapped||typeof obj.detail!=='function')return;wrapped=true;const old=obj.detail;obj.detail=function(id){const r=old.apply(this,arguments);[60,250,700].forEach(ms=>setTimeout(()=>decorate(id),ms));return r};css()}
ensureMarketplacePaymentFlow();window.DBEST_DOM_WORK.watch('.sectionContent,.shopPage',wrap);setTimeout(wrap,300);window.DBEST_CUSTOMER_VAAHAK_VISUAL={version:VERSION};
})();