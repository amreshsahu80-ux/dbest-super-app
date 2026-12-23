const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const cab=fs.readFileSync(path.join(__dirname,'..','cab-selected-ui-v3.js'),'utf8');
const part=(a,b)=>{const i=cab.indexOf(a),j=cab.indexOf(b,i);assert.ok(i>=0&&j>i);return cab.slice(i,j)};
test('23.9 km uses competitive Bike/Auto and owner Sedan/SUV tariffs',()=>{
 const ctx={window:{addEventListener(){},DBEST_CAB_COMPETITIVE_FARES:require('../cab-competitive-fares-v1.js')},localStorage:{getItem:()=>null},S:{mode:'ride',tripType:'oneway',route:{km:23.9},nightHalt:false}};
 vm.createContext(ctx);vm.runInContext(part('const VEH=[','const S=')+part('function fare(v){','// No confirmed online')+';globalThis.result=VEH.map(fare)',ctx);
 assert.deepEqual(Array.from(ctx.result),[169,286,515,670]);
});
test('Cab navigation has one labelled control at each edge',()=>{
 assert.match(cab,/cab6AccessibleNav/);
 assert.match(cab,/justify-self:start!important/);
 assert.match(cab,/justify-self:end!important/);
 assert.match(cab,/button::after\{content:none!important/);
});
