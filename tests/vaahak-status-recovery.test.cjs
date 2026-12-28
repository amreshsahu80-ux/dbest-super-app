const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('vaahak-standalone-v2.html','utf8');
const source=html.slice(html.indexOf('function fetchDashboardStatus(){'),html.indexOf('let statusFailureCount=0,'));
function make(endpoint){
 const ctx={endpoint,COM:'commerce',API:'legacy',AbortController,clearTimeout,setTimeout:(fn,ms)=>setTimeout(fn,ms===1200?5:ms)};
 vm.createContext(ctx);vm.runInContext(source,ctx);return ctx.fetchDashboardStatus;
}
test('fast primary avoids fallback',async()=>{
 const calls=[];const get=make(async(url)=>{calls.push(url);return {partner:{id:'test'},jobs:[]}});
 assert.equal((await get()).partner.id,'test');assert.deepEqual(calls,['commerce']);
});
test('slow primary yields to fallback and is aborted',async()=>{
 let aborted=false;const get=make((url,action,body,auth,signal)=>url==='legacy'?Promise.resolve({partner:{id:'test'},jobs:[]}):new Promise((resolve,reject)=>signal.addEventListener('abort',()=>{aborted=true;reject(Error('aborted'))})));
 assert.equal((await get()).partner.id,'test');assert.equal(aborted,true);
});
test('only two explicit invalid-session responses invalidate login',async()=>{
 const invalid=Object.assign(Error('vaahak_session_invalid'),{status:401});
 const get=make(async()=>{throw invalid});await assert.rejects(get(),e=>e.status===401);
 const mixed=make(async url=>{throw url==='commerce'?invalid:Error('network_unavailable')});
 await assert.rejects(mixed(),e=>e.status!==401);
});
test('invalid response falls back to a valid snapshot',async()=>{
 const get=make(async url=>url==='commerce'?{}:{partner:{id:'test'},jobs:[]});
 assert.equal((await get()).partner.id,'test');
});
