const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SUPABASE_SERVICE_ROLE_KEY='test-only';
const handler=require('../api/marketplace/invoice-details');
function response(data){return {ok:true,status:200,text:async()=>JSON.stringify(data)}}
function res(){return {code:200,setHeader(){},status(n){this.code=n;return this},json(v){this.body=v;return this}}}
test('owned marketplace invoice includes vendor and assigned delivery partner',async()=>{
 const original=global.fetch;
 global.fetch=async url=>{
  const table=new URL(url).pathname.split('/').pop();
  const rows={
   member_sessions_live:[{member_id:'C1'}],
   transactions:[{transaction_id:'TX1',actor_ref:'C1',payment_status:'Paid',amount:100,metadata:{marketplace_master_order_id:'MK1'}}],
   marketplace_master_orders_live:[{id:'MK1',customer_member_id:'C1',total_amount:100}],
   marketplace_orders_live:[{id:'O1',vendor_id:'V1',vaahak_job_id:'J1',items:[{name:'Rice',qty:1,price:100}]}],
   marketplace_vendors_live:[{id:'V1',name:'Shop',address:'Main Road',city:'Ranchi',pincode:'834001'}],
   vaahak_jobs_live:[{id:'J1',assigned_partner_id:'D1'}],hyperlocal_jobs_live:[],
   vaahak_partners_live:[{id:'D1',name:'Driver',territory_district:'Ranchi'}]
  };
  return response(rows[table]||[]);
 };
 try{
  const r=res();await handler({method:'POST',headers:{'x-dbest-member-token':'token'},body:{transactionId:'TX1'}},r);
  assert.equal(r.code,200);assert.equal(r.body.partners[0].address,'Main Road, Ranchi, 834001');
  assert.equal(r.body.partners[1].name,'Driver');assert.equal(r.body.partners[1].serviceArea,'Ranchi');
 }finally{global.fetch=original}
});
test('rejects a transaction belonging to another member before loading partners',async()=>{
 const original=global.fetch;let n=0;
 global.fetch=async url=>{n++;return response(url.includes('member_sessions_live')?[{member_id:'C1'}]:[{transaction_id:'TX1',actor_ref:'C2',payment_status:'Paid'}])};
 try{const r=res();await handler({method:'POST',headers:{'x-dbest-member-token':'token'},body:{transactionId:'TX1'}},r);assert.equal(r.code,403);assert.equal(n,2)}
 finally{global.fetch=original}
});
