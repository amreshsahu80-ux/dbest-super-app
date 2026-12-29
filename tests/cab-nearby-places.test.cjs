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
