// Exercise the real home route with a simulated upstream. Loopback only.
const http = require('node:http');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const nativeFetch = globalThis.fetch;
let upstreamCalls = 0;
let fail = false;
globalThis.fetch = async (url) => {
  assert.match(String(url), /\/functions\/v1\/owner-control-live$/);
  upstreamCalls++;
  await new Promise(resolve => setTimeout(resolve, 40));
  if (fail) return {ok:false};
  return {ok:true, json:async()=>({ok:true,master:{modules:[{id:'test'}]},config:{serviceControl:{__visibilityV2:{sections:{}}}}})};
};
const handler = require('../../api/runtime-config.js');
const server = http.createServer(async (req,res) => {
  res.status = code => {res.statusCode=code;return res};
  res.json = value => {res.end(JSON.stringify(value));return res};
  req.query = Object.fromEntries(new URL(req.url,'http://localhost').searchParams);
  try { await handler(req,res); } catch {res.statusCode=500;res.end();}
});
async function main(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/api/runtime-config?mode=home-config';
  try {
    for(const count of [10,50,100,250]){
      const before=upstreamCalls, start=performance.now();
      const responses=await Promise.all(Array.from({length:count},async()=>{
        const response=await nativeFetch(url);
        assert.equal(response.status,200);
        assert.equal((await response.json()).ok,true);
      }));
      const calls=upstreamCalls-before;
      assert.ok(calls<count,'Concurrent requests should share upstream reads');
      console.log(JSON.stringify({requests:responses.length,upstreamCalls:calls,elapsedMs:Math.round(performance.now()-start)}));
    }
    fail=true;
    assert.equal((await nativeFetch(url)).status,503);
    fail=false;
    assert.equal((await nativeFetch(url)).status,200);
    console.log('Upstream failure and recovery passed');
  } finally { server.closeAllConnections(); await new Promise(resolve=>server.close(resolve)); globalThis.fetch=nativeFetch; }
}
main().catch(error=>{console.error(error);process.exitCode=1;server.closeAllConnections();server.close();});
