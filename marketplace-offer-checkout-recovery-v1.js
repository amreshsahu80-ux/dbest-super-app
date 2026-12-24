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
}
async function request(url,body,headers={}){
 const r=await fetch(url,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
 const d=await r.json().catch(()=>({}));if(!r.ok){const err=new Error(d.error||d.detail||('HTTP '+r.status));err.status=r.status;throw err}return d;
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
 if(/offer_unavailable|catalog_item_unavailable/.test(m))return 'A selected seller offer is no longer available. Refresh the catalogue and select the seller again.';
 if(/insufficient_stock/.test(m))return 'A selected item has insufficient stock. Please reduce the quantity.';
 if(/outside_service_radius/.test(m))return 'A selected store is outside the delivery area. Choose a nearer seller.';
 if(/member_session|member_login/.test(m))return 'Your member session has expired. Please sign in again.';
 if(/invoice_customer/.test(m))return 'Please complete your member profile name, mobile and email.';
 if(/vendor_not_live|vendors_not_live|vendor_category/.test(m))return 'A selected seller is unavailable. Please choose another seller.';
 if(/vendor_location_missing|customer_location_required/.test(m))return 'Delivery location is missing. Refresh GPS or choose another seller.';
 if(/expired_start_new_checkout|reservation_expired/.test(m))return 'The reservation expired. Tap checkout again to start a fresh reservation.';
 return m;
}
async function submit(event){
 event.preventDefault();event.stopImmediatePropagation();
 const form=event.target;if(!(form instanceof HTMLFormElement)||busy)return false;
 const btn=form.querySelector('button[type="submit"]'),rows=typeof dbestOfferCartRead==='function'?dbestOfferCartRead():[];
 const token=window.DBEST_MEMBER_LIVE?.getToken?.()||'';
 if(!rows.length){status(form,'Your cart is empty.',true);return false}
 if(!token){status(form,'Please sign in to your DBest member account.',true);return false}
 const f=new FormData(form),name=String(f.get('name')||'').trim(),mobile=digits(f.get('mobile')),address=String(f.get('address')||'').trim();
 let loc={},member={};try{loc=commerceLocation||{};member=me()||{}}catch(_){}
 if(name.length<2||mobile.length<10||address.length<4){status(form,'Complete your name, mobile and delivery address.',true);return false}
 if(!Number.isFinite(Number(loc.lat))||!Number.isFinite(Number(loc.lng))||loc.lat==null||loc.lng==null||!loc.timestamp||Date.now()-loc.timestamp>300000){status(form,'Refresh GPS using the location button before placing your order.',true);return false}
 busy=true;if(btn)btn.disabled=true;let pending;
 try{
  const groups=new Map();
  for(const item of rows){const k=String(item.vendorId)+'|'+String(item.marketType);if(!groups.has(k))groups.set(k,{vendorId:item.vendorId,marketType:item.marketType,items:[]});groups.get(k).items.push({sku:item.sku,id:item.sku,qty:Number(item.qty)})}
  const grouped=[...groups.values()],signature=await digest(JSON.stringify({groups:grouped,name,mobile,address,lat:Number(loc.lat).toFixed(5),lng:Number(loc.lng).toFixed(5)}));
  pending=readPending();if(pending?.verificationPending&&pending.signature===signature){status(form,'Payment verification is pending. Do not pay again. Reference '+(pending.masterId||pending.ref),true);return false}if(!pending||pending.signature!==signature){pending={signature,ref:uuid(),tracking:uuid()+uuid()};savePending(pending)}
  status(form,'Checking seller stock and calculating your final delivery total…');
  const h={apikey:key,'x-dbest-member-token':token};if(key.startsWith('eyJ'))h.Authorization='Bearer '+key;
  const order=await request(base+'/functions/v1/marketplace-master-order-live',{action:'create',parentTxId:pending.ref,trackingToken:pending.tracking,customerName:name,customerMobile:mobile,customerEmail:String(member.email||''),deliveryAddress:address,dropLat:Number(loc.lat),dropLng:Number(loc.lng),paymentMethod:'Online via Razorpay',taxPercent:Number((typeof commerceConfig!=='undefined'&&commerceConfig.taxPercent)||0),groups:grouped},h);
  if(!order.masterOrderId||!(Number(order.pricing?.total)>0))throw Error('Order total could not be confirmed.');
  pending.masterId=order.masterOrderId;savePending(pending);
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
      dbestOfferCartWrite([]);clearPending();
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
window.DBEST_OFFER_CHECKOUT_RECOVERY={submit};
})();