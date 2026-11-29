const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../lib/marketplace-discovery-fixture.mjs');
test('discovery excludes ineligible vendors and unavailable products; caps distinct vendors',async()=>{
 const {discoverFixture}=await load();
 const vendors=Array.from({length:8},(_,i)=>({id:String(i),name:'Fixture '+i,fixture:true,eligible:i!==0,distance_km:i}));
 const products=vendors.map(v=>({id:v.id,vendor_id:v.id,name:'Rice',fixture:true,active:true,stock:v.id==='1'?0:10,price:100}));
 products.push({...products[2],id:'duplicate',price:90});
 const r=discoverFixture({query:'rice',products,vendors});
 assert.equal(r.orderable,false);assert.equal(r.mode,'synthetic-fixture');assert.equal(r.results.length,5);
 assert.deepEqual(r.results.map(p=>p.vendor_id),['2','3','4','5','6']);assert.equal(r.results[0].price,90);
});
test('non-fixture data is excluded and invalid queries fail',async()=>{
 const {discoverFixture}=await load();
 assert.throws(()=>discoverFixture({query:'',products:[],vendors:[]}),/invalid_query/);
 assert.deepEqual(discoverFixture({query:'rice',products:[{name:'Rice',active:true,stock:1,price:1,vendor_id:'v'}],vendors:[{id:'v',eligible:true,distance_km:1}]}).results,[]);
});
