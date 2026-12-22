const {tourReference}=require('./tour-reference');
require("regenerator-runtime/runtime");
const fs=require('fs');
const path=require('path');
const {PDFDocument,rgb}=require('pdf-lib');
const fontkit=require('@pdf-lib/fontkit');
const assets=path.join(__dirname,'assets');
const fontFiles={
  latin:'NotoSans-Regular.ttf',dev:'NotoSansDevanagari-Regular.ttf',
  bn:'NotoSansBengali-Regular.ttf',or:'NotoSansOriya-Regular.ttf',
  te:'NotoSansTelugu-Regular.ttf',ta:'NotoSansTamil-Regular.ttf'
};
function script(c){
 const n=c.codePointAt(0);
 return n>=0x900&&n<=0x97f?'dev':n>=0x980&&n<=0x9ff?'bn':n>=0xb00&&n<=0xb7f?'or':
  n>=0xb80&&n<=0xbff?'ta':n>=0xc00&&n<=0xc7f?'te':'latin';
}
const rupees=n=>'INR '+Number(n||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
function date(v){
 if(!v)return '—';
 const d=new Date(v);return Number.isNaN(+d)?String(v):d.toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'});
}
function sections(kind,d){
 if(kind==='tour'){
  const t=d.itinerary||{};
  return {title:'Tour Cab booking invoice',ref:d.bookingReference||tourReference(d.bookingId),rows:[
   ['Issued',date(d.issuedAt)],['Vehicle',d.vehicle],
   ['Pickup',t.pickup?.label],['Destination',t.destination?.label],
   ...(t.stops||[]).map(p=>['Via',p.label]),['Pickup time',t.start],['Drop time',t.end],
   ['Passengers',t.passengers],['Status',String(d.status||'').replaceAll('_',' ')],
   ['Payment status',d.paymentStatus]],totals:[['Estimated total',rupees(d.estimatedTotal)],
   ['Paid online',rupees(d.paid)],['Balance',rupees(d.balance)]],
   note:'Booking invoice. Supplier confirmation and final charges may be pending. This is not a GST tax invoice.'};
 }
 if(kind==='ride'){
  const t=d.transaction||{},c=d.customerDetails||{};
  return {title:'Cab ride invoice',ref:t.id,rows:[
   ['Completed',date(t.date)],['Customer',c.name],['Mobile',c.mobile],['Email',c.email],
   ['Vehicle',t.vehicle],['Pickup',t.pickup],['Drop',t.drop],
   ['Distance',t.distance?Number(t.distance).toFixed(1)+' km':''],
   ['Ride status','Completed'],['Payment method',t.paymentMethod||'Not recorded'],
   ['Payment status',t.paymentStatus||'Not recorded']],
   totals:[['Ride fare',rupees(t.amount)]],
   note:'Generated from the completed DBest ride record. Toll and parking charges may be additional where applicable. This is not a GST tax invoice.'};
 }
 const t=d.transaction||{},o=d.order||{};
 const customer=d.customerDetails||{};
 const rows=[['Transaction',t.id],['Date',date(t.date)],['Customer',customer.name||t.customerName],
  ['Mobile',customer.mobile],['Email',customer.email],['Ordering member',t.memberId],['Service',[t.section,t.subsection].filter(Boolean).join(' / ')],
  ['Payment status',t.paymentStatus],['Payment method',t.paymentMethod],['Payment reference',t.paymentReference]];
 if(o.id)rows.push(['Order',o.id]);
 if(o.deliveryAddress)rows.push(['Delivery address',o.deliveryAddress]);
 for(const v of (Array.isArray(d.partners)?[]:(d.vendors||[]))){
  rows.push(['Vendor',v.name],['Vendor order',v.orderId]);
  if(v.address)rows.push(['Vendor address',[v.address,v.city,v.pincode].filter(Boolean).join(', ')]);
  for(const i of v.items||[])rows.push(['Item',i.name+' × '+i.qty+' · '+rupees(i.lineTotal)]);
 }
 const totals=[];
 for(const [label,val] of [['Items subtotal',o.productSubtotal],['Delivery',o.deliveryFee],['Tax',o.taxAmount]])
  if(Number(val)>0)totals.push([label,rupees(val)]);
 totals.push(['Total paid',rupees(o.totalAmount||t.amount)]);
 return {title:'Payment receipt / invoice',ref:t.id,rows,totals,note:'Generated from the verified DBest payment record.'};
}
const {renderInvoice}=require('./invoice-layout');
async function makeInvoicePdf(kind,data){
 return renderInvoice({kind,data,info:sections(kind,data),assets,fontFiles,script});
}
module.exports={makeInvoicePdf,sections};
