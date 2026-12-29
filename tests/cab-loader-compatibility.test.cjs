const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('cab loader accepts the current selected cab UI version',()=>{
 const loader=fs.readFileSync('cab-planned-ui-v2.js','utf8');
 const selected=fs.readFileSync('cab-selected-ui-v3.js','utf8');
 const base=loader.match(/const BASE='([^']+)'/)[1];
 const version=selected.match(/const VERSION='([^']+)'/)[1];
 assert.equal(base,version);
 assert.match(loader,/a\.version===BASE/);
});
test('same-origin camera capture is allowed by the platform policy',()=>{
 const config=JSON.parse(fs.readFileSync('vercel.json','utf8'));
 const policy=config.headers.flatMap(h=>h.headers).find(h=>h.key==='Permissions-Policy');
 assert.match(policy.value,/camera=\(self\)/);
});
