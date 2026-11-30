import {discoverLivePreview} from "./live-catalogue-preview.mjs";
export async function revalidateCart({items,lat,lng},key,request=fetch,{catalogueUrl=process.env.DBEST_CATALOGUE_FUNCTION_URL,deliveryRulesUrl=process.env.DBEST_DELIVERY_RULES_FUNCTION_URL}={}){
 if(!Array.isArray(items)||items.length<1||items.length>10)throw Error("invalid_cart");
 const seen=new Set(),lines=[];
 for(const x of items){
 if(!x||typeof x.id!=="string"||typeof x.vendor_id!=="string"||typeof x.name!=="string"||!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>100)throw Error("invalid_item");
 const id=JSON.stringify([x.vendor_id,x.id]);if(seen.has(id))throw Error("duplicate_item");seen.add(id);
 const d=await discoverLivePreview({query:x.name,marketType:x.market_type,lat,lng},key,request,catalogueUrl);
 const p=d.results.find(p=>p.id===x.id&&p.vendor_id===x.vendor_id);
 if(!p||p.stock<x.quantity)throw Error("item_unavailable");
 lines.push({...p,quantity:x.quantity,line_paise:Math.round(p.price*100)*x.quantity});
 }
 const groups=new Map();
 for(const p of lines){const k=JSON.stringify([p.vendor_id,p.market_type]);const g=groups.get(k)||{vendor_id:p.vendor_id,vendor_name:p.vendor_name,market_type:p.market_type,subtotal_paise:0,distance_km:p.distance_km};g.subtotal_paise+=p.line_paise;groups.set(k,g);}
 if(!deliveryRulesUrl)throw Error("delivery_rules_not_configured");
 const url=new URL(deliveryRulesUrl);if(url.protocol!=="https:"||!/^[-a-z0-9]+\.supabase\.co$/i.test(url.hostname)||!url.pathname.endsWith("/functions/v1/marketplace-delivery-rules"))throw Error("delivery_rules_not_configured");
 const quote=await request(url.href,{method:"POST",headers:{"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key},body:JSON.stringify({action:"quote",dropLat:lat,dropLng:lng,groups:Array.from(groups.values()).map(g=>({vendorId:g.vendor_id,marketType:g.market_type,subtotal:g.subtotal_paise/100}))}),signal:AbortSignal.timeout(10000)});
 if(!quote.ok)throw Error("delivery_quote_unavailable");const q=await quote.json();if(q.ok!==true||!Array.isArray(q.rows)||q.rows.length!==groups.size||!Number.isFinite(Number(q.totalDeliveryFee)))throw Error("delivery_quote_invalid");
 return {deliveryQuote:{total:Number(q.totalDeliveryFee),rows:q.rows,rules:q.rules,source:"marketplace-delivery-rules"},checkoutBlocked:true,mode:"live-read-only-preview",orderable:false,paymentEnabled:false,items:lines,subtotal_paise:lines.reduce((s,x)=>s+x.line_paise,0),deliveryFee:null,finalTotal:null,prescriptionReviewPending:lines.some(x=>x.market_type==="medicine")};
}
