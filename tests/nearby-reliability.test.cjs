const test=require('node:test');
const assert=require('node:assert/strict');
const handler=require('../api/runtime-config.js');
function response(){return {headers:{},setHeader(k,v){this.headers[k]=v;return this},status(s){this.code=s;return this},json(v){this.body=v;return this}}}
const req={method:'GET',query:{mode:'nearby',lat:'22.7',lng:'85.1'}};
const ok=data=>({ok:true,json:async()=>data});
test('uses new Places endpoint with required field mask',async()=>{
 const original=global.fetch,old=process.env.GOOGLE_MAPS_SERVER_KEY;
 process.env.GOOGLE_MAPS_SERVER_KEY='test-key';
 let seen;
 global.fetch=async(url,opts)=>{
  if(String(url).includes('places.googleapis.com')){seen=opts;return ok({places:[{displayName:{text:'Station'},location:{latitude:22.7,longitude:85.1}}]})}
  return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true}));
 };
 try{const r=response();await handler(req,r);assert.equal(r.code,200);assert.equal(r.body.source,'google');assert.equal(seen.method,'POST');assert.equal(seen.headers['X-Goog-FieldMask'],'places.displayName,places.location');assert.equal(r.body.places[0].name,'Station')}
 finally{global.fetch=original;if(old===undefined)delete process.env.GOOGLE_MAPS_SERVER_KEY;else process.env.GOOGLE_MAPS_SERVER_KEY=old}
});
test('falls back to OSM when Google rejects the request',async()=>{
 const original=global.fetch;
 global.fetch=async url=>String(url).includes('places.googleapis.com')?{ok:false,status:403}:ok({elements:[{tags:{name:'Market'},center:{lat:22.7,lon:85.1}}]});
 try{const r=response();await handler(req,r);assert.equal(r.code,200);assert.equal(r.body.source,'openstreetmap');assert.equal(r.body.places[0].name,'Market')}
 finally{global.fetch=original}
});
test('rejects missing or invalid coordinates without contacting providers',async()=>{
 const original=global.fetch;global.fetch=async()=>{throw Error('unexpected fetch')};
 try{for(const query of [{mode:'nearby'},{mode:'nearby',lat:'',lng:'85'},{mode:'nearby',lat:'91',lng:'85'}]){const r=response();await handler({method:'GET',query},r);assert.equal(r.code,400)}}
 finally{global.fetch=original}
});
test('reports unavailability when all providers fail',async()=>{
 const original=global.fetch;global.fetch=async()=>({ok:false,status:503});
 try{const r=response();await handler({method:'GET',query:{mode:'nearby',lat:'0',lng:'0'}},r);assert.equal(r.code,503);assert.deepEqual(r.body.places,[])}
 finally{global.fetch=original}
});
test('uses bundled stations when all remote providers fail',async()=>{
 const original=global.fetch;global.fetch=async()=>({ok:false,status:503});
 try{const r=response();await handler({method:'GET',query:{mode:'nearby',lat:'27.25206',lng:'75.45165'}},r);assert.equal(r.code,200);assert.equal(r.body.source,'rail_directory');assert.ok(r.body.places.some(x=>x.name==='Badhal Railway Station'))}
 finally{global.fetch=original}
});
