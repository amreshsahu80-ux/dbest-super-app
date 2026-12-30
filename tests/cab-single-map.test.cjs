const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8');
test('cab enhancements leave pickup map rendering to the selected UI',()=>{
 const enhancement=read('cab-planned-ui-v2.js'),selected=read('cab-selected-ui-v3.js');
 assert.doesNotThrow(()=>new Function(enhancement));
 assert.doesNotThrow(()=>new Function(selected));
 assert.doesNotMatch(enhancement,/createElement\(['"]div['"]\);map\.id=['"]dbestCabEntryMapWrap/);
 assert.doesNotMatch(enhancement,/function renderEntryMap\(/);
 assert.match(enhancement,/getElementById\('dbestCabEntryMapWrap'\)\?\.remove\(\)/);
 assert.match(selected,/wrap\.querySelector\('\.cab6HomeMap'\)/);
 assert.match(selected,/function renderEntryMap\(/);
});
