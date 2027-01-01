(function(){
'use strict';
const cfg=window.DBEST_RUNTIME_CONFIG||{},base=String(cfg.supabaseUrl||'').replace(/\/$/,''),key=String(cfg.supabasePublishableKey||'');
let busy=false, sdk=null;
const digits=v=>String(v||'').replace(/\D/g,'');
const uuid=()=>crypto.randomUUID();
function status(form,msg,error=false){
 let box=form.querySelector('#dbestOfferCheckoutState');
 if(!box){box=document.createElement('div');box.id='dbestOfferCheckoutState';box.setAttribute('role','status');box.style.cssText='padding:12px;border-radius:12px;margin:10px 0;font:600 14px system-ui';form.append(box)}
 box.style.background=error?'#fff1f1':'#eef5ff';box.style.color=error?'#9b2424':'#174477';box.textContent=msg;
 if(error&&/straight-line distance|outside the delivery limit/.test(msg)){
  const b=document.createElement('button');b.type='button';b.className='mini';b.style.cssText='display:block;margin-top:10px';b.textContent='Browse sellers for this address';
  b.onclick=()=>{const row=typeof dbestOfferCartRead==='function'?dbestOfferCartRead()[0]:null;if(row&&typeof openMarketplace==='function')openMarketplace(row.marketType)};box.appendChild(b);
 }
}
async function request(url,body,headers={}){
 const r=await fetch(url,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
 const d=await r.json().catch(()=>({}));if(!r.ok){const err=new Error(d.error||d.detail||('HTTP '+r.status));err.status=r.status;err.details=d;throw err}return d;
}
async function digest(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('')}
function readPending(){try{return JSON.parse(sessionStorage.getItem('dbest_offer_checkout_v2')||'null')}catch(_){return null}}
function savePending(p){try{sessionStorage.setItem('dbest_offer_checkout_v2',JSON.stringify(p))}catch(_){}}
function clearPending(){try{sessionStorage.removeItem('dbest_offer_checkout_v2')}catch(_){}}
function loadSdk(){
 if(window.Razorpay)return Promise.resolve();if(sdk)return sdk;
 sdk=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://checkout.razorpay.com/v1/checkout.js';s.onload=ok;s.onerror=()=>{sdk=null;no(Error('Payment window could not load. Please retry.'))};document.head.append(s)});return sdk;
}
function friendly(e){
 const m=String(e?.message||e);
 if(/medicine_vendor_compliance_pending/.test(m))return (e.details?.blockedVendors?.map(v=>v.name).filter(Boolean).join(', ')||'A medicine seller')+' has not completed licence verification. Remove those items or choose a verified pharmacy.';
 if(m==='unexpected_error'||m==='checkout_failed')return 'Checkout could not be completed. Your cart is saved. Please retry or check My Orders before placing another order.';
 if(/delivery_address_confirmation_required|address_match_changed/.test(m))return 'Confirm the map match for the exact address entered, then refresh the total.';
 if(/offer_unavailable|catalog_item_unavailable/.test(m))return 'A selected seller offer is no longer available. Refresh the catalogue and select the seller again.';
 if(/insufficient_stock/.test(m))return 'A selected item has insufficient stock. Please reduce the quantity.';
 if(/outside_service_radius/.test(m)){
  const d=e.details||{},row=(typeof dbestOfferCartRead==='function'?dbestOfferCartRead():[]).find(x=>String(x.vendorId)===String(d.vendorId));
  const store=row?.vendorName||'The selected store',distance=Number(d.distanceKm),limit=Number(d.serviceRadiusKm);
  return Number.isFinite(distance)&&Number.isFinite(limit)&&limit>0?store+' is '+distance.toFixed(3)+' km from the selected delivery point. The limit is '+limit+' km (straight-line distance). Change the delivery point or select another seller.':store+' is outside the delivery limit. Select another seller.';
 }
 if(/one_or_more_vendors_not_live|vendor_not_live|vendors_not_live/.test(m))return 'A selected seller is currently unavailable. Please choose another seller.';
 if(/vendor_category_mismatch/.test(m))return 'A selected seller cannot fulfil this category. Please select the seller again.';
 if(/price_changed/.test(m))return 'Prices changed. Refresh the order total and review it before ordering.';
 if(/member_session|member_login/.test(m))return 'Your member session has expired. Please sign in again.';
 if(/invoice_customer/.test(m))return 'Please complete your member profile name, mobile and email.';
 if(/vendor_not_live|vendors_not_live|vendor_category/.test(m))return 'A selected seller is unavailable. Please choose another seller.';
 if(/vendor_location_missing|customer_location_required/.test(m))return 'Delivery location is missing. Refresh GPS or choose another seller.';
 if(/expired_start_new_checkout|reservation_expired/.test(m))return 'The reservation expired. Tap checkout again to start a fresh reservation.';
 return m;
}
function checkoutRows(form){
 const type=String(form?.dataset.marketType||'');
 return (typeof dbestOfferCartRead==='function'?dbestOfferCartRead():[]).filter(x=>!type||type==='all'||x.marketType===type);
}
function clearPurchased(purchased){
 const counts=new Map(purchased.map(x=>[String(x.key),Number(x.qty)||0]));
 const remaining=dbestOfferCartRead().map(x=>({...x,qty:Math.max(0,Number(x.qty||0)-(counts.get(String(x.key))||0))})).filter(x=>x.qty>0);
 dbestOfferCartWrite(remaining);
}
function groupsFor(rows){const groups=new Map();for(const item of rows){const k=String(item.vendorId)+'|'+String(item.marketType);if(!groups.has(k))groups.set(k,{vendorId:item.vendorId,marketType:item.marketType,items:[]});groups.get(k).items.push({sku:item.sku,id:item.sku,qty:Number(item.qty)})}return [...groups.values()]}
function headers(token){const h={apikey:key,'x-dbest-member-token':token};if(key.startsWith('eyJ'))h.Authorization='Bearer '+key;return h}
const money=n=>'₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2});
function updateButton(form){const b=form.querySelector('button[type="submit"]'),method=form.querySelector('[name="paymentMethod"]:checked')?.value||'now',n=Number(form.dataset.quoteTotal);if(b)b.textContent=(method==='delivery'?'Place order · Pay at delivery':'Pay now')+(n>0?' • '+money(n):'')}
function addressMatches(form,loc){const field=form.querySelector('textarea[name="address"]');return !form.dataset.pinEditing&&!!loc.proof&&Number(loc.proofExpiresAt)>Date.now()&&!!field&&field.value.trim()===loc.addressText}
function locationReady(loc){return loc&&loc.lat!=null&&loc.lng!=null&&Number.isFinite(Number(loc.lat))&&Number.isFinite(Number(loc.lng))&&Math.abs(Number(loc.lat))<=90&&Math.abs(Number(loc.lng))<=180&&(loc.source==='delivery_address'||(loc.timestamp&&Date.now()-loc.timestamp<=300000))}
async function refreshQuote(form){
 if(!form||!form.isConnected)return null;
 const box=form.querySelector('#dbestOfferQuote'),token=window.DBEST_MEMBER_LIVE?.getToken?.()||'',rows=checkoutRows(form);
 let loc={};try{loc=commerceLocation||{}}catch(_){}
 if(!box||!rows.length)return null;
 if(form.dataset.pinEditing){delete form.dataset.quoteTotal;box.textContent='Confirm your delivery pin to calculate charges.';return null}
 if(!token){form.dataset.quoteStatus='error';form.dataset.quoteError='Please sign in to your DBest account.';status(form,form.dataset.quoteError,true);return null}
 if(!locationReady(loc)||!addressMatches(form,loc)){delete form.dataset.quoteTotal;form.dataset.quoteStatus='error';form.dataset.quoteError='Enter the actual delivery address and confirm its map match before calculating distance.';status(form,form.dataset.quoteError,true);return null}
 delete form.dataset.quoteError;
 const groups=groupsFor(rows),seq=String((Number(form.dataset.quoteSeq)||0)+1);form.dataset.quoteSeq=seq;
 try{const d=await request(base+'/functions/v1/marketplace-master-order-live',{action:'quote',groups,deliveryAddress:loc.addressText,deliveryAddressProof:loc.proof,dropLat:Number(loc.lat),dropLng:Number(loc.lng),taxPercent:Number((typeof commerceConfig!=='undefined'&&commerceConfig.taxPercent)||0)},headers(token));
 if(!form.isConnected||form.dataset.quoteSeq!==seq)return null;
 const p=d.pricing||{},total=Number(p.total);if(!Number.isFinite(total)||total<=0)throw Error('Order total could not be confirmed.');
 form.dataset.quoteTotal=String(total);
 const distances=Array.isArray(d.deliveryDistances)?d.deliveryDistances.filter(x=>Number.isFinite(x.distanceKm)&&x.distanceKm>=0):[];
 const areaNotice=loc.precision==='area'?'<div class="notice">Area-based estimate. Delivery distance and charges use the selected locality. The seller must confirm serviceability.</div>':'';
 const distanceLine=distances.length?'<div class="orderLine"><span>Estimated distance'+(distances.length>1?' per seller':'')+'</span><b>'+distances.map(x=>Number(x.distanceKm).toLocaleString('en-IN')+' km').join(' · ')+'</b></div>':'';
 box.innerHTML=areaNotice+distanceLine+'<div class="orderLine"><span>Items subtotal</span><b>'+money(p.productSubtotal)+'</b></div><div class="orderLine"><span>Delivery</span><b>'+money(p.deliveryFee)+'</b></div><div class="orderLine"><span>Tax</span><b>'+money(p.taxAmount)+'</b></div><div class="orderLine total"><span>Order total</span><b>'+money(total)+'</b></div>';
 if(form.dataset.quoteStatus==='error'){form.querySelector('#dbestOfferCheckoutState')?.remove();delete form.dataset.quoteStatus}
 updateButton(form);return total;
 }catch(e){if(form.isConnected&&form.dataset.quoteSeq===seq){delete form.dataset.quoteTotal;form.dataset.quoteError=friendly(e);form.dataset.quoteStatus='error';status(form,form.dataset.quoteError,true)}return null}
}
document.addEventListener('change',e=>{const form=e.target?.closest?.('#dbestOfferCheckout');if(form&&e.target.name==='paymentMethod')updateButton(form)});
async function submit(event){
 event.preventDefault();event.stopImmediatePropagation();
 const form=event.target;if(!(form instanceof HTMLFormElement)||busy)return false;
 const btn=form.querySelector('button[type="submit"]'),rows=checkoutRows(form);
 const token=window.DBEST_MEMBER_LIVE?.getToken?.()||'';
 if(!rows.length){status(form,'Your cart is empty.',true);return false}
 if(!token){status(form,'Please sign in to your DBest member account.',true);return false}
 const f=new FormData(form),method=String(f.get('paymentMethod')||'now'),name=String(f.get('name')||'').trim(),mobile=digits(f.get('mobile')),email=String(f.get('email')||'').trim(),rawAddress=String(f.get('address')||'').trim();
 let loc={},member={};try{loc=commerceLocation||{};member=me()||{}}catch(_){}
 const address=rawAddress;
 if(name.length<2||mobile.length<10||address.length<4||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){status(form,'Complete your name, mobile, email and delivery address.',true);return false}
 if(!locationReady(loc)||!addressMatches(form,loc)){
  busy=true;if(btn)btn.disabled=true;
  try{await window.DBEST_DELIVERY_ADDRESS?.autoConfirm?.(form);loc=commerceLocation||{}}catch(_){}
  finally{busy=false;if(btn)btn.disabled=false}
  if(!locationReady(loc)||!addressMatches(form,loc)){status(form,'Choose a village or town estimate above, or enter a more specific address.',true);return false}
 }
 busy=true;if(btn)btn.disabled=true;let pending;
 try{
  const groups=new Map();
  for(const item of rows){const k=String(item.vendorId)+'|'+String(item.marketType);if(!groups.has(k))groups.set(k,{vendorId:item.vendorId,marketType:item.marketType,items:[]});groups.get(k).items.push({sku:item.sku,id:item.sku,qty:Number(item.qty)})}
  const grouped=[...groups.values()],signature=await digest(JSON.stringify({groups:grouped,method,name,mobile,email,address,lat:Number(loc.lat).toFixed(5),lng:Number(loc.lng).toFixed(5)}));
  const shown=Number(form.dataset.quoteTotal),quoted=await refreshQuote(form);
  if(!quoted){if(!form.dataset.quoteError)status(form,'Unable to confirm the order total. Please retry.',true);return false}
  if(!shown||Math.abs(shown-quoted)>0.005){status(form,'Please review the updated order total and tap again.',true);return false}
  pending=readPending();if(pending?.masterId&&pending.signature!==signature){status(form,'A previous checkout is still pending. Check My Orders before starting another. Reference '+pending.masterId,true);return false}if(pending?.verificationPending&&pending.signature===signature){status(form,'Payment verification is pending. Do not pay again. Reference '+(pending.masterId||pending.ref),true);return false}if(!pending||pending.signature!==signature){pending={signature,ref:uuid(),tracking:uuid()+uuid()};savePending(pending)}
  status(form,'Checking seller stock and calculating your final delivery total…');
  const h={apikey:key,'x-dbest-member-token':token};if(key.startsWith('eyJ'))h.Authorization='Bearer '+key;
  const order=await request(base+'/functions/v1/marketplace-master-order-live',{action:'create',parentTxId:pending.ref,trackingToken:pending.tracking,customerName:name,customerMobile:mobile,customerEmail:email,invoiceRecipient:{mode:'other',name,mobile,email},deliveryAddress:address,deliveryAddressProof:loc.proof,dropLat:Number(loc.lat),dropLng:Number(loc.lng),paymentMethod:method==='delivery'?'Pay after Delivery':'Online via Razorpay',expectedTotal:quoted,taxPercent:Number((typeof commerceConfig!=='undefined'&&commerceConfig.taxPercent)||0),groups:grouped},h);
  if(!order.masterOrderId||!(Number(order.pricing?.total)>0))throw Error('Order total could not be confirmed.');
  pending.masterId=order.masterOrderId;savePending(pending);
  if(method==='delivery'){
   if(order.paymentPending)throw Error('Order is pending online payment. Check My Orders before retrying.');
   clearPurchased(rows);clearPending();
   sectionScreen(sectionTopBar('✅ Order Confirmed',pending.masterId,'backHome()')+'<div class="sectionContent"><div class="notice"><b>Order sent to the selected seller(s).</b><br>Payment due at delivery • '+money(quoted)+'<br>Reference '+pending.masterId+'</div><button class="btn" id="dbestTrackNewOrder" style="width:100%;margin-top:12px">Track My Order</button></div>');
   document.getElementById('dbestTrackNewOrder')?.addEventListener('click',()=>window.DBEST_CUSTOMER_ORDERS?.open?.());return true;
  }
  if(String(order.master?.payment_status||'').toLowerCase()==='paid'){status(form,'Payment already verified. Check My Orders. Reference '+pending.masterId);return false}
  status(form,'Final total ₹'+Number(order.pricing.total).toLocaleString('en-IN')+' • Opening secure payment…');
  const payment=await request('/api/razorpay/create-order',{kind:'marketplace',dbestRef:pending.ref,masterOrderId:pending.masterId,section:'Marketplace',sub:'Vendor offer checkout'});
  if(!payment.orderId||Math.round(Number(order.pricing.total)*100)!==Number(payment.amount))throw Error('Payment amount mismatch. Please retry.');
  await loadSdk();
  await new Promise((resolve,reject)=>{
   const rz=new window.Razorpay({key:payment.keyId,amount:payment.amount,currency:payment.currency||'INR',order_id:payment.orderId,name:'DBest Marketplace',description:'Marketplace order '+pending.masterId,prefill:{name,contact:mobile,email:String(member.email||'')},
    handler:async response=>{try{
      status(form,'Verifying payment and activating your order…');
      const v=await request('/api/razorpay/verify-payment',{...response,dbestRef:pending.ref,kind:'marketplace'});
      if(!v.verified||!v.marketplaceOrderActivated){savePending({...pending,verificationPending:true});status(form,'Payment verification is pending. Do not pay again. Reference '+pending.masterId,true);resolve(false);return}
      clearPurchased(rows);clearPending();
      sectionScreen(sectionTopBar('✅ Order Placed',pending.masterId,'backHome()')+'<div class="sectionContent"><div class="notice"><b>Payment verified. Order sent to the selected seller(s).</b><br>Reference '+pending.masterId+'</div><button class="btn" id="dbestTrackNewOrder" style="width:100%;margin-top:12px">Track My Order</button></div>');
      document.getElementById('dbestTrackNewOrder')?.addEventListener('click',()=>window.DBEST_CUSTOMER_ORDERS?.open?.());resolve(true);
    }catch(err){savePending({...pending,verificationPending:true});status(form,'Payment verification needs review. Do not pay again. Reference '+pending.masterId,true);resolve(false)}},
    modal:{ondismiss:()=>{status(form,'Payment was not completed. Your cart is saved for retry.');resolve(false)}}});
   rz.on('payment.failed',()=>{status(form,'Payment failed. Your cart is saved.');resolve(false)});rz.open();
  });
 }catch(e){
  if(/expired_start_new_checkout|reservation_expired/.test(String(e.message)))clearPending();
  status(form,friendly(e),true);
 }finally{busy=false;if(btn)btn.disabled=false}
 return false;
}
window.dbestSubmitOfferCheckout=submit;
async function calculate(form){if(!form)return null;await window.DBEST_DELIVERY_ADDRESS?.autoConfirm?.(form);return refreshQuote(form)}
window.DBEST_OFFER_CHECKOUT_RECOVERY={submit,refreshQuote,calculate};
})();