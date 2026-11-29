// Synthetic cart only; never creates an order or initiates payment.
export function prepareFixtureCart(discovery, selections) {
 if(discovery?.mode!=="synthetic-fixture"||discovery.orderable!==false||!Array.isArray(discovery.results)||!Array.isArray(selections)||!selections.length||selections.length>10)throw new Error("invalid_cart");
 const seen=new Set();
 const items=selections.map(s=>{
 const key=JSON.stringify([s.vendor_id,s.id]);
 if(seen.has(key))throw new Error("duplicate_selection");seen.add(key);
 const p=discovery.results.find(p=>p.id===s.id&&p.vendor_id===s.vendor_id);
 if(!p||!Number.isSafeInteger(s.quantity)||s.quantity<1||s.quantity>p.stock||!Number.isFinite(p.price)||p.price<0)throw new Error("invalid_selection");
 return {id:p.id,vendor_id:p.vendor_id,name:p.name,quantity:s.quantity,subtotal_paise:Math.round(p.price*100)*s.quantity};
 });
 return {mode:"synthetic-fixture",orderable:false,paymentEnabled:false,items,subtotal_paise:items.reduce((n,p)=>n+p.subtotal_paise,0),deliveryFee:null,finalTotal:null};
}
