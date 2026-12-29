const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','vaahak-standalone-v2.html'),'utf8');
const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
function harness(){
 const calls=[],rendered=[],messages=[],elements={toggleBtn:{textContent:'Go Online',disabled:false}};
 let core={partner:{id:'p',available:false,owner_approval:'Approved'},jobs:[{id:'j',kind:'delivery',status:'Trip Started',assigned_partner_id:'p'}]};
 let failure=false;
 const ctx={console:{warn(){}},Event:class{},window:{dispatchEvent(){},confirm:()=>true},setTimeout:()=>1,clearTimeout(){},queueMicrotask,Date,Promise,
 token:()=> 'session',el:id=>elements[id]||null,show(){},note:(...a)=>messages.push(a),
 fetchDashboardStatus:async()=>{calls.push('status');return core},applyPartnerStatus:p=>{ctx.current=p},clearJobSyncNotice(){},
 paintCurrentJob:j=>{ctx.currentJob=j;rendered.push(j)},ensureGps(){},stopGps(){},showStatusRecovery(){},
 call:async(a,b)=>{calls.push([a,b]);if(failure)throw Error('network_unavailable');return {available:b.available}},
 syncAvailabilityUI(){},dispatchCall:async()=>({}),refreshDispatchLocation:async()=>true,
 current:null,currentJob:null,timer:null};
 vm.createContext(ctx);
 vm.runInContext('let statusFailureCount=0,statusFlight=null,statusQueued=false,offerFlight=null,offerEpoch=0,lastLocationAttempt=0,availabilityBusy=false,statusSequence=0,pinModalOpen=false,busy=false,locationPermissionBlocked=false;'+slice('function loadStatus(force=false)','function openRidePin(')+slice('async function toggleOnline()','async function logout()')+';this.api={loadStatus,toggleOnline}',ctx);
 return {ctx,calls,rendered,messages,elements,fail:()=>failure=true,setCore:v=>core=v};
}
test('active delivery remains visible even when the partner is offline',async()=>{
 const h=harness();await h.ctx.api.loadStatus(true);assert.equal(h.rendered[0].id,'j');assert.equal(h.rendered[0].status,'Trip Started');
});
test('assigned delivery is recovered from the dashboard before dispatch',async()=>{
 const h=harness();h.setCore({partner:{id:'p',available:true,owner_approval:'Approved'},jobs:[{id:'j',kind:'delivery',status:'Accepted',assigned_partner_id:'p'}]});
 await h.ctx.api.loadStatus(true);assert.deepEqual(h.calls,['status']);assert.equal(h.rendered[0].id,'j');
});
test('Go Online reports failed availability requests',async()=>{
 const h=harness();await h.ctx.api.loadStatus();h.fail();await h.ctx.api.toggleOnline();
 assert.equal(h.elements.toggleBtn.disabled,false);assert.ok(h.messages.some(m=>String(m[0]).includes('Could not change availability')));
 assert.equal(h.calls.find(c=>Array.isArray(c))[1].available,true);
});
test('unassigned jobs are never rendered as active',async()=>{
 const h=harness();h.setCore({partner:{id:'p',available:false,owner_approval:'Approved'},jobs:[{id:'other',status:'Accepted',assigned_partner_id:'q'}]});
 await h.ctx.api.loadStatus();assert.equal(h.rendered[0],null);
});
