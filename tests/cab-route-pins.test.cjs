const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8'),src=read('cab-planned-ui-v2.js');
const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
function context(){
 const c={F:{},setTimeout:()=>0,realisticEta:(k,m)=>m,updateRide(){},$:()=>null,Number,Math,Promise,Error,JSON};
 vm.createContext(c);
 vm.runInContext(part('function hav(','function realisticEta')+part('function validCabPoint(','async function calculateRentalPickup('),c);
 return c;
}
test('selected pickup and drop pins survive handoff to routing',async()=>{
 const c=context(),p={lat:22.85,lng:85.5,label:'Chandni Chowk, Sonua'},d={lat:22.91,lng:85.55,label:'Pansua'};
 let calls=[];c.geocode=()=>{throw Error('Selected pins must not be geocoded again')};
 c.realRoute=async(a,b)=>{calls.push([a,b]);return {km:9.9,min:22,geo:[[a.lng,a.lat],[b.lng,b.lat]],source:'Google Maps'}};
 await c.calculateRide('HFH7+V6H, Chandni Chowk','J99Q+G3C, Pansua',[],{p,d,destinationScope:'nearby'});
 assert.equal(calls.length,1);assert.equal(c.F.route.km,9.9);assert.equal(c.F.p.lat,p.lat);assert.equal(c.F.d.lng,d.lng);
});
test('wrong city pins and extreme detours cannot produce a fare',async()=>{
 const c=context(),p={lat:22.85,lng:85.5},d={lat:22.91,lng:85.55};
 c.realRoute=async()=>({km:1353.5,min:2324,geo:[[77.2,28.6],[d.lng,d.lat]],source:'Google Maps'});
 await c.calculateRide('p','d',[],{p,d,destinationScope:'nearby'});
 assert.equal(c.F.route,null);
 assert.equal(c.cabRouteIntegrity(p,d,{km:1353.5,min:2324,geo:[[p.lng,p.lat],[d.lng,d.lat]]}),false);
});
test('unselected short Plus Codes cannot be geocoded against the wrong city',async()=>{
 const c=context();c.geocode=()=>{throw Error('Unexpected geocode')};
 await assert.rejects(c.resolveCabInput('J99Q+G3C, Pansua, Jharkhand',null),/Select the matching Plus Code/);
});
test('selection snapshot is available to the booking UI',()=>{
 assert.match(read('cab-selected-ui-v3.js'),/goCabHome,getSelectedLocations/);
 assert.match(src,/getSelectedLocations\?\.\(\)/);
 assert.match(read('cab-entry-capture-final-v1.js'),/const ASSET_V='20270101-cab-tour-destinations-v3'/);
});
