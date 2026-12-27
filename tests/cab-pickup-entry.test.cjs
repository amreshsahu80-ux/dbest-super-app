const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../cab-selected-ui-v3.js'),'utf8');

function fixture(){
 const calls=[],input={isConnected:true,value:''},state={p:null};
 const ctx={S:state,pickupGpsSeq:0,pickupUserRevision:0,pickupGpsPending:false,
  $:id=>id==='cab6P'?input:null,navigator:{geolocation:{getCurrentPosition:(ok,fail,options)=>calls.push({ok,fail,options})}},
  pickupStatus(){},updateCabHome(){},renderEntryMap(){},loadNearbyPlaces:async()=>{},reverseGoogle:async()=>'',reverseNominatim:async()=>'',cabGoogleStatusMessage:()=>'',gpsAccuracyText:()=>'',pickupLocationError:()=>'',say(){},console:{warn(){}},Date,Number,Infinity,Event:class{}};
 const start=src.indexOf('async function useGps('),end=src.indexOf('async function renderEntryMap(',start);
 vm.runInNewContext(src.slice(start,end),ctx);
 return {calls,input,state,ctx};
}
const fix=(lat,lng,accuracy)=>({coords:{latitude:lat,longitude:lng,accuracy},timestamp:Date.now()});
test('quick location is followed by a more accurate fix',async()=>{
 const f=fixture();await f.ctx.useGps(false);
 assert.equal(f.calls.length,2);assert.equal(f.calls[0].options.enableHighAccuracy,false);assert.equal(f.calls[1].options.enableHighAccuracy,true);
 await f.calls[0].ok(fix(22.7,85.1,80));assert.equal(f.state.p.lat,22.7);
 await f.calls[1].ok(fix(22.71,85.11,15));assert.equal(f.state.p.lat,22.71);
});
test('late quick fix cannot replace a precise fix',async()=>{
 const f=fixture();await f.ctx.useGps(false);
 await f.calls[1].ok(fix(22.71,85.11,15));f.calls[0].ok(fix(22.7,85.1,80));
 assert.equal(f.state.p.lat,22.71);
});
test('manual pickup invalidates pending GPS',async()=>{
 const f=fixture();await f.ctx.useGps(false);f.ctx.pickupUserRevision++;f.ctx.pickupGpsSeq++;
 await f.calls[1].ok(fix(22.71,85.11,15));assert.equal(f.state.p,null);
});
test('entry map waits for a real pickup',()=>{
 const map=src.slice(src.indexOf('async function renderEntryMap('),src.indexOf('const CAB_DESTINATION_NEARBY_KM'));
 assert.ok(map.includes('if(!pos)'));assert.ok(map.includes('.setView([pos.lat,pos.lng],14)'));assert.ok(!map.includes('[22.5,80]'));
});

test('entry shows a loading state and map failures have a retry',()=>{
 const entry=fs.readFileSync(require('node:path').join(__dirname,'../cab-entry-capture-final-v1.js'),'utf8');
 assert.ok(entry.includes('Opening Cab Bookings'));
 assert.ok(entry.includes('Cab component could not load'));
 assert.ok(src.includes("tiles.on('tileload'"));
 assert.ok(src.includes("b.textContent='Retry map'"));
 assert.ok(src.includes("if(hasTile)hideEntryMapStatus(el)"));
});
