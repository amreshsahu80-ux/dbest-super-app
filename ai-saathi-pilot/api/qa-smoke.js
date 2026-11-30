function reply(res,status,body){return res.status(status).json(body)}

module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(process.env.VERCEL_ENV!=="preview"||req.method!=="GET")return reply(res,404,{error:"unavailable"});
 const key=process.env.DBEST_PUBLIC_CATALOGUE_KEY,catalogueUrl=process.env.DBEST_CATALOGUE_FUNCTION_URL,deliveryUrl=process.env.DBEST_DELIVERY_RULES_FUNCTION_URL;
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
