const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=n=>fs.readFileSync(path.join(root,n),'utf8');
test('application inline scripts compile',()=>{
 for(const name of ['index.html','index-26.html']){
  const html=read(name);let count=0;
  for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)){
   if(m[1].trim()){new vm.Script(m[1],{filename:name});count++}
  }
  assert.ok(count>0,name);
 }
});
test('DOM work ignores unrelated typing and coalesces matching changes',()=>{
 let notify,frames=[],runs=0;
 class Observer{constructor(cb){notify=cb}observe(){}}
 const ctx={window:{},document:{documentElement:{}},MutationObserver:Observer,requestAnimationFrame:cb=>frames.push(cb)};
 vm.runInNewContext(read('global-back-navigation-v1.js').split('(function(){')[0],ctx);
 ctx.window.DBEST_DOM_WORK.watch('.page',()=>runs++);
 const node=(match=false)=>({nodeType:1,matches:()=>match,querySelector:()=>null});
 const record=(added=[],removed=[])=>({addedNodes:added,removedNodes:removed});
 notify([record([{nodeType:3},node()])]);assert.equal(frames.length,0);
 notify([record([node(true)])]);notify([record([],[node(true)])]);assert.equal(frames.length,1);
 frames.shift()();assert.equal(runs,1);
});
test('grocery search filters existing cards and restores them on clear',()=>{
 const html=read('index-26.html');
 const start=html.indexOf('function filterGroceryProducts('),end=html.indexOf('function productCardHtml(',start);
 assert.ok(start>=0&&end>start);
 const cards=['Milk dairy','Rice grains'].map(t=>({dataset:{},hidden:false,querySelector:()=>({textContent:t})}));
 let empty=null;
 const grid={querySelectorAll:()=>cards,querySelector:()=>empty,appendChild:e=>{empty=e;e.remove=()=>{empty=null}}};
 const input={value:'milk',closest:()=>({querySelector:()=>grid})};
 const ctx={document:{createElement:()=>({})}};
 vm.runInNewContext(html.slice(start,end),ctx);
 ctx.filterGroceryProducts(input);assert.deepEqual(cards.map(c=>c.hidden),[false,true]);
 input.value='unknown';ctx.filterGroceryProducts(input);assert.ok(empty);
 input.value='';ctx.filterGroceryProducts(input);assert.deepEqual(cards.map(c=>c.hidden),[false,false]);assert.equal(empty,null);
});
