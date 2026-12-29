const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('vaahak-standalone-v2.html','utf8');
const source=html.slice(html.indexOf('function loadStatus(force=false)'),html.indexOf('function openRidePin('));
const tick=()=>new Promise(r=>setImmediate(r));
function fixture(){
 let resolveOffer,calls=0;const paints=[];
 const partner={id:'v1',available:true,owner_approval:'Approved'};
 const ctx={statusFlight:null,statusQueued:false,statusSequence:0,statusFailureCount:0,offerFlight:null,offerEpoch:0,lastLocationAttempt:Date.now(),availabilityBusy:false,busy:false,pinModalOpen:false,currentJob:null,current:partner,timer:null,
 locationPermissionBlocked:false,token:()=> 'session',el:()=>({classList:{contains:()=>false,remove(){},toggle(){}}}),clearTimeout(){},setTimeout:()=>1,queueMicrotask,Date,Number,String,Promise,Event:class{},console,
 applyPartnerStatus:p=>{ctx.current=p},paintCurrentJob:j=>{paints.push(j);ctx.currentJob=j},fetchDashboardStatus:async()=>({partner,jobs:[]}),clearJobSyncNotice(){},setHomeVehicleMeta(){},syncAvailabilityUI(){},renderJob(j){paints.push(j);ctx.currentJob=j},readDismissed:()=>null,clearDismissed(){},locationIsFresh:()=>true,ensureGps(){},stopGps(){},
 window:{dispatchEvent(){}},refreshDispatchLocation:async()=>true,dispatchCall:()=>{calls++;return new Promise(r=>resolveOffer=r)},showStatusRecovery(){},show(){},note(){}};
 vm.runInNewContext(source.slice(source.indexOf('function loadStatus(force=false)')),ctx);
 return {ctx,paints,calls:()=>calls,resolveOffer:v=>resolveOffer(v)};
}
test('slow offer survives subsequent dashboard polls',async()=>{
 const f=fixture();await f.ctx.loadStatus();await tick();
 await f.ctx.loadStatus();await tick();assert.equal(f.calls(),1);
 const job={id:'j1',status:'Open'};f.resolveOffer({job});await tick();assert.equal(f.ctx.currentJob,job);
});
test('assigned job is rendered before dispatch checks',async()=>{
 const f=fixture(),job={id:'j2',assigned_partner_id:'v1',status:'Accepted'};
 f.ctx.fetchDashboardStatus=async()=>({partner:f.ctx.current,jobs:[job]});
 await f.ctx.loadStatus();await tick();assert.equal(f.ctx.currentJob,job);assert.equal(f.calls(),0);
});
