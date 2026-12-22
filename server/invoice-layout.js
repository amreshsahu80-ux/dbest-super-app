const {tourInvoiceTerms}=require('./tour-invoice-terms');
const fs=require('fs');
const path=require('path');
const {PDFDocument,StandardFonts,rgb}=require('pdf-lib');
const fontkit=require('@pdf-lib/fontkit');
const W=595.28,A4H=841.89,M=32,R=W-M,CW=R-M;
const col=h=>rgb(...h.match(/../g).map(x=>parseInt(x,16)/255));
const P={
 navy:col('102b43'),cyan:col('008ab5'),lightCyan:col('eaf6fb'),
 paper:col('f2f5f9'),white:col('ffffff'),ink:col('172638'),
 muted:col('526579'),line:col('d2dce6'),green:col('176849'),paleGreen:col('e4f3eb'),amber:col('80520d'),paleAmber:col('fff2d8')
};
function nice(v){return String(v||'').replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());}
function localTime(v){
 if(!v)return '';
 let s=String(v),d=new Date(/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?$/.test(s)?s+'+05:30':s);
 return Number.isNaN(+d)?s:d.toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'});
}
async function renderInvoice({kind,data,info,assets,fontFiles,script}){
 const H=(kind==='tour'||kind==='ride')?12000:A4H;
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
 pdf.setTitle(kind==='tour'?'DBest Tour Cab Booking Invoice':kind==='ride'?'DBest Cab Ride Invoice':'DBest Payment Invoice');
 pdf.setAuthor('Sarwashresth Services OPC Pvt. Ltd.');
 const bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const fonts={};
 function font(k){return fonts[k]||(fonts[k]=pdf.embedFont(fs.readFileSync(path.join(assets,fontFiles[k])),{subset:true}));}
 const logo=await pdf.embedPng(fs.readFileSync(path.join(assets,'dbest-logo.png')));
 let page,y;
 const pages=[];
 function rect(x,t,w,h,fill,border){
  if(w<=0||h<=0)return;
  page.drawRectangle({x,y:H-t-h,width:w,height:h,color:fill,...(border?{borderColor:border,borderWidth:0.7}:{})});
 }
 function round(x,t,w,h,fill,border,r=9){
  r=Math.min(r,w/2,h/2);
  const d='M '+r+' 0 L '+(w-r)+' 0 Q '+w+' 0 '+w+' '+r+' L '+w+' '+(h-r)+' Q '+w+' '+h+' '+(w-r)+' '+h+' L '+r+' '+h+' Q 0 '+h+' 0 '+(h-r)+' L 0 '+r+' Q 0 0 '+r+' 0 Z';
  page.drawSvgPath(d,{x,y:H-t,color:fill,...(border?{borderColor:border,borderWidth:0.7}:{})});
 }
 function rule(x,t,w,color=P.line){rect(x,t,w,0.7,color);}
 function ascii(s){return /^[\x20-\x7e]*$/.test(s);}
 async function parts(s,heavy=false){
  s=String(s??'');
  if(!s)return [];
  if(heavy&&ascii(s))return [{text:s,font:bold}];
  let out=[],last='';
  for(const c of s){
   let k=script(c);if(/\s/.test(c)&&last)k=last;
   if(k!==last){out.push({k,text:''});last=k;}
   out[out.length-1].text+=c;
  }
  return Promise.all(out.map(async r=>({text:r.text,font:await font(r.k)})));
 }
 async function width(s,size,heavy=false){
  return (await parts(s,heavy)).reduce((a,r)=>a+r.font.widthOfTextAtSize(r.text,size),0);
 }
 async function text(s,x,t,size=10,color=P.ink,heavy=false){
  for(const p of await parts(s,heavy)){
   page.drawText(p.text,{x,y:H-t-size,size,font:p.font,color});
   x+=p.font.widthOfTextAtSize(p.text,size);
  }
 }
 async function lines(s,max,size,heavy=false){
  const result=[];let line='';
  for(const word of String(s??'').split(/\s+/).filter(Boolean)){
   let next=line?line+' '+word:word;
   if(line&&await width(next,size,heavy)>max){result.push(line);line='';}
   if(!line&&await width(word,size,heavy)>max){
    let chunk='';
    for(const c of Array.from(word)){
     if(chunk&&await width(chunk+c,size,heavy)>max){result.push(chunk);chunk='';}
     chunk+=c;
    }
    line=chunk;
   }else line=line?line+' '+word:word;
  }
  if(line)result.push(line);return result;
 }
 async function addPage(first=false){
  page=pdf.addPage([W,H]);pages.push(page);
  rect(0,0,W,H,P.paper);
  rect(0,0,W,101,P.navy);rect(0,101,W,3,P.cyan);
  round(M,21,74,45,P.white,null,6);
  const lw=62,lh=lw*logo.height/logo.width;
  page.drawImage(logo,{x:M+6,y:H-21-(45+lh)/2,width:lw,height:lh});
  await text('Sarwashresth Services',M+86,22,11,P.white,true);
  await text('OPC Pvt. Ltd. (DBest)',M+86,37,11,P.white,true);
  await text((kind==='tour'||kind==='ride')?'TRAVEL SERVICES':'PAYMENT SERVICES',M+86,56,7,col('a9d4e6'),true);
  const title=kind==='tour'?'BOOKING INVOICE':kind==='ride'?'RIDE INVOICE':'PAYMENT INVOICE';
  await text(title,R-await width(title,13,true),23,13,P.white,true);
  const sub='CUSTOMER COPY';
  await text(sub,R-await width(sub,8,true),44,8,col('8bd7ef'),true);
  y=120;
 }
 function ensureSpace(n){return y+n<=H-48;}
 async function space(n){if(!ensureSpace(n))await addPage();}
 async function banner(ref,status,issued){
  await space(58);round(M,y,CW,55,P.white,P.line);
  await text(kind==='tour'?'BOOKING REFERENCE':'INVOICE REFERENCE',M+13,y+8,8,P.muted,true);
  let shown=String(ref||'Unavailable');
  const badge=status&&await width(shown,15,true)<260;
  const max=badge?270:CW-26;
  while(shown.length>1&&await width(shown,15,true)>max)shown=shown.slice(0,-1);
  if(shown!==String(ref||'Unavailable'))shown=shown.slice(0,-3)+'...';
  await text(shown,M+13,y+20,15,P.ink,true);
  if(badge){
   let label=nice(status),size=8;
   let tw=await width(label,size,true);
   if(tw>165){label=label.slice(0,24)+'...';tw=await width(label,size,true);}
   const bw=tw+18;
   const pending=/pending|await|unpaid|not |due|declin|cancel/i.test(label);
   round(R-12-bw,y+13,bw,23,pending?P.paleAmber:P.paleGreen,null,11);
   await text(label,R-12-bw+9,y+19,size,pending?P.amber:P.green,true);
  }
  y+=67;
  if(issued){await text('Generated  '+localTime(issued),M+2,y,8,P.muted);y+=19;}
 }
 async function section(title,rows){
  const items=[];
  for(const [label,value] of rows){
   if(value===null||value===undefined||value==='')continue;
   const ls=await lines(value,CW-145,10);
   items.push({label,ls,h:Math.max(25,ls.length*14+11)});
  }
  if(!items.length)return;
  let i=0;
  while(i<items.length){
   await space(62);
   let end=i,total=34;
   while(end<items.length&&ensureSpace(total+items[end].h+9)){
    total+=items[end].h;end++;
   }
   if(end===i){await addPage();continue;}
   round(M,y,CW,total+9,P.white,P.line);
   rect(M+1,y+9,3,total-9,P.cyan);
   await text(title+(i?' (continued)':''),M+13,y+8,10,P.navy,true);
   rule(M+13,y+27,CW-26);
   let ry=y+32;
   for(let j=i;j<end;j++){
    const it=items[j];
    await text(it.label.toUpperCase(),M+13,ry+2,8,P.muted,true);
    for(let k=0;k<it.ls.length;k++)await text(it.ls[k],M+122,ry+k*14,10,P.ink);
    ry+=it.h;
    if(j<end-1)rule(M+13,ry-3,CW-26);
   }
   y+=total+20;i=end;
   if(i<items.length)await addPage();
  }
 }
 async function bulletSection(title,entries){
  const items=[];
  for(const entry of entries||[]){
   const ls=await lines(entry,CW-51,10);
   if(ls.length)items.push({ls,h:Math.max(20,ls.length*14+5)});
  }
  const fullHeight=43+items.reduce((sum,it)=>sum+it.h,0);
  if(fullHeight<=H-168&&!ensureSpace(fullHeight+14))await addPage();
  let i=0;
  while(i<items.length){
   await space(60);
   let end=i,total=34;
   while(end<items.length&&ensureSpace(total+items[end].h+9)){total+=items[end].h;end++;}
   if(end===i){await addPage();continue;}
   round(M,y,CW,total+9,P.white,P.line);
   rect(M+1,y+9,3,total-9,P.cyan);
   await text(title+(i?' (continued)':''),M+13,y+8,10,P.navy,true);
   rule(M+13,y+27,CW-26);
   let ry=y+32;
   for(let j=i;j<end;j++){
    await text(String(j+1).padStart(2,'0'),M+13,ry+1,8,P.cyan,true);
    for(let k=0;k<items[j].ls.length;k++)await text(items[j].ls[k],M+40,ry+k*14,10,P.ink);
    ry+=items[j].h;
   }
   y+=total+20;i=end;
   if(i<items.length)await addPage();
  }
 }
 async function compactCard(title,rows){
  const items=[];
  for(const [label,value] of rows){
   if(value===null||value===undefined||value==='')continue;
   const ls=await lines(value,CW-135,9);
   items.push({label,ls,h:Math.max(19,ls.length*12+5)});
  }
  const height=29+items.reduce((a,it)=>a+it.h,0);
  round(M,y,CW,height,P.white,P.line);
  rect(M+1,y+7,3,height-14,P.cyan);
  await text(title,M+13,y+6,10,P.navy,true);
  rule(M+13,y+22,CW-26);
  let ry=y+26;
  for(const it of items){
   await text(it.label.toUpperCase(),M+13,ry+1,8,P.muted,true);
   for(let k=0;k<it.ls.length;k++)await text(it.ls[k],M+112,ry+k*12,9,P.ink);
   ry+=it.h;
  }
  y+=height+9;
 }
 async function compactTerms(terms){
  const gap=10,w=(CW-gap)/2;
  async function listLines(entries,max,size){
   const out=[];for(const entry of entries||[])out.push(await lines(entry,max,size));return out;
  }
  const inc=await listLines(terms.inclusions,w-26,9),exc=await listLines(terms.exclusions,w-26,9);
  const listHeight=ls=>29+ls.reduce((a,l)=>a+l.length*12+4,0);
  const h=Math.max(listHeight(inc),listHeight(exc));
  async function column(x,title,ls){
   round(x,y,w,h,P.white,P.line);
   rect(x+1,y+7,3,h-14,P.cyan);
   await text(title,x+12,y+6,10,P.navy,true);
   rule(x+12,y+22,w-24);
   let ry=y+27;
   for(const item of ls){
    for(const l of item){await text(l,x+12,ry,9,P.ink);ry+=12;}
    ry+=4;
   }
  }
  await column(M,'Inclusions',inc);await column(M+w+gap,'Exclusions',exc);y+=h+9;
  const cond=await listLines(terms.conditions,CW-51,9);
  const ch=29+cond.reduce((a,l)=>a+l.length*12+4,0);
  round(M,y,CW,ch,P.white,P.line);rect(M+1,y+7,3,ch-14,P.cyan);
  await text('Terms and conditions',M+13,y+6,10,P.navy,true);
  rule(M+13,y+22,CW-26);
  let ry=y+27;
  for(let i=0;i<cond.length;i++){
   await text(String(i+1).padStart(2,'0'),M+13,ry+1,8,P.cyan,true);
   for(const l of cond[i]){await text(l,M+40,ry,9,P.ink);ry+=12;}
   ry+=4;
  }
  y+=ch+9;
 }
 async function totals(){
  const height=32+info.totals.length*25+9;
  await space(height+8);round(M,y,CW,height,P.lightCyan,P.cyan);
  await text((kind==='tour'||kind==='ride')?'FARE SUMMARY':'PAYMENT SUMMARY',M+14,y+9,9,P.cyan,true);
  for(let i=0;i<info.totals.length;i++){
   const [label,value]=info.totals[i],ry=y+29+i*25;
   if(i===info.totals.length-1)rule(M+14,ry-3,CW-28,P.line);
   await text(label,M+14,ry+2,11,P.ink,i===info.totals.length-1);
   const size=i===info.totals.length-1?14:11,heavy=ascii(value);
   await text(value,R-14-await width(value,size,heavy),ry,size,P.navy,heavy);
  }
  y+=height+14;
 }
 await addPage(true);
 if(kind==='tour'){
  const t=data.itinerary||{};
  await banner(info.ref,data.status,data.issuedAt);
  const route=[t.pickup?.label,t.destination?.label].filter(Boolean).join('  to  ');
  if(route){
   const ls=await lines(route,CW-12,13,true);
   await space(ls.length*18+13);
   for(const l of ls){await text(l,M+3,y,13,P.navy,true);y+=18;}
   rect(M+3,y+2,48,2,P.cyan);y+=13;
  }
  await compactCard('Trip details',[
   ['Pickup',t.pickup?.label],['Drop',t.destination?.label],
   ...(t.stops||[]).map(p=>['Via',p.label]),
   ['Pickup time',localTime(t.start)],['Drop time',localTime(t.end)],
   ['Vehicle',data.vehicle],['Passengers',t.passengers]
  ]);
  await compactCard('Booking details',[
   ['Booking type',nice(data.bookingMode==='zero'?'Book at zero':data.bookingMode==='advance_5'?'Book at 5 percent':data.bookingMode)],
   ['Payment status',nice(data.paymentStatus)]
  ]);
 }else{
  await banner(info.ref,data.transaction?.paymentStatus,data.transaction?.date);
  await section(kind==='ride'?'Ride details':'Payment details',info.rows);
  for(const p of data.partners||[]){
   const rows=[['Name',p.name||'Not recorded']];
   if(p.address)rows.push(['Business address',p.address]);
   else if(p.serviceArea)rows.push(['Service area',p.serviceArea],['Business address','Not recorded']);
   else rows.push(['Business address','Not recorded']);
   if(p.orderId)rows.push([kind==='ride'?'Vehicle':'Order reference',p.orderId]);
   for(const i of p.items||[])rows.push(['Item',i.name+' x '+i.qty+' - '+String(i.lineTotal)+' INR']);
   await section(p.role==='Vendor'?'Vendor / Seller':p.role==='Vaahak'?(kind==='ride'?'Vaahak / Ride partner':'Vaahak / Delivery partner'):'Service partner',rows);
  }
 }
 await totals();
 if(kind==='tour'){
  const terms=data.terms||tourInvoiceTerms(data.estimate);
  await compactTerms(terms);
 }
 if(kind!=='tour'){
  const notes=await lines(info.note,CW-8,9);
  await space(notes.length*13+27);
  await text('NOTES',M+3,y,8,P.cyan,true);y+=14;
  for(const l of notes){await text(l,M+3,y,9,P.muted);y+=13;}
 }
 if(kind==='tour'||kind==='ride'){
  // Fit the complete voucher into one A4 page, including unusually long itineraries.
  const height=y+8,scale=Math.min(1,(A4H-42)/height);
  const out=await PDFDocument.create();
  out.setTitle('DBest Tour Cab Booking Invoice');out.setAuthor('Sarwashresth Services OPC Pvt. Ltd.');
  const outPage=out.addPage([W,A4H]),foot=await out.embedFont(StandardFonts.Helvetica);
  outPage.drawRectangle({x:0,y:0,width:W,height:A4H,color:P.paper});
  outPage.drawRectangle({x:0,y:A4H-104*scale,width:W,height:104*scale,color:P.navy});
  await pdf.flush();
  const embedded=await out.embedPage(page,{left:0,bottom:H-height,right:W,top:H});
  outPage.drawPage(embedded,{x:(W-W*scale)/2,y:A4H-height*scale,width:W*scale,height:height*scale});
  outPage.drawRectangle({x:M,y:32,width:CW,height:0.7,color:P.line});
  outPage.drawText('DBest  |  Sarwashresth Services OPC Pvt. Ltd.',{x:M,y:19,size:8,font:foot,color:P.muted});
  outPage.drawText('Page 1 of 1',{x:R-foot.widthOfTextAtSize('Page 1 of 1',8),y:19,size:8,font:foot,color:P.muted});
  return Buffer.from(await out.save());
 }
 for(let i=0;i<pages.length;i++){
  page=pages[i];rule(M,H-34,CW,P.line);
  await text('DBest  |  Sarwashresth Services OPC Pvt. Ltd.',M,H-27,8,P.muted);
  const p='Page '+(i+1)+' of '+pages.length;
  await text(p,R-await width(p,8),H-27,8,P.muted);
 }
 return Buffer.from(await pdf.save());
}
module.exports={renderInvoice};
