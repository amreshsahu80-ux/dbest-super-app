const test=require('node:test');
const assert=require('node:assert/strict');
const handler=require('../server/tour-cab-payment.js');
const id='12345678-1234-4234-8234-123456789abc';
const base={id,estimate:{total:10000,label:'Sedan'},itinerary:{},booking_mode:'zero',advance_amount:0,payment_status:'not_collected',invoice_number:'DTI-'+id,invoice_issued_at:'2026-12-20T10:00:00Z',status:'pending_supplier_confirmation'};
function response(){return {statusCode:0,setHeader(){},status(n){this.statusCode=n;return this},json(v){this.body=v;return this}}}
async function run(body,row,session=true){
 const prior=global.fetch,oldKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 process.env.SUPABASE_SERVICE_ROLE_KEY='test';
 global.fetch=async url=>{
  const path=String(url);
  if(path.includes('member_sessions_live'))return Response.json(session?[{member_id:'member-1'}]:[]);
  if(path.includes('dbest_tour_requests'))return Response.json(row?[row]:[]);
  throw Error('Unexpected request');
 };
 const res=response();
 try{await handler({method:'POST',headers:{'x-dbest-member-token':'test-token'},body:{id,...body}},res);return res;}
 finally{global.fetch=prior;if(oldKey===undefined)delete process.env.SUPABASE_SERVICE_ROLE_KEY;else process.env.SUPABASE_SERVICE_ROLE_KEY=oldKey;}
}
test('zero-upfront invoice records no payment',async()=>{
 const r=await run({action:'invoice'},base);assert.equal(r.statusCode,200);assert.equal(r.body.invoice.paid,0);assert.equal(r.body.invoice.balance,10000);
});
test('unverified advance has no invoice',async()=>{
 const r=await run({action:'invoice'},{...base,booking_mode:'advance_5',payment_status:'pending',invoice_number:null,invoice_issued_at:null});assert.equal(r.statusCode,409);
});
test('verified advance and confirmed total determine balance',async()=>{
 const r=await run({action:'invoice'},{...base,booking_mode:'advance_5',payment_status:'paid',advance_amount:500,confirmed_total:11000});assert.equal(r.body.invoice.paid,500);assert.equal(r.body.invoice.balance,10500);
});
test('invalid session and another member booking are rejected',async()=>{
 assert.equal((await run({action:'invoice'},base,false)).statusCode,401);
 assert.equal((await run({action:'invoice'},null)).statusCode,404);
});
