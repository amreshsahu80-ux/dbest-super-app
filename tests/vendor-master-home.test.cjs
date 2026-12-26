const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../vendor-master-catalogue-live-v1.js'),'utf8');

function fixture(token='a'.repeat(40),fail=false){
 const calls=[],nodes=[];
 class Node{
  constructor(tag){this.isConnected=true;this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.classes=new Set();nodes.push(this);
   this.classList={contains:c=>this.classes.has(c),add:c=>this.classes.add(c),remove:c=>this.classes.delete(c)}}
  set className(s){this.classes=new Set(s.split(/\\s+/))}get className(){return [...this.classes].join(' ')}
  append(...xs){this.children.push(...xs)}prepend(x){this.children.unshift(x)}
  replaceChildren(...xs){this.children=xs}setAttribute(k,v){this.attrs[k]=v}removeAttribute(k){delete this.attrs[k]}
  querySelector(q){return q==='.card'?this.children.find(x=>x.classList?.contains('card')):null}
  click(){this.onclick?.()}scrollIntoView(){}
 }
 const make=(tag,id,cls)=>{const n=new Node(tag);n.id=id;n.className=cls||'';return n};
 const dash=make('section','dash'),current=make('section','panel-current','sectionPanel'),panel=make('section','panel-catalogue','sectionPanel hidden'),card=make('div','','card');
 panel.append(card);const nav=make('button','nav');nav.onclick=()=>{current.classList.add('hidden');panel.classList.remove('hidden')};
 const document={readyState:'complete',head:new Node('head'),createElement:t=>new Node(t),createTextNode:t=>({textContent:t}),getElementById:id=>nodes.find(n=>n.id===id),querySelector:q=>q==='[data-bottom-section="catalogue"]'?nav:null,addEventListener(){}};
 const context={document,window:{addEventListener(){}},localStorage:{getItem:()=>token},MutationObserver:class{observe(){}},AbortController,URLSearchParams,setTimeout,clearTimeout,requestAnimationFrame:f=>f(),
 fetch:async url=>{calls.push(String(url));if(fail)throw Error('network');return {ok:true,json:async()=>({ok:true,total:1,approvedCategories:['Restaurant'],items:[{sku:'SKU-R-0001',product_title:'Meal',category:'Restaurant'}]})}}};
 vm.runInNewContext(source,context);return {document,nodes,calls,current,panel,nav};
}
const tick=()=>new Promise(r=>setTimeout(r,30));
test('approved catalogue appears on home and opens full catalogue',async()=>{
 const f=fixture();await tick();const home=f.document.getElementById('dbestVendorMasterHome');
 assert.ok(home);assert.ok(f.calls.some(u=>u.includes('catalogueMode=discover')));
 const grid=home.children[3];assert.equal(grid.children.length,1);
 home.children[0].children[1].click();await tick();assert.ok(f.panel.classList.contains('hidden')===false);
});
test('signed-out home does not request vendor products',async()=>{
 const f=fixture('');await tick();assert.equal(f.calls.length,0);
});
test('network failure leaves a retry action',async()=>{
 const f=fixture(undefined,true);await tick();const home=f.document.getElementById('dbestVendorMasterHome');
 assert.equal(home.children[2].children[2].textContent,'Retry');
});
