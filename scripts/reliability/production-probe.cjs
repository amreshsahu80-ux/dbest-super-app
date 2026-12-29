// Read-only checks against the public production home. No credentials required.
const assert = require('node:assert/strict');
const {performance} = require('node:perf_hooks');
async function check(path,validate){
  const start=performance.now();
  const response=await fetch('https://dbest4u.com'+path,{signal:AbortSignal.timeout(15000),cache:'no-store'});
  assert.ok(response.ok,'HTTP '+response.status+' for '+path);
  await validate(response);
  console.log(JSON.stringify({path,status:response.status,elapsedMs:Math.round(performance.now()-start)}));
}
(async()=>{
  await check('/',async r=>assert.match(await r.text(),/<html[\s>]/i));
  await check('/api/runtime-config?mode=home-config',async r=>{
    const data=await r.json();
    assert.equal(data.ok,true);
    assert.ok(Array.isArray(data.master?.modules)&&data.master.modules.length);
    const sections=data.config?.serviceControl?.__visibilityV2?.sections;
    assert.ok(sections&&typeof sections==='object'&&!Array.isArray(sections));
  });
})().catch(error=>{console.error(error.message);process.exitCode=1;});
