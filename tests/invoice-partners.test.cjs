const test=require('node:test');
const assert=require('node:assert/strict');
const {invoicePartners,addressParts}=require('../server/invoice-partners');
test('includes each vendor, assigned Vaahak and service partner with appropriate addresses',async()=>{
 const calls=[];
 const sb=async q=>{
  calls.push(q);
  if(q.startsWith('vaahak_jobs_live?id='))return [{id:'J1',assigned_partner_id:'V1'}];
  if(q.startsWith('vaahak_jobs_live?'))return [];
  if(q.startsWith('hyperlocal_jobs_live?'))return [{assigned_partner_member_id:'M1'}];
  if(q.startsWith('vaahak_partners_live?'))return [{id:'V1',name:'Driver',territory_district:'Ranchi',territory_state:'Jharkhand'}];
  if(q.startsWith('service_partner_profiles_live?'))return [{member_id:'M1',service_partner_id:'SP1',name:'Electrician',address:'Market Road',city:'Ranchi',pincode:'834001'}];
  throw Error(q);
 };
 const p=await invoicePartners({sb,transactionId:'TX1',memberId:'C1',children:[{vaahak_job_id:'J1',vaahak_partner_id:'OLD'}],
  vendors:[{id:'S1',name:'Shop',address:'Main Road',city:'Ranchi',pincode:'834001',orderId:'O1',items:[]}]});
 assert.deepEqual(p.map(x=>x.role),['Vendor','Vaahak','Service partner']);
 assert.equal(p[0].address,'Main Road, Ranchi, 834001');
 assert.equal(p[1].serviceArea,'Ranchi, Jharkhand');assert.equal(p[1].address,'');
 assert.equal(p[2].address,'Market Road, Ranchi, 834001');
 assert.ok(calls.some(q=>q.includes('customer_member_id=eq.C1')));
 assert.ok(calls.some(q=>q.includes('member_id=eq.C1')));
 assert.ok(!calls.some(q=>q.includes('OLD')));
 assert.ok(!calls.some(q=>/mobile|email|pin_hash/.test(q)));
});
test('does not invent addresses or repeat address components',()=>{
 assert.equal(addressParts('Main Road, Ranchi','Ranchi','834001'),'Main Road, Ranchi, 834001');
 assert.equal(addressParts(null,'',''),'');
});
