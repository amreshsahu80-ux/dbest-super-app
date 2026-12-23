const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'../marketplace-vaahak-live-v2.js'),'utf8');
const core=src.slice(src.indexOf('const core=['),src.indexOf('function ready()'));
const normalize=src.slice(src.indexOf('function normalizeMarketTypes('),src.indexOf('function types()'));
const list=vm.runInNewContext(core+normalize+';normalizeMarketTypes');
test('Electronics appears with empty or older saved category lists',()=>{
 for(const saved of [null,[],[{id:'grocery'},{id:'restaurant'},{id:'digital'},{id:'medicine'}]]){
  const rows=list(saved);assert.equal(rows.filter(x=>x.id==='electronics').length,1);
  assert.equal(rows.find(x=>x.id==='electronics').title,'Electronics');
 }
});
test('saved aliases and case do not create duplicate Electronics cards',()=>{
 const rows=list([{id:' Electronic ',title:'Electronics'},{id:'ELECTRONICS'},{id:'custom',title:'Custom'},null]);
 assert.equal(rows.filter(x=>x.id==='electronics').length,1);
 assert.ok(rows.some(x=>x.id==='custom'));
 assert.equal(rows.find(x=>x.id==='electronics').delivery,true);
});
test('hub and category navigation use the same list',()=>{
 assert.match(src,/const ts=types\(\);sectionScreen/);
 assert.match(src,/ts\.map\(t=>/);
 assert.match(src,/openMarketplace\('\$\{esc\(t\.id\)\}'\)/);
});
