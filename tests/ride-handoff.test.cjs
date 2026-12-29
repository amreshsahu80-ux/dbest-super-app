const test=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','cab-live-job-handoff-fix-v1.js'),'utf8');
function setup(respond,stage='Pay on Trip',method='cash'){
 const store=new Map(),calls=[],txs=[{id:'TX123',userId:'u1',amount:25,paymentStage:stage,ride:{pickup:'A',drop:'B',vehicleName:'Bike',paymentMethod:method}}];
 const ctx={window:{DBEST_RUNTIME_CONFIG:{supabaseUrl:'https://example.test',supabasePublishableKey:'public'}},txs,users:[{id:'u1',name:'Test',mobile:'9999999999'}],localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},document:{querySelector:()=>null,getElementById:()=>null},console:{warn:()=>{},error:()=>{},info:()=>{}},setTimeout:()=>0,fetch:async(url,init)=>{const b=JSON.parse(init.body);calls.push(b.action);return respond(b)}};
 vm.runInNewContext(source,ctx);return {ctx,calls,store,api:ctx.window.DBEST_CAB_LIVE_HANDOFF};
}
const response=(body,status=200)=>({ok:status>=200&&status<300,status,json:async()=>body});
test('creates, stores token and dispatches a ride',async()=>{
 const x=setup(b=>b.action==='create_ride'?response({job:{id:'VJ1',status:'Open'},customerToken:'token'}):response({ok:true}));
 const r=await x.api.createLiveJob('TX123');assert.equal(r.job.id,'VJ1');assert.deepEqual(x.calls,['create_ride','tick']);assert.equal(x.store.get('dbest_live_customer_token_TX123'),'token');
});
test('validates cached session before reusing it',async()=>{
 const x=setup(b=>b.action==='ride_status'?response({job:{id:'VJ1',status:'Accepted'}}):response({ok:true}));
 x.store.set('dbest_live_customer_token_TX123','token');await x.api.createLiveJob('TX123');assert.deepEqual(x.calls,['ride_status','tick']);
});
test('does not dispatch unpaid rides',async()=>{
 const x=setup(()=>{throw Error('unexpected')},'Pending PayU','payu');
 await assert.rejects(x.api.createLiveJob('TX123'),/payment_pending/);assert.equal(x.calls.length,0);
});
test('surfaces server errors and permits retry',async()=>{
 let fail=true;const x=setup(b=>fail?response({error:'unavailable'},503):b.action==='create_ride'?response({job:{id:'VJ1',status:'Open'},customerToken:'token'}):response({ok:true}));
 await assert.rejects(x.api.createLiveJob('TX123'),/unavailable/);fail=false;assert.equal((await x.api.createLiveJob('TX123')).job.id,'VJ1');
});
