const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../vendor-master-catalogue-live-v1.js'),'utf8');
function fixture(token='a'.repeat(40),fail=false){
 const calls=[],nodes=[],observers=[];
 class Node{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.classes=new Set();this.hidden=false;this.isConnected=true;nodes.push(this);
   this.classList={contains:c=>this.classes.has(c),add:c=>this.classes.add(c),remove:c=>this.classes.delete(c)}}
  set className(s){this.classes=new Set(s.split(/\s+/))}get className(){return [...this.classes].join(' ')}
  append(...xs){this.children.push(...xs)}prepend(x){this.children.unshift(x)}
  replaceChildren(...xs){this.children=xs}setAttribute(k,v){this.attrs[k]=v}removeAttribute(k){delete this.attrs[k]}
  querySelector(q){return q==='.card'?this.children.find(x=>x.classList?.contains('card')):null}
  click(){this.onclick?.()}scrollIntoView(){this.scrolled=true}
 }
 const make=(tag,id,cls)=>{const n=new Node(tag);n.id=id;n.className=cls||'';return n};
 const dash=make('section','dash'),current=make('section','panel-current','sectionPanel'),panel=make('section','panel-catalogue','sectionPanel hidden'),card=make('div','','card');
 panel.append(card);const nav=make('button','nav');nav.onclick=()=>{current.classList.add('hidden');panel.classList.remove('hidden')};
 const document={readyState:'complete',head:new Node('head'),createElement:t=>new Node(t),createDocumentFragment:()=>new Node('fragment'),createTextNode:t=>({textContent:t}),getElementById:id=>nodes.find(n=>n.id===id),querySelector:q=>q==='[data-bottom-section="catalogue"]'?nav:null,addEventListener(){}};
 const context={document,window:{addEventListener(){}},localStorage:{getItem:()=>token},MutationObserver:class{constructor(fn){this.fn=fn}observe(node){observers.push({node,fn:this.fn})}},AbortController,URLSearchParams,setTimeout,clearTimeout,requestAnimationFrame:f=>f(),
 fetch:async url=>{calls.push(String(url));if(fail)throw Error('network');return {ok:true,json:async()=>({ok:true,total:0,approvedCategories:[],items:[]})}}};
 vm.runInNewContext(source,context);return {document,nodes,calls,current,panel,nav,dash,observers};
}
const tick=()=>new Promise(r=>setTimeout(r,30));
test('home shows a floating shortcut without loading catalogue products',async()=>{
 const f=fixture();await tick();const shortcut=f.document.getElementById('dbestVendorCatalogueShortcut');
 assert.ok(shortcut);assert.equal(shortcut.hidden,false);assert.equal(f.calls.length,0);
 assert.equal(f.document.getElementById('dbestVendorMasterHome'),undefined);
 shortcut.click();await tick();assert.equal(f.panel.classList.contains('hidden'),false);
 assert.ok(f.calls.some(u=>u.includes('catalogueMode=discover')));
 f.observers.filter(o=>o.node===f.current).forEach(o=>o.fn());assert.equal(shortcut.hidden,true);
});
test('signed-out and hidden dashboards do not show the shortcut or request products',async()=>{
 const f=fixture('');await tick();assert.equal(f.document.getElementById('dbestVendorCatalogueShortcut').hidden,true);assert.equal(f.calls.length,0);
 const g=fixture();g.dash.classList.add('hidden');g.observers.filter(o=>o.node===g.dash).forEach(o=>o.fn());
 assert.equal(g.document.getElementById('dbestVendorCatalogueShortcut').hidden,true);
});
test('catalogue failures leave retry available after opening',async()=>{
 const f=fixture(undefined,true);f.document.getElementById('dbestVendorCatalogueShortcut').click();
 await new Promise(r=>setTimeout(r,650));
 const root=f.document.getElementById('dbestVendorMasterLive');const status=root.children[3];
 assert.equal(status.children[2].textContent,'Retry');
});
