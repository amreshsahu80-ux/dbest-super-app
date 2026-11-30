// Read-only preview adapter. Uses the existing public catalogue service, never order APIs.
function endpointConfig(endpoint){
 let url;try{url=new URL(endpoint)}catch{throw Error("catalogue_not_configured")}
 if(url.protocol!=="https:"||!/^[-a-z0-9]+\.supabase\.co$/i.test(url.hostname)||!url.pathname.endsWith("/functions/v1/marketplace-local-catalog-live"))throw Error("catalogue_not_configured");
 return {url:url.href,origin:url.origin};
}
export async function discoverLivePreview({query,lat,lng,marketType,sort="distance",vendor},key,request=fetch,endpoint=process.env.DBEST_CATALOGUE_FUNCTION_URL){
 if(typeof query!=="string"||!query.trim()||query.length>120||!["electronics","medicine","grocery","restaurant","all"].includes(marketType)||!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)throw Error("invalid_search");
 if(!["distance","price"].includes(sort)|| (vendor!==undefined&&(typeof vendor!=="string"||!vendor.trim()||vendor.length>120)))throw Error("invalid_ranking");
 if(!key)throw Error("catalogue_not_configured");const config=endpointConfig(endpoint);
 const r=await request(config.url,{method:"POST",headers:{"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key},body:JSON.stringify({action:"public_catalog",marketType:marketType==="all"?"":marketType,customerLat:lat,customerLng:lng}),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("catalogue_unavailable");
 const d=await r.json();if(d.ok!==true||!Array.isArray(d.products)||!Array.isArray(d.vendors))throw Error("catalogue_unavailable");
 const categories=["electronics","medicine","grocery","restaurant"];
 const vendors=new Map(d.vendors.filter(v=>(!vendor||String(v.name).trim().toLowerCase()===vendor.trim().toLowerCase())&&categories.includes(v.type)&&(marketType==="all"||v.type===marketType)&&Number.isFinite(v.distance_km)).map(v=>[v.id,v]));
 const words=query.trim().toLowerCase().split(/\s+/);
 const results=d.products.filter(p=>vendors.has(p.vendor_id)&&p.active===true&&Number(p.stock)>0&&Number.isFinite(Number(p.price))&&Number(p.price)>0&&words.every(w=>String(p.name).toLowerCase().includes(w))).map(p=>({id:p.id,name:p.name,vendor_id:p.vendor_id,vendor_name:vendors.get(p.vendor_id).name,price:Number(p.price),mrp:Number(p.mrp)>0?Number(p.mrp):null,base_price:Number(p.base_price),effective_offer_percent:Number(p.effective_offer_percent)||0,stock:Number(p.stock),distance_km:vendors.get(p.vendor_id).distance_km,image_url:typeof p.image_url==="string"&&p.image_url.startsWith(config.origin+"/storage/v1/object/public/dbest-catalogue-public/")?p.image_url:null,market_type:vendors.get(p.vendor_id).type}));
 results.sort((a,b)=>sort==="price"?a.price-b.price||a.distance_km-b.distance_km:a.distance_km-b.distance_km||a.price-b.price);
 return {mode:"live-read-only-preview",orderable:false,results:results.slice(0,30)};
}
