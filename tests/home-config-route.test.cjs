const test=require('node:test'),assert=require('node:assert/strict');
const handler=require('../api/runtime-config.js');
const payload={ok:true,master:{modules:[{module_key:'car',enabled:true,visibility:'public'}]},config:{serviceControl:{__visibilityV2:{sections:{rail:false}}}}};
function response(){return {headers:{},code:0,body:null,setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(b){this.body=b;return this}}}
test('home route rejects writes',async()=>{const r=response();await handler({method:'POST',query:{mode:'home-config'}},r);assert.equal(r.code,405);assert.equal(r.headers.Allow,'GET')});
test('concurrent reads share one upstream request',async()=>{
 const original=global.fetch;let calls=0;
 try{global.fetch=async()=>{calls++;await new Promise(r=>setTimeout(r,10));return {ok:true,json:async()=>payload}};
 const a=response(),b=response();await Promise.all([handler({method:'GET',query:{mode:'home-config'}},a),handler({method:'GET',query:{mode:'home-config'}},b)]);
 assert.equal(calls,1);assert.equal(a.code,200);assert.equal(b.body.config.serviceControl.__visibilityV2.sections.rail,false);assert.match(a.headers['Cache-Control'],/no-store/);
 }finally{global.fetch=original}
});
test('malformed and failed upstream responses return retryable errors',async()=>{
 const original=global.fetch;
 try{for(const upstream of [{ok:true,json:async()=>({ok:true,master:{modules:[]},config:{}})},{ok:false}]){
 global.fetch=async()=>upstream;const r=response();await handler({method:'GET',query:{mode:'home-config'}},r);assert.equal(r.code,503);assert.equal(r.headers['Retry-After'],'3');
 }}finally{global.fetch=original}
});
