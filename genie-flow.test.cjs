const assert=require('node:assert/strict');
const fs=require('node:fs');
const navFactory=require('./dbest-genie-navigation-v2.js');
const html=fs.readFileSync(__dirname+'/index-26.html','utf8');
const genie=fs.readFileSync(__dirname+'/dbest-ai-saathi-live.js','utf8');
const start=html.indexOf('window.DBEST_SAATHI_PREPARE_CHECKOUT=');
const end=html.indexOf('// Read-only shared catalogue',start);
assert(start>0&&end>start);
let cart=[],opened=0;
const win={DBEST_SAATHI_VENDOR_OFFER_STATE:{type:'grocery',loading:false,error:'',items:[
 {sku:'r',vendorId:'a',name:'Rice',stock:10,price:50,distanceKm:2},
 {sku:'m',vendorId:'b',name:'Milk',stock:10,price:30,distanceKm:3}
]}};
new Function('window','dbestOfferCartRead','dbestOfferCartWrite','dbestRenderOfferCheckout',html.slice(start,end))(
 win,()=>cart,rows=>{cart=rows},()=>{opened++});
(async()=>{
 assert.equal(await win.DBEST_SAATHI_PREPARE_CHECKOUT('grocery',[{query:'rice',qty:2},{query:'milk',qty:1}]),true);
 assert.equal(cart.length,2);assert.equal(cart[0].qty,2);
 assert.equal(await win.DBEST_SAATHI_PREPARE_CHECKOUT('grocery',[{query:'rice',qty:2},{query:'milk',qty:1}]),true);
 assert.equal(cart[0].qty,2);
 assert.equal(await win.DBEST_SAATHI_PREPARE_CHECKOUT('grocery',[{query:'rice',qty:2},{query:'unknown',qty:1}]),false);
 assert.equal(cart.length,2);assert.equal(opened,2);
 let calls=[],fields={cab6P:field(),cab6D:field(),cab6At:field(),cab6Go:{click(){calls.push('search')}}};
 function field(){return{value:'',dispatchEvent(){}}}
 const env={location:{origin:'https://dbest4u.com',assign:p=>calls.push(p)},Event:class {},
 document:{getElementById:id=>fields[id],querySelector:()=>({classList:{contains:()=>false},click:()=>calls.push('schedule')})},
 rideDraft:{},openService:id=>calls.push(id),
 DBEST_SAATHI_OPEN_MARKETPLACE:(t,q)=>calls.push([t,q]),
 DBEST_SAATHI_PREPARE_CHECKOUT:async(t,items)=>{calls.push(['checkout',items]);return true}};
 const nav=navFactory(env);
 await nav.open('/?openService=car&saathiPickup=Chakradharpur&saathiDrop=Ranchi&saathiDate=2026-12-19&saathiTime=09%3A00');
 assert.equal(fields.cab6P.value,'Chakradharpur');assert.equal(fields.cab6D.value,'Ranchi');
 assert.equal(fields.cab6At.value,'2026-12-19T09:00');assert(calls.includes('search'));
 const q=new URLSearchParams({openService:'store',saathiMarketType:'grocery',saathiSearch:'rice milk',saathiCheckout:'1',saathiItems:JSON.stringify([{query:'rice',qty:2},{query:'milk',qty:1}])});
 await nav.open('/?'+q);assert(calls.some(x=>Array.isArray(x)&&x[0]==='grocery'&&x[1]===''));
 await assert.rejects(()=>nav.open('https://example.org/'));
 for(const name of ['runGenieAction','explicitTask','configuredPartner'])assert(genie.includes('function '+name));
 new Function(genie);new Function(fs.readFileSync(__dirname+'/dbest-genie-navigation-v2.js','utf8'));
 const boot=fs.readFileSync(__dirname+'/index.html','utf8');
 const b=boot.indexOf('const bootExtras='),e=boot.indexOf(';\n',b);
 const script=new Function(boot.slice(b,e+1)+';return bootExtras')();
 new Function(script.replace(/^<script>|<\/script>$/g,''));
 console.log('PASS: multi-item matching, retry safety, no partial cart, cab handoff, marketplace handoff, origin guard and script syntax');
})().catch(e=>{console.error(e);process.exitCode=1});
