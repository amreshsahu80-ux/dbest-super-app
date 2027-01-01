import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.112.4";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-dbest-member-token","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json"};
const enc=new TextEncoder();
const json=(b:any,s=200)=>new Response(JSON.stringify(b),{status:s,headers:cors});
const digits=(s:any)=>String(s||'').replace(/\D/g,'');
const finite=(v:any)=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
const clampPct=(v:any)=>Math.max(0,Math.min(90,Number.isFinite(Number(v))?Number(v):0));
async function invoiceProfile(sb:any,memberId:string){
 const {data,error}=await sb.from('onboarding_records').select('name,mobile,email').eq('kind','member').eq('external_id',memberId).is('deleted_at',null).order('updated_at',{ascending:false}).limit(1).maybeSingle();
 if(error)throw error;
 return {name:String(data?.name||'').trim(),mobile:digits(data?.mobile),email:String(data?.email||'').trim().toLowerCase()};
}
function invoiceRecipient(input:any,profile:any){
 const mode=input?.mode||'self';
 if(!['self','other'].includes(mode))return null;
 const source=mode==='other'?input:profile;
 const fallback=mode==='self'?(input||{}):{};
 const name=String(source?.name||fallback.name||'').trim(),mobile=digits(source?.mobile||fallback.mobile),email=String(source?.email||fallback.email||'').trim().toLowerCase();
 if(name.length<2||name.length>120||mobile.length<10||mobile.length>15||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return null;
 return {mode,name,mobile,email};
}
const roundMoney=(v:number)=>Math.round(Math.max(0,v)*100)/100;
async function sha(v:string){const d=await crypto.subtle.digest('SHA-256',enc.encode(v));return Array.from(new Uint8Array(d)).map(x=>x.toString(16).padStart(2,'0')).join('')}
function b64url(bytes:Uint8Array){let s='';for(const b of bytes)s+=String.fromCharCode(b);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function unb64url(s:string){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))}
async function addressKey(secret:string){return crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])}
async function signAddress(secret:string,data:any){const p=b64url(enc.encode(JSON.stringify(data))),sig=await crypto.subtle.sign('HMAC',await addressKey(secret),enc.encode('dbest-delivery-v1|'+p));return p+'.'+b64url(new Uint8Array(sig))}
async function verifyAddress(secret:string,proof:string,member:string,address:string){
 try{const [p,s,...extra]=proof.split('.');if(!p||!s||extra.length)return null;
 if(!await crypto.subtle.verify('HMAC',await addressKey(secret),unb64url(s),enc.encode('dbest-delivery-v1|'+p)))return null;
 const d=JSON.parse(new TextDecoder().decode(unb64url(p)));
 if(d.member!==member||d.exp<Date.now()||d.hash!==await sha(address)||!finite(d.lat)||!finite(d.lng)||Math.abs(d.lat)>90||Math.abs(d.lng)>180)return null;
 return d;
 }catch(_){return null}
}
function id(prefix:string){return prefix+Date.now().toString().slice(-9)+Math.floor(Math.random()*9000+1000)}

function normalizeType(value:any):string{const s=String(value||"").trim().toLowerCase();if(["grocery","grocery & fmcg","fmcg"].includes(s))return"grocery";if(["electronics","electronic"].includes(s))return"electronics";if(["restaurant","restaurants","food"].includes(s))return"restaurant";if(["medicine","medicines","medicines (otc)","pharmacy"].includes(s))return"medicine";return s}
function approvedTypes(v:any):string[]{const m=v?.profile_meta&&typeof v.profile_meta==="object"?v.profile_meta:{};const raw=m.approvedCategories??m.approvedBusinessCategories??m.businessCategories??m.categories;const rows=Array.isArray(raw)?raw:(typeof raw==="string"?raw.split(/[;,|]/):[]);const out=rows.filter((x:any)=>!(x&&typeof x==="object"&&(x.approved===false||String(x.status||"").toLowerCase().includes("pending")))).map((x:any)=>normalizeType(typeof x==="object"?(x.key||x.type||x.category||x.label):x)).filter(Boolean);if(!out.length&&v?.type)out.push(normalizeType(v.type));return[...new Set(out)]}
function hav(lat1:number,lon1:number,lat2:number,lon2:number){const R=6371,toRad=(x:number)=>x*Math.PI/180,dLat=toRad(lat2-lat1),dLon=toRad(lon2-lon1),a=Math.sin(dLat/2)**2+Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)**2;return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a))}
function productOfferPrice(base:number,p:any){return base<=0?0:Math.max(0,base*(1-clampPct(p.offer_percent)/100))}
function campaignPrice(base:number,p:any){if(base<=0)return 0;const val=Number(p.discount_value||0);return p.promotion_type==='fixed'?Math.max(0,base-val):Math.max(0,base*(1-clampPct(val)/100))}
function deliveryCalc(cfg:any,type:string,subtotal:number,distance:number){if(type==='digital')return {threshold:0,rate:0,freeKm:0,qualifies:true,chargeableKm:0,fee:0};const grocery=type==='grocery',r=grocery?(cfg.grocery||{}):(cfg.non_grocery||{}),threshold=Number(r.free_threshold||(grocery?1000:250)),rate=Number(r.rate_per_km||(grocery?15:10)),freeKm=Number(cfg.free_km||5),qualifies=subtotal>=threshold,chargeable=qualifies?Math.max(0,distance-freeKm):distance,fee=Math.max(0,Math.round(chargeable*rate));return {threshold,rate,freeKm,qualifies,chargeableKm:Number(chargeable.toFixed(2)),fee}}
async function uuidFromHash(value:string){const a=(await sha(value)).slice(0,32).split('');a[12]='5';a[16]='a';const h=a.join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)}
async function loadVendorMasterOffer(sb:any,vendorId:string,sku:string){
 const {data:link,error:le}=await sb.from('dbest_uploaded_master_product_links_isolated').select('master_product_id').eq('sku',sku).maybeSingle();if(le)throw le;if(!link?.master_product_id)return null;
 const {data:master,error:me}=await sb.from('dbest_uploaded_master_catalogue_isolated').select('sku,category,product_title,brand,variant_pack,mrp_inr,image_src,public_catalogue_visible').eq('sku',sku).maybeSingle();if(me)throw me;/* Vendor-selected offers are orderable when the owner-visible master item has an active vendor offer. The master-only customer_publish flag must not block them. */if(!master||master.public_catalogue_visible!==true)return null;
 const {data:offer,error:oe}=await sb.from('dbest_vendor_product_offers').select('id,vendor_id,master_product_id,price_inclusive_gst,mrp,stock,active').eq('vendor_id',vendorId).eq('master_product_id',link.master_product_id).eq('active',true).order('updated_at',{ascending:false}).limit(1).maybeSingle();if(oe)throw oe;if(!offer)return null;
 return {master,offer};
}
function radiusFor(type:string,cfg:any){type=normalizeType(type);if(type==='digital')return null;const field:Record<string,string>={grocery:'grocery_km',restaurant:'restaurant_km',medicine:'medicine_km',electronics:'electronics_km'};const n=Number(cfg?.[field[type]]??(field[type]?15:(cfg?.other_physical_km??cfg?.default_physical_km??40)));return Number.isFinite(n)&&n>0?n:(field[type]?15:40)}

