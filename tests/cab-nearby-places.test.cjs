const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','cab-selected-ui-v3.js'),'utf8');
const start=source.indexOf('function cabNearbyDeadline(');
const end=source.indexOf('async function useGps(',start);
assert.ok(start>=0&&end>start);
function setup(place,fetcher){
 const rail={dataset:{},isConnected:true,innerHTML:'',querySelector:()=>null};
 const google={maps:{importLibrary:async()=>({Place:place,SearchNearbyRankPreference:{DISTANCE:'DISTANCE'}})}};
 const context={window:{google},google,AbortController,Promise,Date,Math,setTimeout,clearTimeout,
  $:()=>rail,qa:()=>[],cfg:()=>({}),initSearchProvider:async()=>{},waitGoogleKey:async()=>'',loadScript:async()=>{},
  cabPublicPlace:()=>true,cabDistanceKm:()=>0,cabPlacePriority:()=>1,homeIcon:()=>'',esc:String,
  cabSearchBounds:()=>({north:23,south:22,east:86,west:85}),fetch:fetcher,console:{warn:()=>{}}};
 vm.createContext(context);vm.runInContext(source.slice(start,end),context);
 return {rail,load:(lat,lng)=>vm.runInContext('loadNearbyPlaces('+lat+','+lng+')',context)};
}
test('renders browser Places without contacting the server when Google responds promptly',async()=>{
 let calls=0;const x=setup({searchNearby:async()=>({places:[{displayName:'Railway Station',location:{lat:22.7,lng:85.1},types:['train_station']}]})},async()=>{calls++;throw Error('unexpected')});
 await x.load(22.7,85.1);assert.match(x.rail.innerHTML,/Railway Station/);assert.equal(calls,0);
 await x.load(22.7,85.1);assert.equal(calls,0);
});
test('text search uses rectangular bounds',async()=>{
 let bounds;const x=setup({searchNearby:async()=>({places:[]}),searchByText:async req=>{bounds=req.locationRestriction;return {places:[{displayName:'Hospital',location:{lat:22.7,lng:85.1},types:['hospital']}]}}},async()=>({ok:false}));
 await x.load(22.7,85.1);assert.deepEqual(JSON.parse(JSON.stringify(bounds)),{north:23,south:22,east:86,west:85});assert.match(x.rail.innerHTML,/Hospital/);
});
test('server fallback renders when browser Places fails',async()=>{
 const x=setup({searchNearby:async()=>{throw Error('denied')}},async()=>({ok:true,json:async()=>({places:[{name:'Railway Station',lat:22.7,lng:85.1}]})}));
 await x.load(22.7,85.1);assert.match(x.rail.innerHTML,/Railway Station/);
});

test('manually selected pickup refreshes nearby places',async()=>{
 const fragment=source.slice(source.indexOf('function bindSearch('),source.indexOf('function realisticRoadMinutes('));
 const input={tagName:'TEXTAREA',value:'',isConnected:true,addEventListener(){}};
 const button={dataset:{i:'0'}};
 const box={innerHTML:'',classList:{add(){},remove(){}}};
 const point={label:'Station',lat:22.7,lng:85.1};
 const state={};let requested,done;
 const finished=new Promise(resolve=>done=resolve);
 const context={S:state,pickupUserRevision:0,pickupGpsSeq:0,pickupGpsPending:false,$:id=>id==='cab6P'?input:id==='cab6PS'?box:null,
  q:()=>null,qa:()=>[button],resizeCabField(){},syncCabAddresses(){},scheduleCabEstimate(){},
  pickupStatus(){},searchLocations:async()=>[point],resolvePlace:async p=>p,
  esc:String,say(){},renderEntryMap(){},loadNearbyPlaces:(lat,lng)=>{requested=[lat,lng];done();return Promise.resolve()},
  setTimeout:(fn,ms)=>setTimeout(fn,ms===260?0:ms),clearTimeout,Number};
 vm.createContext(context);vm.runInContext(fragment,context);
 vm.runInContext("bindSearch('cab6P','cab6PS','p')",context);
 input.value='Station';input.oninput();
 await new Promise(resolve=>setTimeout(resolve,10));
 await button.onclick();await finished;
 assert.deepEqual(requested,[22.7,85.1]);
});
