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
function txText(tx){var m=tx&&tx.meta||{},o=m.order||{};return [tx&&tx.status,tx&&tx.source,tx&&tx.section,tx&&tx.sub,tx&&tx.details,m.paymentStatus,m.payment_status,m.paymentStage,m.payment_stage,m.paymentMethod,m.payment_method,m.flow,o.paymentStatus,o.paymentMethod].join(' ').toLowerCase()}
function isExternal(tx){var t=txText(tx);return !!(tx&&tx.meta&&tx.meta.external)||t.indexOf('external partner')>=0||t.indexOf('external success')>=0}
function isPayAtDelivery(tx){var t=txText(tx);return /pay_at_delivery_online|pay online at delivery|payment due at delivery|due at delivery/.test(t)}
function paymentConfirmed(tx){var t=txText(tx),s=String(tx&&tx.status||'').toLowerCase();if(/failed|cancelled|canceled|rejected|declined|refunded|reversed|pending|initiated|submitted|awaiting|processing|retry|payment due|unpaid/.test(t))return false;if(/payment verified|payment successful|payment success|paid|settled|captured/.test(t))return true;if(isExternal(tx))return /verified|approved|successful|success|completed|complete/.test(s);return /verified|successful|success|settled|completed|complete|activated/.test(s)}
function eligible(tx){return !!tx&&(!isPayAtDelivery(tx)||paymentConfirmed(tx))&&paymentConfirmed(tx)}
function bodyText(){return String(document.body&&document.body.innerText||'').replace(/\s+/g,' ').trim()}
function pageEligible(){var t=bodyText();return /Transaction Details/i.test(t)&&/(Payment\s*(Verified|Successful)|\bVerified\b|\bPaid\b|\bSettled\b|\bCaptured\b|\bSuccessful\b|\bCompleted\b)/i.test(t)&&!/(Payment Due|Due at Delivery|Pending|Awaiting|Processing|Failed|Cancelled|Canceled|Rejected|Refunded|Unpaid)/i.test(t)}
function valueAfter(label){var els=[].slice.call(document.querySelectorAll('div,span,p,b,strong,small'));for(var i=0;i<els.length;i++){var el=els[i],v=String(el.textContent||'').trim();if(v.toLowerCase()===label.toLowerCase()){var p=el.parentElement;if(p){var all=String(p.innerText||'').replace(v,'').trim();if(all)return all}}}return ''}
function txId(){var m=bodyText().match(/(MKT_[A-Za-z0-9_]+|TX\d{6,})/);return m?m[1]:''}
function marketplaceOrderId(){var m=bodyText().match(/\b(MK[A-Za-z0-9]{8,})\b/);return m?m[1]:''}
function esc(s){return String(s==null?'—':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function money(v){var n=Number(v);return Number.isFinite(n)?'₹'+n.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}):'—'}
function dateFmt(v){if(!v)return'—';var d=new Date(v);return isNaN(d.getTime())?String(v):d.toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})}
function token(){try{return window.DBEST_MEMBER_LIVE?.getToken?.()||localStorage.getItem('dbest_member_live_token')||''}catch(_){return''}}
function storedVerified(){try{var raw=window.DBEST_LAST_VERIFIED_MARKETPLACE_PAYMENT||JSON.parse(sessionStorage.getItem('dbest_last_verified_marketplace_payment')||localStorage.getItem('dbest_last_verified_marketplace_payment')||'null');return raw&&typeof raw==='object'?raw:null}catch(_){return null}}
function fallbackData(){var v=storedVerified();if(v&&v.transactionId){return {transaction:{id:v.transactionId,date:v.verifiedAt||new Date().toISOString(),customerName:valueAfter('User')||'',memberId:'',paymentStatus:v.paymentStatus||'Verified',section:'Marketplace - Master Order',subsection:'Pay Online at Delivery',paymentMethod:v.paymentMethod||'Razorpay',paymentReference:v.paymentReference||'',amount:Number(v.amount||0)},order:{id:v.masterOrderId||v.marketplaceOrderId||'',productSubtotal:Number(v.productSubtotal||0),deliveryFee:Number(v.deliveryFee||0),taxAmount:Number(v.taxAmount||0),totalAmount:Number(v.amount||0),paymentStatus:'Paid',paymentMethod:'Razorpay'},vendors:[]}}var t=bodyText(),amount=(t.match(/(?:Amount|Total)\s*₹\s*([0-9,]+(?:\.\d{1,2})?)/i)||[])[1]||'';return {transaction:{id:txId(),date:valueAfter('Date / Time'),customerName:valueAfter('User'),memberId:'',paymentStatus:valueAfter('Status')||'Verified',section:valueAfter('Section'),subsection:valueAfter('Service / Subsection'),paymentMethod:'Online Payment',paymentReference:'',amount:amount?Number(amount.replace(/,/g,'')):null},order:marketplaceOrderId()?{id:marketplaceOrderId(),totalAmount:amount?Number(amount.replace(/,/g,'')):null}:null,vendors:[]}}
function openVerified(id,orderId){
 if(!window.DBEST_INVOICE_DOC){alert('Invoice viewer is loading. Please retry.');return}
 return window.DBEST_INVOICE_DOC.open('transaction',{transactionId:id||'',orderId:orderId||''},token());
}
async function openInvoice(){var d=fallbackData(),v=storedVerified(),id=d.transaction.id||v?.transactionId||'',oid=marketplaceOrderId()||v?.marketplaceOrderId||'';return openVerified(id,oid)}
function openInvoiceForOrder(orderId){return openVerified('',String(orderId||''))}
function inject(){if(!pageEligible()||document.getElementById('dbestInvoiceReceiptBtn'))return;var host=document.querySelector('.sectionContent')||document.body,b=document.createElement('button');b.id='dbestInvoiceReceiptBtn';b.className='btn';b.type='button';b.textContent='🧾 View Invoice / Receipt';b.style.cssText='display:block;width:calc(100% - 32px);max-width:680px;margin:16px auto;padding:13px';b.onclick=openInvoice;host.appendChild(b)}
window.DBEST_TX_INVOICE=Object.assign(window.DBEST_TX_INVOICE||{},{version:'1.4.0',eligible:eligible,paymentConfirmed:paymentConfirmed,isExternal:isExternal,isPayAtDelivery:isPayAtDelivery,inject:inject,openInvoice:openInvoice,openInvoiceForOrder:openInvoiceForOrder});
window.DBEST_DOM_WORK.watch('.sectionContent,.txDetailCell,.transactionDetails',inject);setTimeout(inject,400);setTimeout(inject,1400);
})();
