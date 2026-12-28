const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('vaahak-standalone-v2.html','utf8');
const start=html.indexOf('let locationSyncFlight='),end=html.indexOf('function ensureGps()',start);
assert.ok(start>=0&&end>start);
function setup(geo,send){
 const ctx={navigator:{geolocation:geo},token:()=> 'session',endpoint:send,LOC:'location',setTimeout,clearTimeout,Date};
 vm.runInNewContext(html.slice(start,end)+';globalThis.api={refreshDispatchLocation,locationIsFresh,error:()=>locationSyncError}',ctx);
 return ctx.api;
}
test('location sync updates authenticated endpoint and clears previous error',async()=>{
 let calls=0;
 const api=setup({getCurrentPosition:ok=>ok({coords:{latitude:22,longitude:85,accuracy:30}})},async(url,action,body,auth)=>{
  calls++;assert.equal(action,'update_location');assert.equal(auth,true);assert.equal(body.lng,85);
 });
 assert.equal(await api.refreshDispatchLocation(),true);assert.equal(calls,1);assert.equal(api.error(),'');
});
test('permission denial is actionable and does not repeatedly prompt',async()=>{
 let calls=0;
 const api=setup({getCurrentPosition:(_,fail)=>{calls++;fail({code:1})}},async()=>{throw Error('unexpected')});
 assert.equal(await api.refreshDispatchLocation(),false);
 assert.match(api.error(),/Allow DBest location access/);
 assert.equal(await api.refreshDispatchLocation(),false);assert.equal(calls,1);
 await api.refreshDispatchLocation(true);assert.equal(calls,2);
});
test('server failure is distinct from device permission denial',async()=>{
 const api=setup({getCurrentPosition:ok=>ok({coords:{latitude:22,longitude:85}})},async()=>{throw Error('offline')});
 assert.equal(await api.refreshDispatchLocation(),false);assert.match(api.error(),/connection/);
});
test('fresh server location replaces waiting card state',()=>{
 const api=setup({},async()=>{});
 assert.equal(api.locationIsFresh({current_location_updated_at:new Date().toISOString()}),true);
 assert.equal(api.locationIsFresh({}),false);
 assert.match(html,/JSON\.stringify\(\['none',!!current\?\.available,locationIsFresh\(current\),locationSyncError\]\)/);
});
