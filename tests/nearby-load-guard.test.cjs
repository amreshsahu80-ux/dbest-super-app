const test=require('node:test');
const assert=require('node:assert/strict');
const handler=require('../api/runtime-config.js');
function response(){return {headers:{},code:200,setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(v){this.body=v;return this}}}
async function nearby(lat,lng){const r=response();await handler({method:'GET',query:{mode:'nearby',lat:String(lat),lng:String(lng)}},r);return r}
test('50 identical searches share one Google request and avoid public fallback',async()=>{
 const original=global.fetch,old=process.env.GOOGLE_MAPS_SERVER_KEY;
 process.env.GOOGLE_MAPS_SERVER_KEY='test-key';let google=0,osm=0;
 global.fetch=async url=>{
  if(String(url).includes('places.googleapis.com')){google++;await new Promise(r=>setTimeout(r,20));return {ok:true,json:async()=>({places:[{displayName:{text:'Station'},location:{latitude:22.7,longitude:85.1}}]})}}
  osm++;return {ok:false,status:429};
 };
 try{const rows=await Promise.all(Array.from({length:50},()=>nearby(22.7,85.1)));
 assert.equal(google,1);assert.equal(osm,0);for(const r of rows){assert.equal(r.code,200);assert.equal(r.body.source,'google')}
 }finally{global.fetch=original;if(old===undefined)delete process.env.GOOGLE_MAPS_SERVER_KEY;else process.env.GOOGLE_MAPS_SERVER_KEY=old}
});
test('rate-limited public providers cool down across searches',async()=>{
 const original=global.fetch,old=process.env.GOOGLE_MAPS_SERVER_KEY,oldApi=process.env.GOOGLE_MAPS_API_KEY;
 delete process.env.GOOGLE_MAPS_SERVER_KEY;delete process.env.GOOGLE_MAPS_API_KEY;
 let osm=0;
 global.fetch=async()=>{osm++;return {ok:false,status:429}};
 try{const first=await nearby(0,0);assert.equal(first.code,503);assert.equal(osm,2);
 const second=await nearby(0,0.01);assert.equal(second.code,503);assert.equal(osm,2);
 }finally{global.fetch=original;if(old===undefined)delete process.env.GOOGLE_MAPS_SERVER_KEY;else process.env.GOOGLE_MAPS_SERVER_KEY=old;if(oldApi===undefined)delete process.env.GOOGLE_MAPS_API_KEY;else process.env.GOOGLE_MAPS_API_KEY=oldApi}
});
