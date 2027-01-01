import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.112.4";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-vendor-token, x-dbest-owner-token, x-dbest-member-token","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const enc=new TextEncoder();
const json=(b:any,s=200)=>new Response(JSON.stringify(b),{status:s,headers:cors});
const esc=(s:any)=>String(s??'').replace(/[&<>\"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'\"':"&quot;"}[c]||c));
const digits=(s:any)=>String(s||'').replace(/\D/g,'');
const finite=(v:any)=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
const clampPct=(v:any)=>Math.max(0,Math.min(90,Number.isFinite(Number(v))?Number(v):0));
const roundMoney=(v:number)=>Math.round(Math.max(0,v)*100)/100;

function normalizeVendorMarketType(value:any):string{const s=String(value||"").trim().toLowerCase();if(["grocery","grocery & fmcg","fmcg"].includes(s))return "grocery";if(["electronics","electronic"].includes(s))return "electronics";if(["restaurant","restaurants","food"].includes(s))return "restaurant";if(["medicine","medicines","medicines (otc)","pharmacy"].includes(s))return "medicine";return s}
function approvedVendorMarketTypes(v:any):string[]{const m=v?.profile_meta&&typeof v.profile_meta==="object"?v.profile_meta:{};const raw=m.approvedCategories??m.approvedBusinessCategories??m.businessCategories??m.categories;const rows=Array.isArray(raw)?raw:(typeof raw==="string"?raw.split(/[;,|]/):[]);const out=rows.filter((x:any)=>!(x&&typeof x==="object"&&(x.approved===false||String(x.status||"").toLowerCase().includes("pending")))).map((x:any)=>normalizeVendorMarketType(typeof x==="object"?(x.key||x.type||x.category||x.label):x)).filter(Boolean);if(!out.length&&v?.type)out.push(normalizeVendorMarketType(v.type));return [...new Set(out)]}
async function sha(v:string){const d=await crypto.subtle.digest("SHA-256",enc.encode(v));return Array.from(new Uint8Array(d)).map(x=>x.toString(16).padStart(2,"0")).join("")}
function id(prefix:string){return prefix+Date.now().toString().slice(-9)+Math.floor(Math.random()*900+100)}
function productOfferPrice(base:number,p:any){if(base<=0)return 0;return Math.max(0,base*(1-clampPct(p.offer_percent)/100))}
function campaignPrice(base:number,p:any){if(base<=0)return 0;const val=Number(p.discount_value||0);if(p.promotion_type==='fixed')return Math.max(0,base-val);return Math.max(0,base*(1-clampPct(val)/100))}

Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return json({error:'method_not_allowed'},405);
 try{
  const url=Deno.env.get('SUPABASE_URL')||'', serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
  if(!url||!serviceKey)return json({error:'service_unavailable'},503);
  const sb=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});const bg=(pr:Promise<any>)=>{const er=(globalThis as any).EdgeRuntime;if(er?.waitUntil)er.waitUntil(pr.catch(()=>{}));else pr.catch(()=>{})};const voiceAlert=(orderId:string)=>bg(fetch(url+'/functions/v1/partner-voice-alert',{method:'POST',headers:{apikey:serviceKey,'Content-Type':'application/json'},body:JSON.stringify({action:'vendor_order',orderId})}));const pushEvent=(recipientType:string,recipientId:string,title:string,body:string,category:string,targetUrl:string,cta:string,eventKey:string,data:any={})=>{if(!recipientId)return;bg(fetch(url+'/functions/v1/push-notification-live',{method:'POST',headers:{apikey:serviceKey,'Content-Type':'application/json'},body:JSON.stringify({action:'internal_event',recipientType,recipientId,title,body,category,targetUrl,cta,eventKey,data})}))};const waEvent=(recipientType:string,recipientId:string,eventType:string,eventKey:string,params:string[])=>{if(!recipientId)return;const components=params.length?[{type:'body',parameters:params.map(x=>({type:'text',text:String(x)}))}]:[];bg(fetch(url+'/functions/v1/whatsapp-notification-live',{method:'POST',headers:{apikey:serviceKey,'Content-Type':'application/json'},body:JSON.stringify({action:'internal_event',recipientType,recipientId,eventType,eventKey,components})}))};
  const b=await req.json().catch(()=>({})), action=String(b.action||'');
  if(action==='signout'){
   const token=String(req.headers.get('x-vendor-token')||'').trim();
   if(token){const hash=await sha(token);const {data:s,error:lookup}=await sb.from('marketplace_vendor_sessions_live').select('vendor_id').eq('token_hash',hash).gt('expires_at',new Date().toISOString()).maybeSingle();if(lookup)throw lookup;
    if(s){const {data:other,error:oe}=await sb.from('marketplace_vendor_sessions_live').select('token_hash').eq('vendor_id',s.vendor_id).neq('token_hash',hash).gt('expires_at',new Date().toISOString()).limit(1);if(oe)throw oe;
     if(!other?.length){const {data:v,error:ve}=await sb.from('marketplace_vendors_live').select('active,availability_preference').eq('id',s.vendor_id).single();if(ve)throw ve;
     const {error}=await sb.from('marketplace_vendors_live').update({availability_preference:v.availability_preference??v.active,active:false,updated_at:new Date().toISOString()}).eq('id',s.vendor_id);if(error)throw error}}
    const {error}=await sb.from('marketplace_vendor_sessions_live').delete().eq('token_hash',hash);if(error)throw error}
   return json({ok:true});
  }

  function projectClientOk(){const got=String(req.headers.get('apikey')||'').trim();if(!got)return false;const legacy=String(Deno.env.get('SUPABASE_ANON_KEY')||'').trim();if(legacy&&got===legacy)return true;try{const x=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}');return Object.values(x||{}).some((v:any)=>String(v)===got)}catch(_){return got.startsWith('sb_publishable_')}}
  if(!projectClientOk())return json({error:'invalid_project_client'},401);

  async function vendorSession(){const t=String(req.headers.get('x-vendor-token')||b.token||'').trim();if(!t)return null;const h=await sha(t);const {data:s}=await sb.from('marketplace_vendor_sessions_live').select('vendor_id,expires_at').eq('token_hash',h).gt('expires_at',new Date().toISOString()).maybeSingle();if(!s)return null;const {data:v}=await sb.from('marketplace_vendors_live').select('*').eq('id',s.vendor_id).maybeSingle();return v||null}
  async function ownerOk(){const t=String(req.headers.get('x-dbest-owner-token')||'').trim();if(!t)return false;const {data,error}=await sb.rpc('validate_owner_session',{p_token:t});if(!error&&data)return true;return ['owner_list_vendors','owner_approve_vendor'].includes(action)&&!!await delegatedOnboarding(sb,t,'marketplace:'+action+(action==='owner_approve_vendor'?':'+String(b.vendorId||'').slice(0,60):''))}
  async function memberId(){const t=String(req.headers.get('x-dbest-member-token')||'').trim();if(!t)return null;const h=await sha(t);const {data:s}=await sb.from('member_sessions_live').select('member_id,expires_at').eq('token_hash',h).gt('expires_at',new Date().toISOString()).maybeSingle();return s?.member_id||null}
  async function rate(){const {data}=await sb.from('app_settings').select('value').eq('key','vaahak_marketplace_delivery_rate').maybeSingle();return Number((data?.value as any)?.flat||35)}

  async function currentPrices(vendorId:string,items:any[]){
   const normalized=items.map((i:any)=>({id:String(i?.id||'').trim(),qty:Math.max(1,Math.floor(Number(i?.qty||1))),clientPrice:Number(i?.price||0),name:String(i?.name||'Item')}));
   if(normalized.some((i:any)=>!i.id))throw new Error('catalog_item_required');
   const ids=[...new Set(normalized.map((i:any)=>i.id))];
   const {data:catalog,error:ce}=await sb.from('marketplace_catalog_live').select('*').eq('vendor_id',vendorId).in('id',ids).eq('active',true);if(ce)throw ce;
   const map=new Map((catalog||[]).map((p:any)=>[String(p.id),p]));if(map.size!==ids.length)throw new Error('catalog_item_unavailable');
   const now=new Date().toISOString();const {data:promos,error:pe}=await sb.from('marketplace_vendor_promotions_live').select('*').eq('vendor_id',vendorId).eq('active',true).lte('start_at',now).gte('end_at',now);if(pe)throw pe;
   const eligible=(promos||[]).filter((p:any)=>p.usage_limit==null||Number(p.usage_count||0)<Number(p.usage_limit));
   let subtotal=0,clientSubtotal=0;
   const priced=normalized.map((i:any)=>{const p=map.get(i.id) as any;if(i.qty>Number(p.stock||0))throw new Error('insufficient_stock');const base=Number(p.price||0),regularPct=clampPct(p.offer_percent),regular=productOfferPrice(base,p),applicable=eligible.filter((x:any)=>x.applies_to_all||(Array.isArray(x.product_ids)&&x.product_ids.includes(p.id)));let best:any=null,bestPrice=regular;for(const x of applicable){const ep=campaignPrice(base,x);if(ep<bestPrice-.005){best=x;bestPrice=ep}}const unit=roundMoney(bestPrice);subtotal+=unit*i.qty;clientSubtotal+=Math.max(0,i.clientPrice)*i.qty;return {id:p.id,name:p.name,qty:i.qty,price:unit,basePrice:roundMoney(base),productOfferPercent:regularPct,campaignId:best?.id||null,campaignTitle:best?.title||null,campaignType:best?.promotion_type||null,campaignDiscountValue:best?Number(best.discount_value):0}});
   return {items:priced,subtotal:roundMoney(subtotal),clientSubtotal:roundMoney(clientSubtotal)};
  }

  async function publicCatalog(marketType?:string,vendorId?:string){
   let vq=sb.from('marketplace_vendors_live').select('id,name,type,city').eq('owner_approval','Approved').eq('active',true).eq('operational_hold',false).in('agreement_status',['Fully Signed','Owner Override Approved']);if(vendorId)vq=vq.eq('id',vendorId);if(marketType)vq=vq.eq('type',marketType);const {data:vendors,error:ve}=await vq;if(ve)throw ve;const vids=(vendors||[]).map((v:any)=>v.id);if(!vids.length)return {products:[],vendors:[],promotions:[]};let q=sb.from('marketplace_catalog_live').select('*').in('vendor_id',vids).eq('active',true).gt('stock',0);if(marketType)q=q.eq('market_type',marketType);if(vendorId)q=q.eq('vendor_id',vendorId);const {data:products,error:ce}=await q.order('updated_at',{ascending:false}).limit(1000);if(ce)throw ce;const now=new Date().toISOString();const {data:promos,error:pe}=await sb.from('marketplace_vendor_promotions_live').select('*').in('vendor_id',vids).eq('active',true).lte('start_at',now).gte('end_at',now);if(pe)throw pe;const eligible=(promos||[]).filter((p:any)=>p.usage_limit==null||Number(p.usage_count||0)<Number(p.usage_limit));const out=(products||[]).map((p:any)=>{const base=Number(p.price||0),regularPct=clampPct(p.offer_percent),regular=productOfferPrice(base,p),applicable=eligible.filter((x:any)=>x.vendor_id===p.vendor_id&&(x.applies_to_all||(Array.isArray(x.product_ids)&&x.product_ids.includes(p.id))));let best:any=null,bestPrice=regular,source=regularPct>0?'product':null;for(const x of applicable){const ep=campaignPrice(base,x);if(ep<bestPrice-.005){best=x;bestPrice=ep;source='campaign'}}const pct=base>0?Math.round((1-bestPrice/base)*10000)/100:0;return {...p,base_price:roundMoney(base),price:roundMoney(bestPrice),product_offer_percent:regularPct,effective_offer_percent:pct,offer_source:source,campaign_id:best?.id||null,campaign_title:best?.title||null,campaign_type:best?.promotion_type||null,campaign_discount_value:best?Number(best.discount_value):0}});return {products:out,vendors:vendors||[],promotions:eligible.map((p:any)=>({id:p.id,vendor_id:p.vendor_id,title:p.title,promotion_type:p.promotion_type,discount_value:p.discount_value,applies_to_all:p.applies_to_all,product_ids:p.product_ids,start_at:p.start_at,end_at:p.end_at,banner_text:p.banner_text}))};
  }

  async function sendVendorMail(order:any,vendor:any){
   if(!vendor?.email||!String(vendor.email).includes('@'))return {sent:false,error:'vendor_email_missing'};
   const {data:key,error}=await sb.rpc('get_dbest_secret',{p_name:'dbest_resend_api_key'});if(error||!key)return {sent:false,error:'email_service_unavailable'};
   const items=Array.isArray(order.items)?order.items:[];
   const lines=items.map((i:any)=>`${i.name||'Item'} × ${Number(i.qty||1)} — ₹${Number(i.price||0)*Number(i.qty||1)}`);
   const subject=`New DBest Marketplace Order — ${order.id}`;
   const text=`New Marketplace order ${order.id}. Customer: ${order.customer_name}. Mobile: ${order.customer_mobile}. Delivery address: ${order.delivery_address}. Payment: ${order.payment_method}. Amount: ₹${Number(order.collect_amount||order.order_value||0)}. Items: ${lines.join('; ')}. Please login to the DBest Vendor Portal and Accept → Prepare → Ready for Pickup.`;
   const html=`<!doctype html><html><body style="font-family:Arial,sans-serif;background:#f4f7fb;color:#14213d;padding:20px"><div style="max-width:640px;margin:auto;background:#fff;border:1px solid #e2e8f2;border-radius:18px;overflow:hidden"><div style="background:#175cff;color:#fff;padding:22px"><b style="font-size:22px">New Marketplace Order</b><div style="margin-top:5px">${esc(order.id)}</div></div><div style="padding:22px"><p>Hi <b>${esc(vendor.name)}</b>, a new DBest Marketplace order requires your confirmation.</p><p><b>Customer:</b> ${esc(order.customer_name)}<br><b>Mobile:</b> ${esc(order.customer_mobile)}<br><b>Delivery address:</b> ${esc(order.delivery_address)}<br><b>Payment:</b> ${esc(order.payment_method)}<br><b>Order amount:</b> ₹${Number(order.collect_amount||order.order_value||0).toLocaleString('en-IN')}</p><h3>Items</h3><table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse">${items.map((i:any)=>`<tr><td style="border-bottom:1px solid #eee">${esc(i.name||'Item')}</td><td style="border-bottom:1px solid #eee">Qty ${Number(i.qty||1)}</td><td align="right" style="border-bottom:1px solid #eee">₹${(Number(i.price||0)*Number(i.qty||1)).toLocaleString('en-IN')}</td></tr>`).join('')}</table><div style="margin-top:18px;padding:14px;background:#f6f9ff;border-radius:12px"><b>Next step:</b> Open the DBest Vendor Portal and mark the order <b>Accept → Preparing → Ready for Pickup</b>. Vaahak dispatch starts only after Ready for Pickup.</div></div></div></body></html>`;
   const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({from:'DBest Marketplace <no-reply@dbest4u.com>',to:[String(vendor.email).trim().toLowerCase()],subject,text,html,tags:[{name:'purpose',value:'marketplace-order'},{name:'order',value:String(order.id).slice(0,50)}]})});
   if(!r.ok){console.error('vendor mail failed',r.status,await r.text());return {sent:false,error:'vendor_email_failed'}}return {sent:true}
  }

  async function requestDeliveryDispatch(jobId:string){
   try{
    const r=await fetch(url+'/functions/v1/vaahak-dispatch-live',{method:'POST',headers:{apikey:serviceKey,'Content-Type':'application/json'},body:JSON.stringify({action:'tick',jobId}),signal:AbortSignal.timeout(8000)});
    const result=await r.json().catch(()=>({}));if(!r.ok)console.error('marketplace dispatch failed',jobId,r.status);
    return r.ok?result:null;
   }catch(e){console.error('marketplace dispatch unavailable',jobId,String(e));return null}
  }
  async function createDelivery(order:any,vendor:any){
   if(order.vaahak_job_id){await requestDeliveryDispatch(String(order.vaahak_job_id));return order.vaahak_job_id}
   const earning=await rate(),jobId=id('VJ'),now=new Date().toISOString(),customerToken=crypto.randomUUID()+crypto.randomUUID();
   const prepaid=['Prepaid','Paid','Received','Razorpay Verified'].includes(String(order.payment_status||''));
   const row:any={id:jobId,tx_id:`MKT-${order.id}`,kind:'delivery',customer_name:order.customer_name,customer_mobile:order.customer_mobile,customer_email:order.customer_email||null,customer_member_id:order.customer_member_id||null,pickup:vendor.address||`${vendor.name}, ${vendor.city||''}`,dropoff:order.delivery_address,pickup_lat:finite(order.pickup_lat)?Number(order.pickup_lat):finite(vendor.lat)?Number(vendor.lat):null,pickup_lng:finite(order.pickup_lng)?Number(order.pickup_lng):finite(vendor.lng)?Number(vendor.lng):null,drop_lat:order.delivery_rule?.requiresAreaReview?null:finite(order.drop_lat)?Number(order.drop_lat):null,drop_lng:order.delivery_rule?.requiresAreaReview?null:finite(order.drop_lng)?Number(order.drop_lng):null,distance_km:null,fare:Number(order.collect_amount||order.order_value||0),vehicle_type:'Marketplace Delivery',status:'Open',partner_earning:earning,customer_token_hash:await sha(customerToken),payment_status:prepaid?'Prepaid':'Pending',payment_method:order.payment_method||'Pay after Delivery',order_meta:{marketplaceOrderId:order.id,parentTxId:order.parent_tx_id,vendorId:vendor.id,vendorName:vendor.name,marketType:order.market_type,deliveryLocationPrecision:order.delivery_rule?.deliveryLocationPrecision||'address',requiresAreaReview:!!order.delivery_rule?.requiresAreaReview,deliveryLocationLabel:order.delivery_rule?.deliveryLocationLabel||'',items:order.items,collectAmount:Number(order.collect_amount||0)},dispatch_mode:'nearest',created_at:now,updated_at:now};
   const {error}=await sb.from('vaahak_jobs_live').insert(row);if(error){if(String(error.code)!=='23505')throw error;const {data:existing,error:lookupError}=await sb.from('vaahak_jobs_live').select('id').eq('tx_id',row.tx_id).maybeSingle();if(lookupError||!existing)throw lookupError||error;await sb.from('marketplace_orders_live').update({vaahak_job_id:existing.id,updated_at:now}).eq('id',order.id);await requestDeliveryDispatch(existing.id);return existing.id}
   await sb.from('marketplace_orders_live').update({vaahak_job_id:jobId,status:'Ready for Pickup / Finding Vaahak',updated_at:now}).eq('id',order.id);
   await requestDeliveryDispatch(jobId);
   return jobId;
  }

  if(action==='register_vendor'){
   const name=String(b.name||'').trim(),ownerName=String(b.ownerName||'').trim(),mobile=digits(b.mobile),email=String(b.email||'').trim().toLowerCase(),pin=String(b.pin||'').trim(),type=String(b.type||'grocery').trim(),address=String(b.address||'').trim(),city=String(b.city||'').trim(),pincode=digits(b.pincode).slice(0,10);
   if(name.length<2||mobile.length<10||!email.includes('@')||!/^\d{4,8}$/.test(pin)||address.length<4||city.length<2)return json({error:'required_fields_missing'},400);
   const {data:dup}=await sb.from('marketplace_vendors_live').select('id').or(`mobile.eq.${mobile},email.eq.${email}`).limit(1);if((dup||[]).length)return json({error:'vendor_already_registered'},409);
   let leaderId:string|null=null,launchId:string|null=null;
   const leaderToken=String(b.leaderOnboardToken||'').trim();
   if(leaderToken){
     const {data:l}=await sb.from('leader_partner_onboarding_launches').select('id,leader_id,status,expires_at').eq('token_hash',await sha(leaderToken)).eq('partner_type','Vendor').in('status',['Launched','Claimed']).gt('expires_at',new Date().toISOString()).maybeSingle();
     if(!l)return json({error:'leader_onboarding_link_invalid_or_expired'},410);
     const {data:m}=await sb.from('onboarding_records').select('external_id,category,status').eq('kind','member').eq('external_id',l.leader_id).is('deleted_at',null).maybeSingle();
     if(!m||String(m.category||'').toLowerCase()!=='leader'||String(m.status||'').toLowerCase()!=='active')return json({error:'leader_not_active'},403);
     leaderId=String(l.leader_id);launchId=String(l.id);
   }
   const vid=id('VND');const row={id:vid,name,owner_name:ownerName||null,type,mobile,email,pin_hash:await sha(pin),address,city,pincode,lat:finite(b.lat)?Number(b.lat):null,lng:finite(b.lng)?Number(b.lng):null,location_updated_at:finite(b.lat)&&finite(b.lng)?new Date().toISOString():null,owner_approval:'Pending',active:false,onboarding_leader_id:leaderId};
   const {error}=await sb.from('marketplace_vendors_live').insert(row);if(error)throw error;const wa=b.whatsappConsent===true,wm=b.whatsappMarketingConsent===true,push=b.pushConsent===true,now=new Date().toISOString();await sb.from('whatsapp_contact_preferences').upsert({recipient_type:'Vendor',recipient_id:vid,mobile_e164:mobile.length===10?'91'+mobile:mobile,opted_in:wa||wm,opt_in_source:wa||wm?'DBest Vendor registration consent':null,opt_in_at:wa||wm?now:null,opted_out_at:wa||wm?null:now,transactional_enabled:wa,marketing_enabled:wm,updated_at:now},{onConflict:'recipient_type,recipient_id'});await sb.from('push_notification_preferences').upsert({recipient_type:'Vendor',recipient_id:vid,transactional:push,orders:push,rides:push,jobs:push,payments:push,wallet:push,interventions:push,announcements:push,marketing:false,updated_at:now},{onConflict:'recipient_type,recipient_id'});
   if(launchId)await sb.from('leader_partner_onboarding_launches').update({partner_id:vid,applicant_email:email,applicant_mobile:mobile,status:'Claimed',claimed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',launchId);
   return json({ok:true,id:vid,status:'Pending Owner Approval',leaderAttributed:!!leaderId});
  }

  if(action==='vendor_availability'){
   const v=await vendorSession();if(!v)return json({error:'vendor_session_invalid'},401);
   if(v.owner_approval!=='Approved'||v.operational_hold)return json({error:'vendor_not_approved'},409);
   if(typeof b.available!=='boolean')return json({error:'invalid_availability'},400);
   const {data,error}=await sb.from('marketplace_vendors_live').update({active:b.available,availability_preference:b.available,updated_at:new Date().toISOString()}).eq('id',v.id).select('id,active').maybeSingle();if(error)throw error;return json({ok:true,vendor:data});
  }
  if(action==='vendor_login'){
   const login=String(b.login||'').trim(),pin=String(b.pin||'').trim();let q=sb.from('marketplace_vendors_live').select('*');const mob=digits(login);if(/^\d{10,}$/.test(mob))q=q.eq('mobile',mob);else if(login.includes('@'))q=q.eq('email',login.toLowerCase());else q=q.eq('id',login.toUpperCase());const {data:v}=await q.maybeSingle();if(!v||v.pin_hash!==await sha(pin))return json({error:'invalid_login'},401);const token=crypto.randomUUID()+crypto.randomUUID();const {error:se}=await sb.from('marketplace_vendor_sessions_live').insert({token_hash:await sha(token),vendor_id:v.id,expires_at:"9999-12-31T23:59:59.000Z"});if(se)throw se;
   let restored=v;if(v.owner_approval==='Approved'&&!v.operational_hold&&typeof v.availability_preference==='boolean'&&v.active!==v.availability_preference){
    const {data:updated,error}=await sb.from('marketplace_vendors_live').update({active:v.availability_preference,updated_at:new Date().toISOString()}).eq('id',v.id).select('*').single();if(error)throw error;restored=updated}
   const {pin_hash,...safe}=restored;return json({ok:true,token,vendor:safe});
  }

  if(action==='vendor_dashboard'){
   const v=await vendorSession();if(!v)return json({error:'vendor_session_invalid'},401);const {data:orders}=await sb.from('marketplace_orders_live').select('*').eq('vendor_id',v.id).order('created_at',{ascending:false}).limit(100);const {data:catalog}=await sb.from('marketplace_catalog_live').select('*').eq('vendor_id',v.id).order('updated_at',{ascending:false});const {pin_hash,...safe}=v;return json({ok:true,vendor:safe,orders:orders||[],catalog:catalog||[]});
  }

  if(action==='vendor_set_location'){
   const v=await vendorSession();if(!v)return json({error:'vendor_session_invalid'},401);
   const lat=Number(b.lat),lng=Number(b.lng),accuracy=Number(b.accuracy||0);
   if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return json({error:'invalid_location'},400);
   const now=new Date().toISOString();
   const meta={...(v.profile_meta||{}),locationSource:'Vendor Dashboard GPS',locationAccuracyM:Number.isFinite(accuracy)?accuracy:null,locationSetAt:now};
   const {data,error}=await sb.from('marketplace_vendors_live').update({lat,lng,location_updated_at:now,profile_meta:meta,updated_at:now}).eq('id',v.id).select('id,name,type,city,lat,lng,location_updated_at,owner_approval,active,agreement_status,operational_hold').maybeSingle();
   if(error||!data)return json({error:'location_update_failed'},500);
   return json({ok:true,vendor:data,locationReady:true});
  }

  if(action==='vendor_order_action'){
   const v=await vendorSession();if(!v)return json({error:'vendor_session_invalid'},401);if(v.owner_approval!=='Approved'||!v.active)return json({error:'vendor_not_approved'},409);const orderId=String(b.orderId||'').trim(),step=String(b.step||'').trim();const {data:o}=await sb.from('marketplace_orders_live').select('*').eq('id',orderId).eq('vendor_id',v.id).maybeSingle();if(!o)return json({error:'order_not_found'},404);const now=new Date().toISOString();let patch:any={updated_at:now};
   if(step==='ready'&&o.vendor_status==='Ready for Pickup'&&o.vaahak_job_id){const dispatch=await requestDeliveryDispatch(String(o.vaahak_job_id));return json({ok:true,order:o,dispatch})}
   if(step==='accept'){if(!['New Order','Vendor Notified'].includes(String(o.vendor_status)))return json({error:'invalid_order_transition'},409);patch={...patch,vendor_status:'Accepted',status:'Vendor Confirmed',vendor_accepted_at:now}}
   else if(step==='preparing'){if(!['Accepted','Preparing'].includes(String(o.vendor_status)))return json({error:'invalid_order_transition'},409);patch={...patch,vendor_status:'Preparing',status:'Preparing Order',preparing_at:o.preparing_at||now}}
   else if(step==='ready'){if(!['Accepted','Preparing','Ready for Pickup'].includes(String(o.vendor_status)))return json({error:'invalid_order_transition'},409);patch={...patch,vendor_status:'Ready for Pickup',status:'Ready for Pickup',ready_for_pickup_at:o.ready_for_pickup_at||now}}
   else if(step==='reject'){if(!['New Order','Vendor Notified','Accepted'].includes(String(o.vendor_status)))return json({error:'invalid_order_transition'},409);patch={...patch,vendor_status:'Rejected',status:'Vendor Rejected / Review Required',vendor_rejected_at:now,cancelled_at:now,cancellation_reason:String(b.reason||'Vendor rejected order').slice(0,300)}}
   else return json({error:'unknown_vendor_step'},400);
   const {data:updated,error}=await sb.from('marketplace_orders_live').update(patch).eq('id',o.id).eq('vendor_id',v.id).select('*').maybeSingle();if(error||!updated)throw error||new Error('order_update_failed');if(step==='ready')await createDelivery(updated,v);if(updated.customer_member_id){if(step==='accept'){pushEvent('Member',String(updated.customer_member_id),'Order Accepted','The Vendor has accepted your DBest order '+updated.id+'.','order','/?openService=store','View Order','member-order:'+updated.id+':accepted',{orderId:updated.id,step});waEvent('Member',String(updated.customer_member_id),'member_order_accepted','wa-member-order:'+updated.id+':accepted',[updated.id])}else if(step==='reject')pushEvent('Member',String(updated.customer_member_id),'Order Needs Attention','The Vendor could not fulfil order '+updated.id+'. Open DBest for the latest status.','order','/?openService=store','View Order','member-order:'+updated.id+':rejected',{orderId:updated.id,step})}if(step==='ready'){const {data:latest}=await sb.from('marketplace_orders_live').select('*').eq('id',o.id).maybeSingle();const {data:job}=latest?.vaahak_job_id?await sb.from('vaahak_jobs_live').select('status,offered_partner_id,dispatch_mode').eq('id',latest.vaahak_job_id).maybeSingle():{data:null};return json({ok:true,order:latest||updated,dispatch:job?{status:job.status,offeredPartnerId:job.offered_partner_id,dispatchMode:job.dispatch_mode}:null})}return json({ok:true,order:updated});
  }

  if(action==='vendor_catalog_save'){
   const v=await vendorSession();if(!v)return json({error:'vendor_session_invalid'},401);if(v.owner_approval!=='Approved'||v.operational_hold===true)return json({error:v.operational_hold?'vendor_operational_hold':'vendor_not_approved'},409);const itemId=String(b.id||'').trim()||id('MKT'),name=String(b.name||'').trim(),marketType=normalizeVendorMarketType(b.marketType||v.type),price=Number(b.price||0),mrp=Number(b.mrp||price),stock=Math.max(0,Math.floor(Number(b.stock||0))),offer=Math.max(0,Math.min(90,Number(b.offerPercent||0)));if(!approvedVendorMarketTypes(v).includes(marketType))return json({error:'category_not_approved_for_vendor'},403);if(name.length<2||!Number.isFinite(price)||price<=0)return json({error:'invalid_catalog_item'},400);const row={id:itemId,vendor_id:v.id,market_type:marketType,name,description:String(b.description||'').slice(0,1000),price,mrp,stock,offer_percent:offer,active:b.active!==false,image_url:String(b.imageUrl||'').trim()||null,updated_at:new Date().toISOString()};const {data,error}=await sb.from('marketplace_catalog_live').upsert(row,{onConflict:'id'}).select('*').maybeSingle();if(error)throw error;return json({ok:true,item:data});
  }

  if(action==='vendor_catalog_delete'){
   const v=await vendorSession();if(!v)return json({error:'vendor_session_invalid'},401);const itemId=String(b.id||'').trim();await sb.from('marketplace_catalog_live').delete().eq('id',itemId).eq('vendor_id',v.id);return json({ok:true});
  }

  if(action==='create_order'){
   const parentTxId=String(b.parentTxId||'').trim(),vendorId=String(b.vendorId||'').trim(),mobile=digits(b.customerMobile),address=String(b.deliveryAddress||'').trim(),items=Array.isArray(b.items)?b.items:[];if(parentTxId.length<2||vendorId.length<2||mobile.length<10||address.length<4||!items.length)return json({error:'invalid_order'},400);
   const {data:v}=await sb.from('marketplace_vendors_live').select('*').eq('id',vendorId).eq('owner_approval','Approved').eq('active',true).eq('operational_hold',false).in('agreement_status',['Fully Signed','Owner Override Approved']).maybeSingle();if(!v)return json({error:'vendor_not_live'},409);
   const mid=await memberId();if(mid&&b.customerMemberId&&String(mid)!==String(b.customerMemberId))return json({error:'member_session_mismatch'},403);
   const existing=await sb.from('marketplace_orders_live').select('*').eq('parent_tx_id',parentTxId).eq('vendor_id',vendorId).maybeSingle();if(existing.data)return json({ok:true,orderId:existing.data.id,existing:true,status:existing.data.status});
   let priced:any;try{priced=await currentPrices(vendorId,items)}catch(e){const m=String((e as any)?.message||e);if(m==='catalog_item_unavailable')return json({error:m},409);if(m==='insufficient_stock')return json({error:m},409);if(m==='catalog_item_required')return json({error:m},400);throw e}
   const clientOrder=Number(b.orderValue||0),clientCollect=Number(b.collectAmount??b.orderValue??0),extraOrder=Math.max(0,clientOrder-priced.clientSubtotal),extraCollect=Math.max(0,clientCollect-clientOrder),orderValue=roundMoney(priced.subtotal+extraOrder),collectAmount=roundMoney(orderValue+extraCollect);
   const trackingToken=crypto.randomUUID()+crypto.randomUUID(),orderId=id('MKO'),prepaid=!!b.prepaid||['Prepaid','Paid','Received','Razorpay Verified'].includes(String(b.paymentStatus||'')),now=new Date().toISOString();const order:any={id:orderId,parent_tx_id:parentTxId,vendor_id:vendorId,market_type:String(b.marketType||v.type||'grocery'),customer_member_id:String(b.customerMemberId||mid||'').trim()||null,customer_name:String(b.customerName||'Customer').slice(0,120),customer_mobile:mobile,customer_email:String(b.customerEmail||'').trim().toLowerCase()||null,delivery_address:address,drop_lat:finite(b.dropLat)?Number(b.dropLat):null,drop_lng:finite(b.dropLng)?Number(b.dropLng):null,pickup_lat:finite(v.lat)?Number(v.lat):null,pickup_lng:finite(v.lng)?Number(v.lng):null,items:priced.items.map((i:any)=>({id:i.id,name:i.name,qty:i.qty,price:i.price,basePrice:i.basePrice,productOfferPercent:i.productOfferPercent,campaignId:i.campaignId,campaignTitle:i.campaignTitle,campaignType:i.campaignType,campaignDiscountValue:i.campaignDiscountValue})),order_value:orderValue,collect_amount:collectAmount,payment_method:String(b.paymentMethod||'Pay after Delivery'),payment_status:prepaid?'Prepaid':'Pending',status:'Order Placed',vendor_status:'New Order',customer_token_hash:await sha(trackingToken),created_at:now,updated_at:now};const {error}=await sb.from('marketplace_orders_live').insert(order);if(error)throw error;const mail=await sendVendorMail(order,v);await sb.from('marketplace_orders_live').update({vendor_notified_at:mail.sent?new Date().toISOString():null,vendor_status:mail.sent?'Vendor Notified':'New Order',status:mail.sent?'Vendor Notified / Awaiting Confirmation':'Order Placed / Vendor Notification Pending',updated_at:new Date().toISOString()}).eq('id',orderId);voiceAlert(orderId);pushEvent('Vendor',v.id,'New DBest Marketplace Order','Order '+orderId+' is waiting for your action. Please review and accept or reject it.','order','/Vendor','Review Order','vendor-order:'+orderId,{orderId});waEvent('Vendor',v.id,'vendor_new_order','wa-vendor-order:'+orderId,[orderId,String(collectAmount)]);return json({ok:true,orderId,trackingToken,vendorNotified:!!mail.sent,emailError:mail.error||null,voiceAlertQueued:true,pushQueued:true,whatsappQueued:true,pricing:{itemSubtotal:priced.subtotal,orderValue,collectAmount}});
  }

  if(action==='customer_status'){
   const orderId=String(b.orderId||'').trim(),token=String(b.trackingToken||'').trim();if(!orderId||!token)return json({error:'order_tracking_session_required'},401);const {data:o}=await sb.from('marketplace_orders_live').select('*').eq('id',orderId).eq('customer_token_hash',await sha(token)).maybeSingle();if(!o)return json({error:'order_tracking_session_invalid'},401);const {data:v}=await sb.from('marketplace_vendors_live').select('id,name,mobile,email,address,city').eq('id',o.vendor_id).maybeSingle();let partner=null,job=null;if(o.vaahak_job_id){const {data:j}=await sb.from('vaahak_jobs_live').select('id,status,assigned_partner_id,payment_status,payment_method,accepted_at,started_at,completed_at,driver_lat,driver_lng,location_updated_at').eq('id',o.vaahak_job_id).maybeSingle();job=j||null;if(j?.assigned_partner_id){const {data:p}=await sb.from('vaahak_partners_live').select('id,name,mobile,vehicle,vehicle_no,rating').eq('id',j.assigned_partner_id).maybeSingle();partner=p||null}}
   const now=new Date().toISOString();if(job){const patch:any={updated_at:now};if(job.assigned_partner_id&&!o.vaahak_partner_id){patch.vaahak_partner_id=job.assigned_partner_id;patch.vaahak_assigned_at=job.accepted_at||now;if(['Ready for Pickup','Ready for Pickup / Finding Vaahak'].includes(o.status))patch.status='Vaahak Assigned / Going to Vendor'}if(job.status==='Trip Started'&&!o.picked_up_at){patch.picked_up_at=job.started_at||now;patch.out_for_delivery_at=job.started_at||now;patch.status='Picked Up / Out for Delivery'}if(['Received','Prepaid','Legacy Completed'].includes(String(job.payment_status||''))&&!o.payment_received_at){patch.payment_received_at=now;patch.payment_status=job.payment_status==='Prepaid'?'Prepaid':'Received'}if(job.status==='Completed'&&!o.completed_at){patch.completed_at=job.completed_at||now;patch.status='Delivered / Completed';patch.payment_status=job.payment_status==='Prepaid'?'Prepaid':'Received'}if(Object.keys(patch).length>1){await sb.from('marketplace_orders_live').update(patch).eq('id',o.id);Object.assign(o,patch);if(patch.completed_at)bg(fetch(url+'/functions/v1/dbest-points-live',{method:'POST',headers:{apikey:serviceKey,'Content-Type':'application/json'},body:JSON.stringify({action:'earn_internal',service:'marketplace',reference:o.id})}));if(patch.completed_at)bg(fetch(url+'/functions/v1/vaahak-kitty-live',{method:'POST',headers:{apikey:serviceKey,'Content-Type':'application/json'},body:JSON.stringify({action:'credit_marketplace',reference:o.id})}))}}
   const safe={...o};delete (safe as any).customer_token_hash;return json({ok:true,order:safe,vendor:v||null,vaahak:partner,job});
  }

  if(action==='vaahak_pickup_arrived'){
   const jobId=String(b.jobId||'').trim(),token=String(req.headers.get('x-vaahak-token')||'').trim();if(!jobId||!token)return json({error:'vaahak_session_invalid'},401);const h=await sha(token);const {data:s}=await sb.from('vaahak_sessions_live').select('partner_id,expires_at').eq('token_hash',h).gt('expires_at',new Date().toISOString()).maybeSingle();if(!s)return json({error:'vaahak_session_invalid'},401);const {data:j}=await sb.from('vaahak_jobs_live').select('id,assigned_partner_id,order_meta,status').eq('id',jobId).eq('assigned_partner_id',s.partner_id).eq('kind','delivery').maybeSingle();if(!j||!['Accepted','Trip Started'].includes(String(j.status)))return json({error:'delivery_not_ready'},409);const orderId=String((j.order_meta as any)?.marketplaceOrderId||'');if(orderId)await sb.from('marketplace_orders_live').update({pickup_arrived_at:new Date().toISOString(),status:'Vaahak Reached Vendor / Pickup Pending',updated_at:new Date().toISOString()}).eq('id',orderId);return json({ok:true});
  }

  if(action==='owner_list_vendors'){
   if(!await ownerOk())return json({error:'owner_session_invalid'},401);const {data:vendors}=await sb.from('marketplace_vendors_live').select('id,name,owner_name,type,mobile,email,address,city,pincode,owner_approval,active,agreement_status,operational_hold,created_at,updated_at').order('created_at',{ascending:false});return json({ok:true,vendors:vendors||[]});
  }
  if(action==='owner_approve_vendor'){
   if(!await ownerOk())return json({error:'owner_session_invalid'},401);const vendorId=String(b.vendorId||'').trim(),approve=!!b.approve;const {data:prior,error:pe}=await sb.from('marketplace_vendors_live').select('owner_approval,active,availability_preference').eq('id',vendorId).maybeSingle();if(pe)throw pe;if(!prior)return json({error:'vendor_not_found'},404);
   const {data:realOwner}=await sb.rpc('validate_owner_session',{p_token:String(req.headers.get('x-dbest-owner-token')||'').trim()});
   const patch:any={owner_approval:approve?'Approved':'Rejected',active:approve?(prior.availability_preference??(prior.owner_approval==='Approved'?!!prior.active:true)):false,updated_at:new Date().toISOString()};if(approve){patch.agreement_status='Fully Signed';patch.operational_hold=false}const {data,error}=await sb.from('marketplace_vendors_live').update(patch).eq('id',vendorId).select('id,name,mobile,owner_approval,active,agreement_status,operational_hold').maybeSingle();if(error||!data)return json({error:'vendor_not_found'},404);if(approve&&data.mobile&&realOwner){const m=digits(data.mobile);await sb.from('whatsapp_contact_preferences').upsert({recipient_type:'Vendor',recipient_id:vendorId,mobile_e164:m.length===10?'91'+m:m,opted_in:true,opt_in_source:'DBest Owner-assisted onboarding consent',opt_in_at:new Date().toISOString(),opted_out_at:null,transactional_enabled:true,marketing_enabled:false,updated_at:new Date().toISOString()},{onConflict:'recipient_type,recipient_id'});}return json({ok:true,vendor:data,ownerOverride:approve});
  }
  if(action==='public_catalog'){
   const d=await publicCatalog(b.marketType?String(b.marketType):undefined,b.vendorId?String(b.vendorId):undefined);return json({ok:true,...d});
  }
  return json({error:'unknown_action'},400);
 }catch(e){console.error(e);return json({error:'unexpected_error',detail:String((e as any)?.message||e)},500)}
});
// Independent Super Admin sessions are validated on every delegated onboarding request.
async function delegatedOnboarding(sb:any,token:string,operation:string):Promise<string|null>{
 if(!token||token.length>200)return null;
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
 const hash=Array.from(new Uint8Array(bytes)).map(x=>x.toString(16).padStart(2,"0")).join("");
 const {data:id,error}=await sb.rpc("dbest_super_admin_authorize",{p_token_hash:hash,p_action:operation});
 return !error&&id?"Super Admin "+String(id):null;
}
