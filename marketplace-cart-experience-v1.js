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
const style=document.createElement('style');style.textContent=`
.marketHubPage .marketPromoCarousel{height:146px;margin:0 0 12px;position:relative;border-radius:22px;overflow:hidden;box-shadow:0 12px 28px rgba(19,45,95,.16)}
.marketHubPage .marketPromoTrack{height:100%;display:flex;overflow:auto;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain}
.marketHubPage .marketPromoTrack::-webkit-scrollbar{display:none}
.marketHubPage .marketPromoSlide{flex:0 0 100%;height:100%;padding:16px 18px 22px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:4px;scroll-snap-align:start;color:#fff;background:linear-gradient(115deg,#123b88,#2065e7 64%,#7160e9);position:relative;overflow:hidden}
.marketHubPage .marketPromoSlide:after{content:"";position:absolute;width:165px;height:165px;border-radius:50%;right:-35px;top:-50px;background:rgba(255,255,255,.12);box-shadow:0 0 0 28px rgba(255,255,255,.06)}
.marketHubPage .marketPromoSlideFresh{background:linear-gradient(115deg,#087861,#19a582 64%,#6ac98c)}
.marketHubPage .marketPromoSlideFood{background:linear-gradient(115deg,#963b26,#e07a32 64%,#edae48)}
.marketHubPage .marketPromoSlide small,.marketHubPage .marketPromoSlide b,.marketHubPage .marketPromoSlide span,.marketHubPage .marketPromoSlide button{position:relative;z-index:1}
.marketHubPage .marketPromoSlide small{font-size:9px;letter-spacing:1px;font-weight:900;opacity:.86}
.marketHubPage .marketPromoSlide b{font-size:20px;line-height:1.15}
.marketHubPage .marketPromoSlide span{font-size:11px;line-height:1.3;max-width:84%;opacity:.92}
.marketHubPage .marketPromoSlide button{margin-top:4px;border:1px solid rgba(255,255,255,.48);border-radius:999px;background:rgba(255,255,255,.16);color:white;padding:6px 11px;font-size:10px;font-weight:850}
.marketHubPage .marketPromoDots{position:absolute;right:12px;bottom:9px;display:flex;gap:5px;z-index:2}
.marketHubPage .marketPromoDots button{width:7px;height:7px;padding:0;border:0;border-radius:9px;background:#ffffff80}
.marketHubPage .marketPromoDots button.on{width:19px;background:#fff}
.marketHubPage .marketHubTabs{display:flex;gap:8px;margin:0 0 10px;padding:4px;border-radius:14px;background:#eaf0fb}
.marketHubPage .marketHubTabs button{flex:1;min-height:39px;border:0;border-radius:11px;background:transparent;color:#49607d;font-size:12px;font-weight:850}
.marketHubPage .marketHubTabs button.on{background:#fff;color:#174da7;box-shadow:0 3px 10px #17315b17}
.marketHubPage #marketHubSearchPanel[hidden],.marketHubPage #marketHubStorePanel[hidden]{display:none!important}
.marketHubPage .marketHubSearchPanel{padding:12px;margin:0 0 12px;border:1px solid #dce5f2;border-radius:17px;background:#fff}
.marketHubPage .marketHubSearchPanel form{display:flex;gap:8px}
.marketHubPage .marketHubSearchPanel input{flex:1;min-width:0;height:46px;border:1px solid #d8e1ef;border-radius:13px;padding:0 12px;color:#19324f;font-size:14px}
.marketHubPage .marketHubSearchPanel form button{border:0;border-radius:13px;background:#1762e9;color:#fff;padding:0 16px;font-weight:850}
.marketHubPage .marketHubSearchPanel>small{display:block;margin:7px 2px 0;color:#6b7890;font-size:10px}
.marketHubPage .marketHubGrid{margin-top:0!important}
@media(max-width:420px){.marketHubPage .marketPromoCarousel{height:132px}.marketHubPage .marketPromoSlide{padding:12px 14px 20px}.marketHubPage .marketPromoSlide b{font-size:18px}.marketHubPage .marketPromoSlide span{max-width:90%;font-size:10px}}

.marketHubGrid{gap:12px!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;align-items:stretch!important}
.marketHubCard{height:148px!important;min-height:148px!important;max-height:148px!important;position:relative!important;padding:14px!important;justify-content:flex-end!important;overflow:hidden!important;background:linear-gradient(135deg,#ffffff,#edf4ff)!important;color:#19385e!important;border:1px solid #dce6f5!important;box-shadow:0 5px 16px #153c7020!important}
.marketHubCard:nth-child(2){background:linear-gradient(135deg,#fff,#fff0e8)!important}
.marketHubCard:nth-child(3){background:linear-gradient(135deg,#fff,#f3efff)!important}
.marketHubCard:nth-child(4){background:linear-gradient(135deg,#fff,#e9f9f3)!important}
.marketHubCard:nth-child(5){background:linear-gradient(135deg,#fff,#eaf2ff)!important}
.marketHubCard span{position:absolute!important;right:12px!important;top:10px!important;font-size:35px!important;opacity:.9!important}
.marketHubCard b{font-size:17px!important;margin:0!important;max-width:75%!important}
.marketHubCard small{font-size:11px!important;line-height:1.25!important;color:#64748b!important;opacity:1!important;max-width:100%!important;-webkit-line-clamp:2!important}

.marketHubCard{min-height:166px!important;padding:18px 15px!important;border-radius:22px!important;text-align:left!important;display:flex!important;flex-direction:column!important;align-items:flex-start!important;justify-content:flex-start!important;gap:7px!important;box-shadow:0 9px 24px rgba(18,42,85,.12)!important;transition:transform .16s ease,box-shadow .16s ease!important}
.marketHubCard:active{transform:scale(.98)!important}
.marketHubCard span{font-size:32px!important;line-height:1.1!important;margin-bottom:3px!important}
.marketHubCard b{font-size:19px!important;line-height:1.2!important;letter-spacing:-.3px!important}
.marketHubCard small{font-size:12px!important;line-height:1.4!important;opacity:.92!important;display:-webkit-box!important;-webkit-line-clamp:2!important;-webkit-box-orient:vertical!important;overflow:hidden!important}
@media(min-width:650px){.marketHubGrid{grid-template-columns:repeat(3,minmax(0,1fr))!important}}
.dbestCartDock{position:fixed!important;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom))!important;z-index:2147483000!important;background:#132c64;color:white;border-radius:16px;box-shadow:0 10px 35px #101d3860;padding:12px 15px;display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:850px;margin:auto}
.dbestCartDock button{background:#fff;color:#153a83;border:0;border-radius:12px;padding:11px 16px;font-weight:800}
.dbestCartDock small{display:block;opacity:.85}.shopPage:has(.productGrid){padding-bottom:100px!important}
.dbestCheckoutItems{border:1px solid #dfe7f4;border-radius:14px;padding:12px;margin:12px 0;background:#f8faff}
.dbestCheckoutRow{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid #dfe7f4}
.dbestCheckoutRow:last-child{border:0}.dbestCheckoutRow b{font-size:13px}.dbestCheckoutRow small{display:block;color:#637188}
.dbestCheckoutRow .qtyControl{flex-shrink:0}.dbestCartBusy{opacity:.72;pointer-events:none}.dbestSpin{display:inline-block;width:14px;height:14px;border:2px solid #7c9fd3;border-top-color:#174b9e;border-radius:50%;animation:dbestSpin .55s linear infinite;vertical-align:middle;margin-right:6px}@keyframes dbestSpin{to{transform:rotate(360deg)}}

.shopPage .marketCategoryCarousel{height:190px;margin:0 0 16px;position:relative;border-radius:24px;overflow:hidden;box-shadow:0 16px 34px rgba(19,45,95,.19)}
.shopPage .marketCategoryCarousel .marketPromoTrack{height:100%;display:flex;overflow:auto;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain}
.shopPage .marketCategoryCarousel .marketPromoTrack::-webkit-scrollbar{display:none}
.shopPage .marketCategoryCarousel .marketPromoSlide{flex:0 0 100%;height:100%;padding:24px 22px 29px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:7px;scroll-snap-align:start;color:#fff;position:relative;overflow:hidden;background:linear-gradient(115deg,#123b88,#2065e7 64%,#7160e9)}
.shopPage .marketCategoryCarousel .marketPromoSlide:after{content:"";position:absolute;width:205px;height:205px;border-radius:50%;right:-38px;top:-65px;background:rgba(255,255,255,.12);box-shadow:0 0 0 34px rgba(255,255,255,.06)}
.shopPage .marketCategoryCarousel .marketPromoSlideFresh{background:linear-gradient(115deg,#087861,#19a582 64%,#6ac98c)}
.shopPage .marketCategoryCarousel .marketPromoSlideFood{background:linear-gradient(115deg,#963b26,#e07a32 64%,#edae48)}
.shopPage .marketCategoryCarousel .marketPromoSlide small,.shopPage .marketCategoryCarousel .marketPromoSlide b,.shopPage .marketCategoryCarousel .marketPromoSlide span,.shopPage .marketCategoryCarousel .marketPromoSlide button{position:relative;z-index:1}
.shopPage .marketCategoryCarousel .marketPromoSlide small{font-size:10px;letter-spacing:1.1px;font-weight:900;opacity:.88}
.shopPage .marketCategoryCarousel .marketPromoSlide b{font-size:24px;line-height:1.16}
.shopPage .marketCategoryCarousel .marketPromoSlide span{font-size:13px;line-height:1.35;max-width:84%;opacity:.94}
.shopPage .marketCategoryCarousel .marketPromoSlide button{margin-top:3px;border:1px solid rgba(255,255,255,.5);border-radius:999px;background:rgba(255,255,255,.17);color:#fff;padding:8px 13px;font-size:11px;font-weight:850}
.shopPage .marketCategoryCarousel .marketPromoDots{position:absolute;right:14px;bottom:12px;display:flex;gap:6px;z-index:2}
.shopPage .marketCategoryCarousel .marketPromoDots button{width:8px;height:8px;padding:0;border:0;border-radius:9px;background:#ffffff80}
.shopPage .marketCategoryCarousel .marketPromoDots button.on{width:21px;background:#fff}
@media(max-width:600px){.shopPage .marketCategoryCarousel{height:184px}}
@media(max-width:420px){.shopPage .marketCategoryCarousel{height:176px}.shopPage .marketCategoryCarousel .marketPromoSlide{padding:18px 17px 27px}.shopPage .marketCategoryCarousel .marketPromoSlide b{font-size:21px}.shopPage .marketCategoryCarousel .marketPromoSlide span{font-size:12px;max-width:91%}}

.shopPage:not(.marketHubPage) .liveLocationBar,.shopPage:not(.marketHubPage) #commerceGpsDiag{display:none!important}
.shopPage:not(.marketHubPage) .marketTypeTabs{display:none!important}
.shopPage:not(.marketHubPage) .shopToolbar{grid-template-columns:minmax(0,1fr) auto!important;gap:8px!important;padding:10px!important;margin-bottom:8px!important;border-radius:18px!important}
.shopPage:not(.marketHubPage) .shopSearch{min-width:0;padding:12px 11px!important;font-size:14px!important}
.shopPage:not(.marketHubPage) .cartPill{min-width:110px;white-space:nowrap;padding:12px 11px!important;font-size:13px!important}
`;document.head.appendChild(style);
function getType(){try{return marketState.type||'restaurant'}catch(_){return 'restaurant'}}
function cart(type){try{return marketCart(type)||[]}catch(_){return []}}
function product(id){try{return marketProduct(id)}catch(_){return null}}
function total(type){try{return marketTotals(type)}catch(_){return {total:0,subtotal:0,delivery:0,tax:0}}}
function money(v){return '₹'+Number(v||0).toLocaleString('en-IN',{maximumFractionDigits:2})}
function escText(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function dock(){
 const old=document.getElementById('dbestCartDock');
 const onCatalogue=!!document.querySelector('.shopPage .productGrid .productCard') && !document.querySelector('.shopPage .cartList, .shopPage .orderSummary');
 const onCheckout=!!document.querySelector('.checkoutCard');
 if(!onCatalogue||onCheckout){if(old)old.remove();return}
 const type=getType(),rows=cart(type),count=rows.reduce((a,r)=>a+Number(r.qty||0),0);
 if(!count){if(old)old.remove();return}
 let el=old;
 if(!el){el=document.createElement('div');el.id='dbestCartDock';el.className='dbestCartDock';el.setAttribute('role','region');el.setAttribute('aria-label','Shopping cart');document.body.appendChild(el)}
 const html='<div><strong>'+count+' item'+(count===1?'':'s')+' • '+money(total(type).total)+'</strong><small>'+escText(rows.slice(-2).map(r=>{let p=product(r.id);return (p?.name||'Item')+' × '+r.qty}).join(' · '))+'</small></div><button type="button" id="dbestViewCart">View Cart →</button>';
 // Do not rewrite unchanged HTML: that caused a self-triggering MutationObserver loop.
 if(el.dataset.snapshot!==html){el.dataset.snapshot=html;el.innerHTML=html;el.querySelector('button').onclick=()=>window.marketCartScreen(type)}
}
function checkout(){
 const form=document.querySelector('.checkoutCard');if(!form||form.id==='dbestOfferCheckout')return;
 let type=getType(),rows=cart(type),holder=form.querySelector('#dbestCheckoutItems');
 if(!holder){holder=document.createElement('div');holder.id='dbestCheckoutItems';holder.className='dbestCheckoutItems';form.insertBefore(holder,form.firstChild)}
 holder.innerHTML='<b>Review items • '+rows.length+' products</b>'+rows.map(r=>{const p=product(r.id);if(!p)return '';return '<div class="dbestCheckoutRow"><div><b>'+escText(p.name)+'</b><small>'+money(p.price)+' each</small></div><div class="qtyControl"><button type="button" data-id="'+escText(r.id)+'" data-delta="-1">−</button><b>'+Number(r.qty)+'</b><button type="button" data-id="'+escText(r.id)+'" data-delta="1" '+(Number(r.qty)>=Number(p.stock||0)?'disabled':'')+'>+</button></div></div>'}).join('');
 holder.querySelectorAll('button[data-id]').forEach(b=>b.onclick=()=>{
   const id=b.dataset.id,delta=Number(b.dataset.delta),p=product(id),row=cart(type).find(x=>String(x.id)===id);
   if(!row||!p)return;
   row.qty=Math.max(0,Math.min(Number(p.stock||0),Number(row.qty||0)+delta));
   commerceCarts[type]=cart(type).filter(x=>x.qty>0);
   save();
   if(!commerceCarts[type].length){marketCartScreen(type);return}
   refreshCheckout();
 });
 refreshTotals(type,form);
}
function refreshTotals(type,form){
 const t=total(type),summary=form.querySelector('.orderSummary'),submit=form.querySelector('button:not([type="button"]).btn');
 if(summary)summary.innerHTML='<div class="orderLine"><span>Subtotal</span><b>'+money(t.subtotal)+'</b></div><div class="orderLine"><span>Delivery (estimate)</span><b>'+money(t.delivery)+'</b></div><div class="orderLine"><span>Tax</span><b>'+money(t.tax)+'</b></div><div class="orderLine total"><span>Total</span><b>'+money(t.total)+'</b></div>';
 if(submit)submit.textContent='Place Order • '+money(t.total);
}
function refreshCheckout(){checkout()}
let queued=false;
function hideCustomerVendorPortal(){document.querySelectorAll(".shopPage").forEach(scope=>{if(!scope.querySelector(".marketHubGrid"))return;scope.querySelectorAll("a,button,[role=link],[role=button]").forEach(el=>{if(/vendor\s*portal/i.test(el.textContent||""))el.remove()})})}
function update(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;hideCustomerVendorPortal();dock();if(document.querySelector('.checkoutCard')&&!document.getElementById('dbestCheckoutItems'))checkout()})}
function start(){
 // Cart mutations are handled exclusively by the native marketAdd/marketQty
 // functions in index-26.html. Do not intercept product clicks here.
 const originalCheckout=window.marketCheckout;
 if(typeof originalCheckout==='function')window.marketCheckout=function(){const r=originalCheckout.apply(this,arguments);checkout();return r};
 // Product-card additions use marketCardAction rather than marketAdd/marketQty.
 // Listen to those actions as well, so the sticky dock updates immediately.
 document.addEventListener('click',function(e){
   const button=e.target?.closest?.('.productCard button[data-market-action]');
   if(button)requestAnimationFrame(update);
 },true);
 document.addEventListener('dbest:cart-updated',update);
 const originalQty=window.marketQty;
 if(typeof originalQty==='function')window.marketQty=function(){const r=originalQty.apply(this,arguments);update();return r};
 window.DBEST_DOM_WORK.watch('.shopPage,.productCard,.checkoutCard,.marketHubGrid',update);
 update();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();