// Only locality features can be used for an explicitly confirmed area estimate.
function localityCandidateMatches(x:any,target:string,context:string){
 const norm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const kind=String(x.kind||'').toLowerCase(),first=norm(String(x.label||'').split(',')[0]),wanted=norm(target);
 const allowed=/^place:(village|hamlet|suburb|neighbourhood|neighborhood|quarter|locality|town|city|postcode)$/.test(kind)||/^boundary:(postal_code|administrative)$/.test(kind);
 const all=' '+norm(String(x.label||'')+' '+String(x.detail||''))+' ',ctx=norm(context).split(' ').filter(w=>w.length>=3&&!/^[0-9]+$/.test(w));
 return allowed&&!!wanted&&first===wanted&&ctx.every(w=>all.includes(' '+w+' '))&&finite(x.lat)&&finite(x.lon)&&Math.abs(Number(x.lat))<=85&&Math.abs(Number(x.lon))<=180;
}

Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return json({error:'method_not_allowed'},405);
 try{
  const url=Deno.env.get('SUPABASE_URL')||'',service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';if(!url||!service)return json({error:'service_unavailable'},503);
  const got=String(req.headers.get('apikey')||'').trim(),legacy=String(Deno.env.get('SUPABASE_ANON_KEY')||'').trim();let clientOk=!!got&&!!legacy&&got===legacy;if(!clientOk){try{const x=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}');clientOk=Object.values(x||{}).some((v:any)=>String(v)===got)}catch(_){clientOk=got.startsWith('sb_publishable_')}}if(!clientOk)return json({error:'invalid_project_client'},401);
  const sb=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}}),b=await req.json().catch(()=>({})),action=String(b.action||'create');const voiceAlert=(orderId:string)=>{const pr=fetch(url+'/functions/v1/partner-voice-alert',{method:'POST',headers:{apikey:service,'Content-Type':'application/json'},body:JSON.stringify({action:'vendor_order',orderId})});const er=(globalThis as any).EdgeRuntime;if(er?.waitUntil)er.waitUntil(pr.catch(()=>{}));else pr.catch(()=>{})};
  const mt=String(req.headers.get('x-dbest-member-token')||'').trim();if(!mt)return json({error:'member_session_required'},401);const {data:ms}=await sb.from('member_sessions_live').select('member_id,expires_at').eq('token_hash',await sha(mt)).gt('expires_at',new Date().toISOString()).maybeSingle();if(!ms?.member_id)return json({error:'member_session_invalid'},401);const memberId=String(ms.member_id);


  if(action==='delivery_search_areas'){
   const groups=Array.isArray(b.groups)?b.groups:[],physical=groups.filter((g:any)=>normalizeType(g?.marketType)!=='digital');
   if(!physical.length||physical.length>30)return json({error:'invalid_delivery_search_groups'},400);
   const ids=[...new Set(physical.map((g:any)=>String(g?.vendorId||'').trim()))];
   if(ids.some(id=>!id)||ids.length>30)return json({error:'invalid_delivery_search_groups'},400);
   const {data:vendors,error}=await sb.from('marketplace_vendors_live').select('*').in('id',ids).eq('owner_approval','Approved').eq('active',true).eq('operational_hold',false).in('agreement_status',['Fully Signed','Owner Override Approved']);
   if(error)throw error;
   if((vendors||[]).length!==ids.length)return json({error:'vendor_not_live'},409);
   const {data:settings,error:se}=await sb.from('app_settings').select('value').eq('key','marketplace_service_radius_km').maybeSingle();if(se)throw se;
   const areas:any[]=[];
   for(const g of physical){
    const v:any=(vendors||[]).find((x:any)=>String(x.id)===String(g.vendorId)),type=normalizeType(g.marketType);
    if(!v||!approvedTypes(v).includes(type)||!finite(v.lat)||!finite(v.lng)||Math.abs(Number(v.lat))>85||Math.abs(Number(v.lng))>180)return json({error:'delivery_area_unavailable'},409);
    areas.push({lat:Number(v.lat),lng:Number(v.lng),radiusKm:Math.min(15,radiusFor(type,settings?.value||{})??15),marketType:type,sellerId:String(v.id),sellerName:String(v.name||''),address:String(v.address||''),city:String(v.city||''),state:String(v.state||''),pincode:String(v.pincode||'')});
   }
   let suggestions:any[]=[];
   const query=String(b.query||'').trim().slice(0,160);
   if(query.length>=4){
    const words=(s:string)=>s.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
    const ignored=new Set(['near','ward','road','street','house','flat','india','mandir','the','post','office']);
    const terms=[...new Set(words(query).filter(w=>w.length>=4&&!/^\d+$/.test(w)&&!ignored.has(w)))].slice(0,6);
    const needles=[...terms].sort((a,c)=>c.length-a.length).slice(0,2);
    if(needles.length){
     const anchor=areas.reduce((a,c)=>a.radiusKm<=c.radiusKm?a:c),dy=anchor.radiusKm/6371*180/Math.PI,dx=dy/Math.cos(anchor.lat*Math.PI/180);
     const searches=await Promise.all(needles.flatMap(term=>['address','city','name'].map(field=>
      sb.from('marketplace_vendors_live').select('id,name,address,city,state,pincode,lat,lng')
       .eq('owner_approval','Approved').eq('active',true).eq('operational_hold',false)
       .in('agreement_status',['Fully Signed','Owner Override Approved'])
       .gte('lat',anchor.lat-dy).lte('lat',anchor.lat+dy).gte('lng',anchor.lng-dx).lte('lng',anchor.lng+dx)
       .ilike(field,'%'+term+'%').limit(40))));
     const unique=new Map<string,any>();
     for(const result of searches)for(const v of result.data||[])unique.set(String(v.id),v);
     suggestions=[...unique.values()].filter(v=>finite(v.lat)&&finite(v.lng)&&!!v.address&&
       areas.every(a=>hav(a.lat,a.lng,Number(v.lat),Number(v.lng))<=a.radiusKm+1e-9))
      .map(v=>{const text=words([v.name,v.address,v.city,v.pincode].join(' '));const score=terms.filter(t=>text.some(w=>w===t||w.startsWith(t))).length;return {...v,score}})
      .filter(v=>v.score>0).sort((a,c)=>c.score-a.score||String(a.name).localeCompare(String(c.name))).slice(0,5)
      .map(v=>({name:String(v.name||''),address:String(v.address||''),city:String(v.city||''),pincode:String(v.pincode||''),lat:Number(v.lat),lng:Number(v.lng)}));
    }
   }
   return json({ok:true,areas,suggestions});
  }
  if(action==='find_delivery_locality'||action==='confirm_delivery_locality'){
   const address=String(b.address||'').trim();
   if(address.length<4||address.length>220||!/[\p{L}\p{N}]/u.test(address))return json({error:'invalid_delivery_address'},400);
   if(action==='confirm_delivery_locality'){
    if(b.confirmed!==true)return json({error:'locality_confirmation_required'},400);
    const selected=await verifyAddress(service+'|locality-selection-v1',String(b.selection||''),memberId,address);
    if(!selected||selected.purpose!=='delivery_locality_candidate'||selected.precision!=='area')return json({error:'invalid_locality_selection'},400);
    const exp=Date.now()+3600000,label=String(selected.label||'Locality estimate').slice(0,220);
    const proof=await signAddress(service,{member:memberId,hash:await sha(address),lat:selected.lat,lng:selected.lng,precision:'area',label,areaKind:selected.areaKind,exp});
    return json({ok:true,proof,lat:selected.lat,lng:selected.lng,precision:'area',label,expiresAt:exp});
   }
   const locality=String(b.locality||'').trim(),context=String(b.context||'').trim();
   if(locality.length<3||locality.length>80||context.length>100||!/[\p{L}\p{N}]/u.test(locality))return json({error:'invalid_locality'},400);
   const norm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
   const find=async(target:string,ctx:string,level:string)=>{
    try{
     const q=[target,ctx,'India'].filter(Boolean).join(', ');
     const response=await fetch(url+'/functions/v1/location-search-live',{method:'POST',headers:{'Content-Type':'application/json',apikey:service},body:JSON.stringify({q,nearby:false}),signal:AbortSignal.timeout(15000)});
     if(!response.ok)return [];
     const data:any=await response.json(),rows=(Array.isArray(data.results)?data.results:[]).filter((x:any)=>localityCandidateMatches(x,target,ctx));
     return rows.map((x:any)=>({...x,level}));
    }catch(_){return []}
   };
   let rows=await find(locality,context,'locality');
   if(!rows.length&&context){
    const broader=context.replace(/\b[1-9]\d{5}\b/g,'').replace(/[,\s]+$/g,'').trim()||((context.match(/\b[1-9]\d{5}\b/)||[])[0]||'');
    if(broader&&norm(broader)!==norm(locality))rows=await find(broader,'','town_or_postal_area');
   }
   const seen=new Set<string>(),candidates:any[]=[];
   for(const x of rows){
    const lat=Number(x.lat),lng=Number(x.lon),key=lat.toFixed(3)+','+lng.toFixed(3);if(seen.has(key))continue;seen.add(key);
    const label=[String(x.label||''),String(x.detail||'')].filter(Boolean).join(' · ').slice(0,220),areaKind=String(x.kind||'');
    const selection=await signAddress(service+'|locality-selection-v1',{member:memberId,hash:await sha(address),lat,lng,precision:'area',purpose:'delivery_locality_candidate',label,areaKind,exp:Date.now()+600000});
    candidates.push({label,lat,lng,areaKind,level:x.level,selection});if(candidates.length===5)break;
   }
   return json({ok:true,candidates});
  }
  if(action==='confirm_pinned_delivery_address'||action==='resolve_geocoded_delivery_address'){
   const address=String(b.address||'').trim(),lat=Number(b.lat),lng=Number(b.lng);
   if(address.length<4||address.length>220||!/[\p{L}\p{N}]/u.test(address)||(action==='confirm_pinned_delivery_address'&&b.confirmed!==true)||b.lat==null||b.lng==null||!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>85||Math.abs(lng)>180||(lat===0&&lng===0))return json({error:'invalid_delivery_pin'},400);
   const precision=action==='confirm_pinned_delivery_address'?'pin':'geocoded',exp=Date.now()+60*60*1000,proof=await signAddress(service,{member:memberId,hash:await sha(address),lat,lng,precision,exp});
   return json({ok:true,proof,lat,lng,label:precision==='pin'?'Confirmed delivery pin':String(b.label||'Located delivery address').slice(0,220),expiresAt:exp,precision});
  }

  if(action==='confirm_delivery_address'||action==='resolve_delivery_address'){
   const address=String(b.address||'').trim(),automatic=action==='resolve_delivery_address',lat=Number(b.lat),lng=Number(b.lng);
   if(address.length<4||address.length>220||(!automatic&&(b.lat==null||b.lng==null||!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)))return json({error:'invalid_delivery_address'},400);
   const lookup=async(q:string):Promise<any[]>=>{
    const response=await fetch(url+'/functions/v1/location-search-live',{method:'POST',headers:{'Content-Type':'application/json',apikey:service},body:JSON.stringify({q,nearby:false}),signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('address_search_unavailable');
    const result:any=await response.json();
    return (Array.isArray(result.results)?result.results:[]).filter((x:any)=>finite(x.lat)&&finite(x.lon)&&Math.abs(Number(x.lat))<=90&&Math.abs(Number(x.lon))<=180);
   };
   const matches=await lookup(address);
   let match:any,precision='address';
   if(automatic){
    const words=(s:string)=>s.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu)||[];
    const ignore=new Set(['india','in','near','house','flat','the','no','of','and','road','rd','street','st','district']);
    const terms=[...new Set(words(address).filter(w=>w.length>=2&&!ignore.has(w)))];
    const ranked=matches.map((x:any)=>{
     const tokens=new Set(words(String(x.label||'')+' '+String(x.detail||'')));
     return {...x,score:terms.length?terms.filter(w=>tokens.has(w)).length/terms.length:0};
    }).sort((a:any,c:any)=>c.score-a.score);
    const top=ranked[0],pin=address.match(/\b[1-9]\d{5}\b/),topWords=new Set(words(String(top?.label||'')+' '+String(top?.detail||'')));
    const clear=!!top&&terms.length>=3&&top.score>=0.8&&(!pin||topWords.has(pin[0]))&&!/^(place:)?(country|state|county|city|town|village)$/.test(String(top.kind||'').toLowerCase());
    const competing=clear&&ranked.some((x:any)=>x!==top&&x.score>=top.score-0.08&&hav(Number(top.lat),Number(top.lon),Number(x.lat),Number(x.lon))>0.25);
    if(clear&&!competing)match=top;
    if(!match&&pin){
     // A town and PIN can provide an explicitly approximate area estimate when a landmark is unmapped.
     const before=address.slice(0,pin.index).replace(/[,\s]+$/g,'');
     const city=(before.match(/([\p{L}]{4,})$/u)||[])[1]?.toLowerCase();
     if(city&&!['school','ward','road','street','near','india'].includes(city)){
      const areaRows=await lookup(city+' India');
      const areas=areaRows.filter((x:any)=>{
       const tokens=new Set(words(String(x.label||'')+' '+String(x.detail||'')));
       const otherPins=[...tokens].filter(w=>/^[1-9]\d{5}$/.test(w));
       return tokens.has(city)&&(!otherPins.length||otherPins.includes(pin[0]))&&/^(place:)?(city|town|village|municipality)$/.test(String(x.kind||'').toLowerCase());
      });
      const first=areas[0];
      if(first&&!areas.some((x:any)=>hav(Number(first.lat),Number(first.lon),Number(x.lat),Number(x.lon))>3)){
       match=first;precision='area';
      }
     }
    }
    if(!match)return json({ok:true,needsChoice:true,reason:matches.length?'address_ambiguous':'address_not_found',results:ranked.slice(0,8).map((x:any)=>({lat:x.lat,lon:x.lon,label:x.label,detail:x.detail}))});
   }else{
    const candidates=matches.map((x:any)=>({...x,km:hav(lat,lng,Number(x.lat),Number(x.lon))})).sort((a:any,c:any)=>a.km-c.km);
    match=candidates[0];if(!match||match.km>0.1)return json({error:'address_match_changed'},409);
    if(/^(place:)?(country|state|county|city|town|village)$/.test(String(match.kind||'').toLowerCase()))precision='area';
   }
   const exp=Date.now()+60*60*1000,proof=await signAddress(service,{member:memberId,hash:await sha(address),lat:Number(match.lat),lng:Number(match.lon),precision,exp});
   return json({ok:true,proof,lat:Number(match.lat),lng:Number(match.lon),label:String(match.label||address),expiresAt:exp,automatic,precision});
  }
  if(action==='invoice_profile'){
   return json({ok:true,profile:await invoiceProfile(sb,memberId)});
  }
  if(action==='create'||action==='quote'){
   const parentTxId=String(b.parentTxId||'').trim(),name=String(b.customerName||'').trim(),mobile=digits(b.customerMobile),email=String(b.customerEmail||'').trim().toLowerCase(),address=String(b.deliveryAddress||'').trim(),groups=Array.isArray(b.groups)?b.groups:[],trackingToken=String(b.trackingToken||'').trim();
   if(!groups.length||(action!=='quote'&&(parentTxId.length<2||name.length<2||mobile.length<10||trackingToken.length<32)))return json({error:'invalid_master_order'},400);
   let deliveryLocationPrecision='address',deliveryLocationLabel='';
   const needsAddressProof=groups.some((g:any)=>(Array.isArray(g.items)?g.items:[]).some((i:any)=>!!i.sku)&&normalizeType(g.marketType)!=='digital');
   if(needsAddressProof){
    const verified=await verifyAddress(service,String(b.deliveryAddressProof||''),memberId,address);
    if(!verified)return json({error:'delivery_address_confirmation_required'},400);
    b.dropLat=verified.lat;b.dropLng=verified.lng;deliveryLocationPrecision=String(verified.precision||'address');deliveryLocationLabel=String(verified.label||'');
   }
   const {data:existing}=action==='quote'?{data:null}:await sb.from('marketplace_master_orders_live').select('*').eq('parent_tx_id',parentTxId).eq('customer_member_id',memberId).maybeSingle();if(existing){
    if(existing.customer_token_hash!==await sha(trackingToken))return json({error:'order_reference_mismatch'},409);
    if(/expired|cancelled|refunded/i.test(String(existing.status||'')))return json({error:'order_expired_start_new_checkout'},409);
    const {data:children,error:ce}=await sb.from('marketplace_orders_live').select('id,vendor_id,market_type,status,vendor_status,delivery_fee,collect_amount,delivery_group_id').eq('master_order_id',existing.id).order('child_sequence');if(ce)throw ce;
    const {customer_token_hash,...safeMaster}=existing;
    return json({ok:true,existing:true,masterOrderId:existing.id,trackingToken,master:safeMaster,children:(children||[]).map((x:any)=>({orderId:x.id,vendorId:x.vendor_id,marketType:x.market_type,deliveryGroupId:x.delivery_group_id,deliveryFee:x.delivery_fee,total:x.collect_amount})),pricing:{productSubtotal:existing.product_subtotal,deliveryFee:existing.delivery_fee,taxAmount:existing.tax_amount,total:existing.total_amount},paymentPending:existing.payment_status==='Pending'});
   }
   const recipientInput=b.invoiceRecipient||{mode:'self',name,mobile,email};
   const profile=action==='quote'||recipientInput.mode==='other'?{}:await invoiceProfile(sb,memberId);
   const recipient=action==='quote'?{}:invoiceRecipient(recipientInput,profile);
   if(!recipient)return json({error:'valid_invoice_customer_details_required'},400);
   const physical=groups.some((g:any)=>String(g.marketType||'')!=='digital');if(physical&&((action!=='quote'&&address.length<4)||!finite(b.dropLat)||!finite(b.dropLng)))return json({error:!finite(b.dropLat)||!finite(b.dropLng)?'customer_location_required':'delivery_address_required'},400);
   const groupKeys=groups.map((g:any)=>String(g.vendorId||'').trim()+'|'+normalizeType(g.marketType||''));if(groupKeys.some((x:string)=>x.startsWith('|'))||new Set(groupKeys).size!==groups.length)return json({error:'one_group_per_vendor_category_required'},400);const ids=[...new Set(groups.map((g:any)=>String(g.vendorId||'').trim()).filter(Boolean))];
   const {data:vendors,error:ve}=await sb.from('marketplace_vendors_live').select('*').in('id',ids).eq('owner_approval','Approved').eq('active',true).eq('operational_hold',false).in('agreement_status',['Fully Signed','Owner Override Approved']);if(ve)throw ve;if((vendors||[]).length!==ids.length)return json({error:'one_or_more_vendors_not_live'},409);const vmap=new Map((vendors||[]).map((v:any)=>[String(v.id),v]));
   const blockedMedicines=(vendors||[]).filter((v:any)=>v.type==='medicine'&&v.profile_meta?.compliance_status!=='approved').map((v:any)=>({vendorId:v.id,name:v.name}));
   if(blockedMedicines.length)return json({error:'medicine_vendor_compliance_pending',blockedVendors:blockedMedicines},409);
   const [{data:srow},{data:rrow}]=await Promise.all([sb.from('app_settings').select('value').eq('key','marketplace_delivery_rules').maybeSingle(),sb.from('app_settings').select('value').eq('key','marketplace_service_radius_km').maybeSingle()]);const dcfg:any=srow?.value||{free_km:5,non_grocery:{free_threshold:250,rate_per_km:10},grocery:{free_threshold:1000,rate_per_km:15}},rcfg:any={grocery_km:15,restaurant_km:15,medicine_km:15,electronics_km:15,...(rrow?.value||{})};
   const now=new Date().toISOString(),masterId=id('DBM'),tokenHash=await sha(trackingToken),taxPct=Math.max(0,Math.min(30,Number(b.taxPercent||0))),prepared:any[]=[],reservationKeys:string[]=[];let masterSubtotal=0,masterDelivery=0,masterTax=0;
   let seq=0;
   for(const g of groups){seq++;const vendorId=String(g.vendorId||'').trim(),v:any=vmap.get(vendorId),type=String(g.marketType||v?.type||'grocery').trim();if(!v)return json({error:'vendor_not_live',vendorId},409);if(!approvedTypes(v).includes(normalizeType(type)))return json({error:'vendor_category_mismatch',vendorId},409);const raw=Array.isArray(g.items)?g.items:[];if(!raw.length)return json({error:'vendor_items_required',vendorId},400);const rawItems=raw.map((i:any)=>({id:String(i?.id||'').trim(),sku:String(i?.sku||'').trim(),qty:Math.max(1,Math.floor(Number(i?.qty||1)))}));if(rawItems.some((i:any)=>!i.id&&!i.sku))return json({error:'catalog_item_required',vendorId},400);const normalizedMap=new Map<string,any>();for(const i of rawItems){const key=i.sku?'sku:'+i.sku:'id:'+i.id,old=normalizedMap.get(key);if(old)old.qty+=i.qty;else normalizedMap.set(key,{...i,id:i.id||i.sku})}const normalized=[...normalizedMap.values()];const pids=[...new Set(normalized.filter((i:any)=>!i.sku).map((i:any)=>i.id))];let catalog:any[]=[];if(pids.length){const {data,error:ce}=await sb.from('marketplace_catalog_live').select('*').eq('vendor_id',vendorId).in('id',pids).eq('active',true);if(ce)throw ce;catalog=data||[]}const cmap=new Map(catalog.map((p:any)=>[String(p.id),p]));if(normalized.some((i:any)=>!i.sku&&!cmap.has(i.id)))return json({error:'catalog_item_unavailable',vendorId},409);const {data:promos,error:pe}=await sb.from('marketplace_vendor_promotions_live').select('*').eq('vendor_id',vendorId).eq('active',true).lte('start_at',now).gte('end_at',now);if(pe)throw pe;const eligible=(promos||[]).filter((p:any)=>p.usage_limit==null||Number(p.usage_count||0)<Number(p.usage_limit));let subtotal=0;const priced:any[]=[];for(const i of normalized){if(i.sku){const result=await loadVendorMasterOffer(sb,vendorId,i.sku);if(!result)return json({error:'offer_unavailable',vendorId,sku:i.sku},409);if(normalizeType(result.master.category)!==normalizeType(type))return json({error:'vendor_category_mismatch',vendorId,sku:i.sku},409);const unit=roundMoney(Number(result.offer.price_inclusive_gst||0));if(!Number.isFinite(unit)||unit<=0)return json({error:'offer_unavailable',vendorId,sku:i.sku},409);if(i.qty>Number(result.offer.stock||0))return json({error:'insufficient_stock',vendorId,sku:i.sku},409);subtotal+=unit*i.qty;priced.push({id:i.sku,sku:i.sku,name:[result.master.brand,result.master.product_title,result.master.variant_pack].filter(Boolean).join(' '),qty:i.qty,price:unit,basePrice:roundMoney(Number(result.offer.mrp||result.master.mrp_inr||unit)),productOfferPercent:0,campaignId:null,campaignTitle:null,campaignType:null,campaignDiscountValue:0,masterProductId:result.offer.master_product_id,offerProductId:result.offer.id})}else{const p:any=cmap.get(i.id);if(i.qty>Number(p.stock||0))return json({error:'insufficient_stock',vendorId,productId:p.id},409);const base=Number(p.price||0),regularPct=clampPct(p.offer_percent),regular=productOfferPrice(base,p),applicable=eligible.filter((x:any)=>x.applies_to_all||(Array.isArray(x.product_ids)&&x.product_ids.includes(p.id)));let best:any=null,bestPrice=regular;for(const x of applicable){const ep=campaignPrice(base,x);if(ep<bestPrice-.005){best=x;bestPrice=ep}}const unit=roundMoney(bestPrice);subtotal+=unit*i.qty;priced.push({id:p.id,name:p.name,qty:i.qty,price:unit,basePrice:roundMoney(base),productOfferPercent:regularPct,campaignId:best?.id||null,campaignTitle:best?.title||null,campaignType:best?.promotion_type||null,campaignDiscountValue:best?Number(best.discount_value):0})}}subtotal=roundMoney(subtotal);subtotal=roundMoney(subtotal);let distance=0,delivery={threshold:0,rate:0,freeKm:0,qualifies:true,chargeableKm:0,fee:0},serviceRadius:number|null=null;if(type!=='digital'){if(!finite(v.lat)||!finite(v.lng))return json({error:'vendor_location_missing',vendorId},409);distance=hav(Number(v.lat),Number(v.lng),Number(b.dropLat),Number(b.dropLng));serviceRadius=radiusFor(type,rcfg);if(serviceRadius!==null&&distance>serviceRadius+1e-9)return json({error:'outside_service_radius',vendorId,marketType:type,distanceKm:Math.ceil(distance*1000)/1000,serviceRadiusKm:serviceRadius},409);delivery=deliveryCalc(dcfg,type,subtotal,distance)}const tax=roundMoney(subtotal*taxPct/100),total=roundMoney(subtotal+tax+delivery.fee),orderId=id('MKO'),groupId=type==='digital'?null:id('DG');masterSubtotal+=subtotal;masterDelivery+=delivery.fee;masterTax+=tax;prepared.push({v,type,priced,subtotal,tax,total,distance,delivery,serviceRadius,orderId,groupId,seq})}
   masterSubtotal=roundMoney(masterSubtotal);masterDelivery=roundMoney(masterDelivery);masterTax=roundMoney(masterTax);const masterTotal=roundMoney(masterSubtotal+masterDelivery+masterTax);if(action==='quote')return json({ok:true,deliveryDistances:prepared.filter(x=>x.type!=='digital').map(x=>({vendorId:String(x.v.id),marketType:x.type,distanceKm:Number(x.distance.toFixed(2))})),pricing:{productSubtotal:masterSubtotal,deliveryFee:masterDelivery,taxAmount:masterTax,total:masterTotal}});const payMethod=String(b.paymentMethod||'Pay after Delivery'),prepaid=/payu|online/i.test(payMethod),masterStatus=prepaid?'Payment Pending':'Awaiting Vendor Confirmation';
   if(b.expectedTotal!=null&&Math.abs(Number(b.expectedTotal)-masterTotal)>0.005)return json({error:'price_changed',pricing:{productSubtotal:masterSubtotal,deliveryFee:masterDelivery,taxAmount:masterTax,total:masterTotal}},409);
   for(const group of prepared){const vendorId=String(group.v.id);for(const item of group.priced){if(!item.sku)continue;const reservationKey=await uuidFromHash(parentTxId+'|'+vendorId+'|'+item.sku);const {data:reservation,error:reserveError}=await sb.rpc('dbest_reserve_checkout_offer',{p_member:memberId,p_key:reservationKey,p_vendor:vendorId,p_sku:item.sku,p_qty:item.qty});if(reserveError)return json({error:String(reserveError.message||'reservation_failed').includes('insufficient_stock')?'insufficient_stock':'offer_reservation_failed',vendorId,sku:item.sku},409);if(reservation?.status!=='reserved'&&reservation?.status!=='confirmed')return json({error:'offer_reservation_expired_start_new_checkout',vendorId,sku:item.sku},409);item.reservationKey=reservationKey;item.offerOrderId=reservation?.orderId||null;reservationKeys.push(reservationKey)}}
   const masterRow:any={id:masterId,parent_tx_id:parentTxId,customer_member_id:memberId,customer_name:name,customer_mobile:mobile,customer_email:email||null,delivery_address:physical?address:null,drop_lat:physical?Number(b.dropLat):null,drop_lng:physical?Number(b.dropLng):null,product_subtotal:masterSubtotal,delivery_fee:masterDelivery,tax_amount:masterTax,total_amount:masterTotal,payment_method:payMethod,payment_status:prepaid?'Pending':'Pay after Delivery',status:masterStatus,child_order_count:prepared.length,customer_token_hash:tokenHash,order_summary:{invoiceRecipient:recipient,deliveryLocationPrecision,deliveryLocationLabel,requiresAreaReview:deliveryLocationPrecision==='area',categories:[...new Set(prepared.map(x=>x.type))],vendorCount:prepared.length,deliveryMode:'separate-per-vendor',smartBatchingEligible:true,reservationKeys},created_at:now,updated_at:now};
   const {error:me}=await sb.from('marketplace_master_orders_live').insert(masterRow);if(me)throw me;
   const childRows=prepared.map((x:any)=>({id:x.orderId,parent_tx_id:parentTxId,master_order_id:masterId,delivery_group_id:x.groupId,child_sequence:x.seq,vendor_id:x.v.id,market_type:x.type,customer_member_id:memberId,customer_name:name,customer_mobile:mobile,customer_email:email||null,delivery_address:x.type==='digital'?'Digital delivery':address,drop_lat:x.type==='digital'?null:Number(b.dropLat),drop_lng:x.type==='digital'?null:Number(b.dropLng),pickup_lat:finite(x.v.lat)?Number(x.v.lat):null,pickup_lng:finite(x.v.lng)?Number(x.v.lng):null,items:x.priced,order_value:x.total,collect_amount:x.total,payment_method:payMethod,payment_status:prepaid?'Pending':'Pending',status:prepaid?'Payment Pending':'Order Placed',vendor_status:prepaid?'Payment Pending':'New Order',customer_token_hash:tokenHash,delivery_distance_km:x.type==='digital'?0:Number(x.distance.toFixed(2)),delivery_fee:x.delivery.fee,delivery_rule:{marketType:x.type,freeKm:x.delivery.freeKm,freeThreshold:x.delivery.threshold,ratePerKm:x.delivery.rate,qualifiedForFreeZone:x.delivery.qualifies,chargeableKm:x.delivery.chargeableKm,distanceMethod:'haversine_estimate',deliveryLocationPrecision,deliveryLocationLabel,requiresAreaReview:deliveryLocationPrecision==='area',serverCalculated:true,serviceRadiusKm:x.serviceRadius??null,masterOrderId:masterId},created_at:now,updated_at:now}));
   const {error:ie}=await sb.from('marketplace_orders_live').insert(childRows);if(ie){await sb.from('marketplace_master_orders_live').delete().eq('id',masterId);throw ie}
   if(!prepaid&&reservationKeys.length){const {error:confirmError}=await sb.rpc('dbest_confirm_delivery_offer_reservations',{p_member:memberId,p_master:masterId,p_keys:reservationKeys});if(confirmError){await sb.from('marketplace_orders_live').delete().eq('master_order_id',masterId);await sb.from('marketplace_master_orders_live').delete().eq('id',masterId);throw confirmError;}}
   const dg=prepared.filter((x:any)=>x.groupId).map((x:any)=>({id:x.groupId,master_order_id:masterId,mode:'separate',status:prepaid?'Payment Pending':'Waiting for Vendor',child_order_ids:[x.orderId],pickup_count:1,delivery_fee:x.delivery.fee,estimated_route_km:Number(x.distance.toFixed(2)),route_meta:{vendorId:x.v.id,vendorName:x.v.name,marketType:x.type,phase:1,separateDispatch:true},created_at:now,updated_at:now}));if(dg.length){const {error:de}=await sb.from('marketplace_delivery_groups_live').insert(dg);if(de)console.error('delivery group insert',de)}
   const notified:any[]=[];
   if(!prepaid){let key:any=null;try{const r=await sb.rpc('get_dbest_secret',{p_name:'dbest_resend_api_key'});key=r.data||null}catch(_){}for(const x of prepared){let sent=false,emailError:string|null=null;if(x.v.email&&String(x.v.email).includes('@')&&key){try{const lines=x.priced.map((i:any)=>`${i.name} × ${i.qty} — ₹${roundMoney(i.price*i.qty)}`).join('; '),r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({from:'DBest Marketplace <no-reply@dbest4u.com>',to:[String(x.v.email).trim().toLowerCase()],subject:`New DBest Order ${x.orderId} • Master ${masterId}`,text:`New DBest Marketplace child order ${x.orderId} under master order ${masterId}. Customer: ${name}. Delivery: ${address}. Items: ${lines}. Child total: ₹${x.total}. Please Accept → Prepare → Ready for Pickup. Each Vendor child order is dispatched independently in Phase 1.`})});sent=r.ok;if(!r.ok)emailError='vendor_email_failed'}catch(_){emailError='vendor_email_failed'}}else emailError=x.v.email?'email_service_unavailable':'vendor_email_missing';await sb.from('marketplace_orders_live').update({vendor_notified_at:sent?new Date().toISOString():null,vendor_status:sent?'Vendor Notified':'New Order',status:sent?'Vendor Notified / Awaiting Confirmation':'Order Placed / Vendor Notification Pending',updated_at:new Date().toISOString()}).eq('id',x.orderId);voiceAlert(x.orderId);notified.push({orderId:x.orderId,vendorId:x.v.id,vendorName:x.v.name,sent,emailError,voiceAlertQueued:true})}}
   return json({ok:true,masterOrderId:masterId,trackingToken,master:{...masterRow,customer_token_hash:undefined},children:prepared.map((x:any)=>({orderId:x.orderId,vendorId:x.v.id,vendorName:x.v.name,marketType:x.type,deliveryGroupId:x.groupId,subtotal:x.subtotal,tax:x.tax,deliveryFee:x.delivery.fee,total:x.total,distanceKm:x.type==='digital'?0:Number(x.distance.toFixed(2))})),vendorNotifications:notified,pricing:{productSubtotal:masterSubtotal,deliveryFee:masterDelivery,taxAmount:masterTax,total:masterTotal},paymentPending:prepaid});
  }

  if(action==='status'){
   const masterId=String(b.masterOrderId||'').trim(),trackingToken=String(b.trackingToken||'').trim();if(!masterId||trackingToken.length<32)return json({error:'master_tracking_required'},401);const {data:m}=await sb.from('marketplace_master_orders_live').select('*').eq('id',masterId).eq('customer_member_id',memberId).eq('customer_token_hash',await sha(trackingToken)).maybeSingle();if(!m)return json({error:'master_order_not_found'},404);const {data:children}=await sb.from('marketplace_orders_live').select('*').eq('master_order_id',masterId).order('child_sequence');const vids=[...new Set((children||[]).map((x:any)=>x.vendor_id))];const {data:vendors}=vids.length?await sb.from('marketplace_vendors_live').select('id,name,type,mobile,city').in('id',vids):{data:[] as any[]};const vmap=Object.fromEntries((vendors||[]).map((v:any)=>[v.id,v]));const jobs=(children||[]).filter((x:any)=>x.vaahak_job_id).map((x:any)=>x.vaahak_job_id);const {data:vjobs}=jobs.length?await sb.from('vaahak_jobs_live').select('id,status,assigned_partner_id,driver_lat,driver_lng,location_updated_at,accepted_at,started_at,completed_at').in('id',jobs):{data:[] as any[]};const jmap=Object.fromEntries((vjobs||[]).map((j:any)=>[j.id,j]));const pids=[...new Set((vjobs||[]).map((j:any)=>j.assigned_partner_id).filter(Boolean))];const {data:partners}=pids.length?await sb.from('vaahak_partners_live').select('id,name,mobile,vehicle,vehicle_no,rating').in('id',pids):{data:[] as any[]};const pmap=Object.fromEntries((partners||[]).map((p:any)=>[p.id,p]));const safeChildren=(children||[]).map((x:any)=>{const {customer_token_hash,...safe}=x;const job=jmap[x.vaahak_job_id]||null;return {...safe,vendor:vmap[x.vendor_id]||null,vaahakJob:job,vaahak:job?.assigned_partner_id?pmap[job.assigned_partner_id]||null:null}});const {customer_token_hash,...safeMaster}=m;return json({ok:true,master:safeMaster,children:safeChildren});
  }

  if(action==='member_list'){
   const {data:masters}=await sb.from('marketplace_master_orders_live').select('id,parent_tx_id,product_subtotal,delivery_fee,tax_amount,total_amount,payment_method,payment_status,status,child_order_count,completed_child_count,cancelled_child_count,order_summary,created_at,updated_at').eq('customer_member_id',memberId).order('created_at',{ascending:false}).limit(50);return json({ok:true,masters:masters||[]});
  }
  return json({error:'unknown_action'},400);
 }catch(e){const msg=String((e as any)?.message||e);if(msg.startsWith('insufficient_stock:')){const [,vendorId,itemId]=msg.split(':');return json({error:'insufficient_stock',vendorId,itemId},409)}if(msg==='medicine_vendor_compliance_pending')return json({error:msg},409);console.error(e);return json({error:'checkout_failed'},500)}
});