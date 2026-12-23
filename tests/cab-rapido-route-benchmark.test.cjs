const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const pricing=require('../cab-competitive-fares-v1.js');
test('same benchmark formula applies across routes and distances',()=>{
 assert.equal(pricing.fare('bike',10.2),71);
 assert.equal(pricing.fare('auto',10.2),121);
 assert.equal(pricing.fare('bike',23.9),169);
 assert.equal(pricing.fare('auto',23.9),286);
 for(const km of [1,5,10.2,23.9,50])for(const id of ['bike','auto']){
  const b=pricing.benchmark;
  assert.equal(pricing.fare(id,km),Math.max(1,Math.round(km*b[id]/b.distanceKm)-b.discount));
 }
});
test('invalid distances and other vehicles retain normal pricing',()=>{
 for(const km of [0,-1,NaN,Infinity])assert.equal(pricing.fare('bike',km),null);
 assert.equal(pricing.fare('sedan',10.2),null);
 assert.equal(pricing.fare('suv',10.2),null);
});
test('all Cab screens load the shared calculation',()=>{
 assert.match(read('index.html'),/cab-competitive-fares-v1\.js/);
 for(const f of ['cab-planned-ui-v2.js','cab-selected-ui-v3.js','index-26.html'])assert.match(read(f),/DBEST_CAB_COMPETITIVE_FARES\?\.fare/);
 assert.doesNotMatch(read('cab-planned-ui-v2.js'),/function routeBenchmarkFare/);
});
