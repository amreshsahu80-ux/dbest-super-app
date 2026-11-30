function reply(res,status,body){return res.status(status).json(body)}

module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(process.env.VERCEL_ENV!=="preview"||req.method!=="GET")return reply(res,404,{error:"unavailable"});
 let check=String(req.query?.check||"");if(!check&&req.url){try{check=new URL(req.url,"https://qa.invalid").searchParams.get("check")||""}catch(_){}}
 const key=process.env.DBEST_PUBLIC_CATALOGUE_KEY,catalogueUrl=process.env.DBEST_CATALOGUE_FUNCTION_URL,deliveryUrl=process.env.DBEST_DELIVERY_RULES_FUNCTION_URL;
 if(check==="auth"){
  try{
   const tokens=JSON.parse(process.env.DBEST_QA_ROLE_FIXTURE_TOKENS||"{}");if(!key||!process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL||!["customer","vendor","vaahak","partner","owner"].every(k=>typeof tokens[k]==="string"&&tokens[k].length>=16))return reply(res,503,{error:"qa_fixtures_not_configured"});
   const u=new URL(process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL);if(u.protocol!=="https:"||!/^[-a-z0-9]+\.supabase\.co$/i.test(u.hostname)||!u.pathname.endsWith("/functions/v1/ai-saathi-auth-context"))return reply(res,503,{error:"auth_service_not_configured"});
   const base={"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key},cases=[["customer","x-dbest-member-token","customer","catalogue_search"],["vendor","x-vendor-token","partner","own_vendor_orders"],["vaahak","x-vaahak-token","partner","own_delivery_jobs"],["partner","x-dbest-partner-token","partner","own_assigned_work"],["owner","x-dbest-owner-token","owner","owner_overview"]],results=[];
   for(const [name,header,role,capability] of cases){const h={...base,[header]:tokens[name]},r=await fetch(u.href,{method:"POST",headers:h,body:JSON.stringify({action:"context"}),signal:AbortSignal.timeout(8000),cache:"no-store"}),d=await r.json().catch(()=>({}));results.push({fixture:name,ok:r.ok&&d.ok===true&&d.role===role&&Array.isArray(d.capabilities)&&d.capabilities.includes(capability),role:d.role||null,error:d.error||null});}
   const spoof=await fetch(u.href,{method:"POST",headers:base,body:JSON.stringify({action:"context",role:"owner"}),signal:AbortSignal.timeout(8000),cache:"no-store"}),sd=await spoof.json().catch(()=>({}));results.push({fixture:"role-spoof-denied",ok:spoof.status===400&&sd.error==="invalid_request",status:spoof.status});
   const wrong=await fetch(u.href,{method:"POST",headers:{...base,"x-dbest-owner-token":tokens.customer},body:JSON.stringify({action:"context"}),signal:AbortSignal.timeout(8000),cache:"no-store"}),wd=await wrong.json().catch(()=>({}));results.push({fixture:"cross-role-token-denied",ok:wrong.status===401&&wd.error==="session_invalid",status:wrong.status});
   const ok=results.every(x=>x.ok);return reply(res,ok?200:502,{ok,mode:"isolated-preview-auth-read-only",results,productionDataUsed:false,orderWrites:false,paymentEnabled:false});
  }catch(_){return reply(res,502,{error:"qa_auth_smoke_failed"})}
 }
 if(check==="tracking"){
  try{const tokens=JSON.parse(process.env.DBEST_QA_ROLE_FIXTURE_TOKENS||"{}"),{customerOrderSummary}=await import("../lib/order-tracking.mjs"),result=await customerOrderSummary(tokens.customer,key,fetch,{orderId:"QA-SAATHI-ORDER-1"}),ok=result.orderId==="QA-SAATHI-ORDER-1"&&result.statusCode==="out_for_delivery"&&result.vendorName==="Saathi QA Electronics North";return reply(res,ok?200:502,{ok,mode:"isolated-preview-authenticated-read-only",result,orderWrites:false,paymentEnabled:false,productionDataUsed:false});}catch(_){return reply(res,502,{error:"qa_tracking_smoke_failed"})}
 }
 if(check==="order"){
  try{
   const tokens=JSON.parse(process.env.DBEST_QA_ROLE_FIXTURE_TOKENS||"{}"),baseUrl=process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL;
   if(!key||typeof tokens.customer!=="string"||tokens.customer.length<16||!baseUrl)return reply(res,503,{error:"qa_order_fixtures_not_configured"});
   const u=new URL(baseUrl);if(u.protocol!=="https:"||!/^[-a-z0-9]+\.supabase\.co$/i.test(u.hostname)||!u.pathname.endsWith("/functions/v1/ai-saathi-auth-context"))return reply(res,503,{error:"qa_order_service_not_configured"});
   u.pathname=u.pathname.replace(/ai-saathi-auth-context$/,"marketplace-master-order-live");
   const headers={"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key,"x-dbest-member-token":tokens.customer};
   const trackingToken="qa-saathi-order-tracking-token-20261130-fixed-fixture";
   const created=await fetch(u.href,{method:"POST",headers,body:JSON.stringify({action:"create",parentTxId:"QA-SAATHI-MULTI-ORDER-20261130",customerName:"AI Saathi QA Customer",customerMobile:"9000000001",deliveryAddress:"QA fixture location, Chakradharpur",dropLat:22.681,dropLng:85.623,paymentMethod:"Online (QA pending)",taxPercent:0,trackingToken,groups:[{vendorId:"qa-saathi-electronics-a",marketType:"electronics",items:[{id:"qa-saathi-phone-a",qty:1}]},{vendorId:"qa-saathi-electronics-b",marketType:"electronics",items:[{id:"qa-saathi-phone-b",qty:1}]}]}),signal:AbortSignal.timeout(15000),cache:"no-store"});
   const createdBody=await created.json().catch(()=>({}));if(!created.ok||createdBody.ok!==true||!createdBody.masterOrderId||!Array.isArray(createdBody.children))return reply(res,502,{error:"qa_order_creation_failed",upstreamStatus:created.status,upstreamError:createdBody.error||null});
   const status=await fetch(u.href,{method:"POST",headers,body:JSON.stringify({action:"status",masterOrderId:createdBody.masterOrderId,trackingToken}),signal:AbortSignal.timeout(15000),cache:"no-store"});
   const statusBody=await status.json().catch(()=>({})),children=Array.isArray(statusBody.children)?statusBody.children:[];
   const vendorCount=new Set(children.map(x=>String(x.vendor_id||""))).size,ok=status.ok&&statusBody.ok===true&&children.length===2&&vendorCount===2&&createdBody.paymentPending===true;
   return reply(res,ok?200:502,{ok,mode:"isolated-preview-multi-vendor-order-pending-payment",masterOrderId:createdBody.masterOrderId,childOrderCount:children.length,vendorCount,childStatuses:children.map(x=>({vendorId:x.vendor_id,status:x.status,vendorStatus:x.vendor_status})),pricing:createdBody.pricing,paymentPending:createdBody.paymentPending,actualPaymentCaptured:false,productionDataUsed:false});
  }catch(_){return reply(res,502,{error:"qa_order_smoke_failed"})}
 }
 if(check&&check!=="catalogue")return reply(res,400,{error:"invalid_smoke_check"});
 if(!key||!catalogueUrl||!deliveryUrl)return reply(res,503,{error:"qa_services_not_configured"});
 try{
  const cUrl=new URL(catalogueUrl),dUrl=new URL(deliveryUrl);
  const valid=u=>u.protocol==="https:"&&/^[-a-z0-9]+\.supabase\.co$/i.test(u.hostname);
  if(!valid(cUrl)||!valid(dUrl)||cUrl.origin!==dUrl.origin||!cUrl.pathname.endsWith("/functions/v1/marketplace-local-catalog-live")||!dUrl.pathname.endsWith("/functions/v1/marketplace-delivery-rules"))return reply(res,503,{error:"qa_services_not_configured"});
  const headers={"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key};
  const productsResponse=await fetch(cUrl.href,{method:"POST",headers,body:JSON.stringify({action:"public_catalog",marketType:"electronics",customerLat:22.681,customerLng:85.623}),signal:AbortSignal.timeout(10000),cache:"no-store"});
  if(!productsResponse.ok)return reply(res,502,{error:"catalogue_unavailable"});
  const catalogue=await productsResponse.json();
  if(catalogue.ok!==true||!Array.isArray(catalogue.products)||!Array.isArray(catalogue.vendors))return reply(res,502,{error:"catalogue_response_invalid"});
  const vendorById=new Map(catalogue.vendors.map(v=>[String(v.id),v]));
  const offers=catalogue.products.filter(p=>String(p.id).startsWith("qa-saathi-")&&String(p.vendor_id).startsWith("qa-saathi-")&&p.active===true&&Number(p.stock)>0&&Number.isFinite(Number(p.price))).map(p=>({id:p.id,name:p.name,vendorId:p.vendor_id,vendorName:vendorById.get(String(p.vendor_id))?.name||"QA vendor",price:Number(p.price),stock:Number(p.stock)})).sort((a,b)=>a.price-b.price);
  if(offers.length<2)return reply(res,409,{error:"synthetic_catalogue_fixtures_missing",offerCount:offers.length});
  const groups=offers.slice(0,2).map(p=>({vendorId:p.vendorId,marketType:"electronics",subtotal:p.price}));
  const quoteResponse=await fetch(dUrl.href,{method:"POST",headers,body:JSON.stringify({action:"quote",dropLat:22.681,dropLng:85.623,groups}),signal:AbortSignal.timeout(10000),cache:"no-store"});
  if(!quoteResponse.ok)return reply(res,502,{error:"delivery_quote_unavailable"});
  const quote=await quoteResponse.json();
  if(quote.ok!==true||!Array.isArray(quote.rows)||quote.rows.length!==groups.length||!Number.isFinite(Number(quote.totalDeliveryFee)))return reply(res,502,{error:"delivery_quote_invalid"});
  return reply(res,200,{ok:true,mode:"isolated-preview-read-only",catalogueOffers:offers,lowestPrice:offers[0].price,deliveryQuote:{total:Number(quote.totalDeliveryFee),rows:quote.rows,rules:quote.rules},orderWrites:false,paymentEnabled:false,productionDataUsed:false});
 }catch(_){return reply(res,502,{error:"qa_smoke_failed"})}
};
