import {discoverLivePreview} from "./live-catalogue-preview.mjs";
export async function revalidateCart({items,lat,lng},key,request=fetch){
 if(!Array.isArray(items)||items.length<1||items.length>10)throw Error("invalid_cart");
 const seen=new Set(),lines=[];
 for(const x of items){
 if(!x||typeof x.id!=="string"||typeof x.vendor_id!=="string"||typeof x.name!=="string"||!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>100)throw Error("invalid_item");
 const id=JSON.stringify([x.vendor_id,x.id]);if(seen.has(id))throw Error("duplicate_item");seen.add(id);
 const d=await discoverLivePreview({query:x.name,marketType:x.market_type,lat,lng},key,request);
 const p=d.results.find(p=>p.id===x.id&&p.vendor_id===x.vendor_id);
 if(!p||p.stock<x.quantity)throw Error("item_unavailable");
 lines.push({...p,quantity:x.quantity,line_paise:Math.round(p.price*100)*x.quantity});
 }
 const groups=new Map();
 for(const p of lines){const k=JSON.stringify([p.vendor_id,p.market_type]);const g=groups.get(k)||{vendor_id:p.vendor_id,vendor_name:p.vendor_name,market_type:p.market_type,subtotal_paise:0,distance_km:p.distance_km};g.subtotal_paise+=p.line_paise;groups.set(k,g);}
 const estimates=Array.from(groups.values()).map(g=>{const distance=Number(g.distance_km);if(g.distance_km==null||!Number.isFinite(distance)||distance<0)throw Error("invalid_distance");const grocery=g.market_type==="grocery",threshold=grocery?100000:25000,rate=grocery?15:10;return {...g,delivery_estimate_paise:Math.round(Math.max(0,distance-(g.subtotal_paise>=threshold?5:0))*rate)*100};});
 const deliveryEstimatePaise=estimates.reduce((sum,g)=>sum+g.delivery_estimate_paise,0);
 return {deliveryEstimatePaise,deliveryEstimateBasis:"source-code-defaults-not-current-settings",vendorEstimates:estimates,checkoutBlocked:true,mode:"live-read-only-preview",orderable:false,paymentEnabled:false,items:lines,subtotal_paise:lines.reduce((s,x)=>s+x.line_paise,0),deliveryFee:null,finalTotal:null,prescriptionReviewPending:lines.some(x=>x.market_type==="medicine")};
}
