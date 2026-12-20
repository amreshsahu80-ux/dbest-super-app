const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SUPABASE_SERVICE_ROLE_KEY='test-only-secret';
const route=require('../server/invoice-document-route');
const {PDFDocument}=require('pdf-lib');
let authorized=true;
const handler=route(async(req,res)=>{
 if(!authorized)return res.status(403).json({error:'not_owned'});
 return res.status(200).json({ok:true,transaction:{id:'TX12345678',customerName:'राँची',amount:1234,paymentStatus:'Paid',section:'Cab'}});
});
async function call(method,body,query={}){
 const res={code:200,headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(v){this.data=v;return this},send(v){this.data=v;return this}};
 await handler({method,body,query,headers:{'x-dbest-member-token':'test-token'}},res);return res;
}
test('invoice links produce a PDF and recheck authorization',async()=>{
 const t=await call('POST',{documentAction:'ticket',kind:'transaction',transactionId:'TX12345678'});
 assert.equal(t.code,200);
 const ticket=new URL(t.data.url,'https://example.test').searchParams.get('documentTicket');
 const p=await call('GET',null,{documentTicket:ticket});
 assert.equal(p.code,200);assert.equal(p.headers['Content-Type'],'application/pdf');
 assert.equal(p.data.subarray(0,4).toString(),'%PDF');
 assert.equal((await PDFDocument.load(p.data)).getPageCount(),1);
 authorized=false;
 try{assert.equal((await call('GET',null,{documentTicket:ticket})).code,403)}
 finally{authorized=true}
 const bad=ticket.slice(0,-4)+'AAAA';
 assert.equal((await call('GET',null,{documentTicket:bad})).code,400);
});
