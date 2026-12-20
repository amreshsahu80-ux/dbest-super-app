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
 const t=d.transaction||{},o=d.order||{};
 const rows=[['Transaction',t.id],['Date',date(t.date)],['Customer',t.customerName],
  ['Member',t.memberId],['Service',[t.section,t.subsection].filter(Boolean).join(' / ')],
  ['Payment status',t.paymentStatus],['Payment method',t.paymentMethod],['Payment reference',t.paymentReference]];
 if(o.id)rows.push(['Order',o.id]);
 if(o.deliveryAddress)rows.push(['Delivery address',o.deliveryAddress]);
 for(const v of d.vendors||[]){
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
async function makeInvoicePdf(kind,data){
 const info=sections(kind,data),pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
 const fonts={};
 async function getFont(k){
  if(!fonts[k])fonts[k]=await pdf.embedFont(fs.readFileSync(path.join(assets,fontFiles[k])),{subset:true});
  return fonts[k];
 }
 const logo=await pdf.embedPng(fs.readFileSync(path.join(assets,'dbest-logo.png')));
 const ink=rgb(.08,.15,.27),blue=rgb(.04,.32,.76),muted=rgb(.32,.38,.47),line=rgb(.84,.88,.93);
 let page,y;
 function addPage(first){
  page=pdf.addPage([595.28,841.89]);y=792;
  if(first){
   const w=154,h=w*logo.height/logo.width;
   page.drawImage(logo,{x:42,y:y-h,width:w,height:h});y-=h+15;
  }
 }
 async function runs(str){
  const result=[];let last='';
  for(const ch of String(str??'')){
   let k=script(ch);
   if(/\s/.test(ch)&&last)k=last;
   if(k!==last){result.push({k,text:''});last=k;}
   result[result.length-1].text+=ch;
  }
  for(const r of result)r.font=await getFont(r.k);
  return result;
 }
 async function width(str,size){
  let w=0;for(const r of await runs(str))w+=r.font.widthOfTextAtSize(r.text,size);return w;
 }
 async function draw(str,size,color,x=42){
  if(y<52)addPage(false);
  let px=x;
  for(const r of await runs(str)){
   page.drawText(r.text,{x:px,y,size,font:r.font,color});px+=r.font.widthOfTextAtSize(r.text,size);
  }
  y-=size+6;
 }
 async function wrap(str,size,color,x=42,max=510){
  let row='';
  for(const word of String(str??'').split(/\s+/).filter(Boolean)){
   const candidate=row?row+' '+word:word;
   if(row&&await width(candidate,size)>max){await draw(row,size,color,x);row=word;}
   else row=candidate;
   while(await width(row,size)>max){
    let chunk='',rest=Array.from(row);
    while(rest.length&&await width(chunk+rest[0],size)<=max)chunk+=rest.shift();
    if(!chunk)break;
    await draw(chunk,size,color,x);row=rest.join('');
   }
  }
  if(row)await draw(row,size,color,x);
 }
 addPage(true);
 await draw('Sarwashresth Services OPC Pvt. Ltd.',10,muted);
 await draw(info.title,20,blue);
 page.drawLine({start:{x:42,y:y+3},end:{x:553,y:y+3},thickness:1,color:line});y-=13;
 if(info.ref)await wrap((kind==='tour'?'Booking ref: ':'Invoice ')+info.ref,11,ink);
 for(const [label,value] of info.rows){
  if(value===null||value===undefined||value==='')continue;
  await wrap(label+': '+String(value),10,ink);
 }
 y-=8;if(y<105)addPage(false);
 page.drawLine({start:{x:42,y:y+3},end:{x:553,y:y+3},thickness:1,color:line});y-=12;
 for(const [label,value] of info.totals)await wrap(label+': '+value,12,blue);
 y-=8;await wrap(info.note,9,muted);
 return Buffer.from(await pdf.save());
}
module.exports={makeInvoicePdf,sections};
