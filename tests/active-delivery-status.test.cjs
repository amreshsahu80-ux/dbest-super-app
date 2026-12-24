const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync(require('node:path').join(__dirname,'..','vaahak-standalone-v2.html'),'utf8');
const status=html.slice(html.indexOf('function jobSignature('),html.indexOf('function openRidePin('));
const toggle=html.slice(html.indexOf('async function toggleOnline()'),html.indexOf('async function logout()'));
function harness(){
 const calls=[],rendered=[],messages=[],elements={toggleBtn:{textContent:'Go Online',disabled:false}};
 let core={partner:{id:'p',available:true,owner_approval:'Approved'},jobs:[{id:'j',kind:'delivery',status:'Trip Started',assigned_partner_id:'p'}]};
 let commerceFailure=false,availabilityFailure=false;
 const ctx={console,Event:class{},window:{confirm:()=>true,dispatchEvent:()=>{}},setTimeout:()=>1,clearTimeout:()=>{},token:()=>true,
 el:id=>elements[id]||null,show:()=>{},setHomeVehicleMeta:()=>{},syncAvailabilityUI:()=>{},ensureGps:()=>{},stopGps:()=>{},
 pickOne:jobs=>jobs.find(j=>j.status==='Trip Started')||null,
 renderJob:j=>{ctx.state.currentJob=j;rendered.push(j)},note:(...a)=>messages.push(a),refreshDispatchLocation:async()=>{},
 comCall:async a=>{calls.push(a);if(commerceFailure)throw Error('timeout');return core},
 call:async(a,b)=>{calls.push(a);if(a==='status')return core;if(availabilityFailure)throw Error('network_unavailable');return {available:b.available}},
 dispatchCall:async()=>({}),localStorage:{removeItem:()=>{}},
 state:{},};
 vm.createContext(ctx);
 vm.runInContext(`let current=null,currentJob=null,timer=null,pinModalOpen=false,statusSequence=0,hostJobSig='',availabilityBusy=false;${status}\n${toggle}\nthis.api={loadStatus,toggleOnline,getCurrent:()=>current};`,ctx);
 // Track the lexical job as the browser's renderJob does.
 ctx.renderJob=j=>{vm.runInContext('currentJob=__job',ctx);ctx.__job=undefined;rendered.push(j)};
 const original=ctx.renderJob;ctx.renderJob=j=>{ctx.__job=j;original(j)};
 ctx.showStatusRecovery=()=>messages.push(['recovery']);
 return {ctx,calls,rendered,messages,elements,failCommerce:()=>commerceFailure=true,failAvailability:()=>availabilityFailure=true,setCore:v=>core=v};
}
test('active delivery remains visible even when the partner is offline',async()=>{
 const h=harness();h.setCore({partner:{id:'p',available:false,owner_approval:'Approved'},jobs:[{id:'j',kind:'delivery',status:'Trip Started',assigned_partner_id:'p'}]});
 await h.ctx.api.loadStatus(true);assert.equal(h.rendered[0].id,'j');assert.equal(h.rendered[0].status,'Trip Started');
});
test('core status recovers the assigned delivery if commerce fails',async()=>{
 const h=harness();h.failCommerce();await h.ctx.api.loadStatus(true);assert.deepEqual(h.calls,['dashboard_status','status']);assert.equal(h.rendered[0].id,'j');
});
test('Go Online uses explicit intent and reports failed requests',async()=>{
 const h=harness();h.failAvailability();await h.ctx.api.toggleOnline();assert.equal(h.elements.toggleBtn.disabled,false);assert.ok(h.messages.some(m=>String(m[0]).includes('Could not change availability')));assert.ok(h.calls.includes('availability'));
});
test('polling does not redraw an unchanged active job',async()=>{
 const h=harness();await h.ctx.api.loadStatus(true);await h.ctx.api.loadStatus(true);assert.equal(h.rendered.length,1);
});
