const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SUPABASE_SERVICE_ROLE_KEY='test-only';
const handler=require('../api/marketplace/invoice-details');
function response(data){return {ok:true,status:200,text:async()=>JSON.stringify(data)}}
function res(){return {code:200,setHeader(){},status(n){this.code=n;return this},json(v){this.body=v;return this}}}
test('invoice uses the saved recipient independently of delivery contact',async()=>{
 const original=global.fetch;
 global.fetch=async url=>{
  const table=new URL(url).pathname.split('/').pop();
  const data={
   member_sessions_live:[{member_id:'M1'}],
   transactions:[{transaction_id:'TX1',actor_ref:'M1',actor_name:'Member',payment_status:'Paid',amount:100,metadata:{marketplace_master_order_id:'MK1'}}],
   marketplace_master_orders_live:[{id:'MK1',customer_member_id:'M1',customer_name:'Delivery Contact',customer_mobile:'9000000000',customer_email:'delivery@example.com',order_summary:{invoiceRecipient:{mode:'other',name:'Invoice Person',mobile:'9876543210',email:'invoice@example.com'}}}],
   marketplace_orders_live:[],vaahak_jobs_live:[],hyperlocal_jobs_live:[]
  };return response(data[table]||[]);
 };
 try{
  const r=res();await handler({method:'POST',headers:{'x-dbest-member-token':'token'},body:{transactionId:'TX1'}},r);
  assert.equal(r.code,200);assert.deepEqual(r.body.customerDetails,{name:'Invoice Person',mobile:'9876543210',email:'invoice@example.com'});
 }finally{global.fetch=original}
});
test('legacy invoice uses the authenticated member profile when contact is missing',async()=>{
 const original=global.fetch;
 global.fetch=async url=>{
  const table=new URL(url).pathname.split('/').pop();
  return response(({member_sessions_live:[{member_id:'M1'}],transactions:[{transaction_id:'TX1',actor_ref:'M1',actor_name:'Member',payment_status:'Paid'}],onboarding_records:[{name:'Member',mobile:'9876543210',email:'member@example.com'}]})[table]||[]);
 };
 try{
  const r=res();await handler({method:'POST',headers:{'x-dbest-member-token':'token'},body:{transactionId:'TX1'}},r);
  assert.equal(r.code,200);assert.equal(r.body.customerDetails.email,'member@example.com');
 }finally{global.fetch=original}
});
