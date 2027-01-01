const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname,'..','marketplace-delivery-address-v1.js'),'utf8');
const part = source.slice(source.indexOf('function mountAutocomplete('),source.indexOf('function mountCheckout('));
class Element {
 constructor(){this.children=[];this.listeners={};this.attrs={};this.dataset={};this.isConnected=true;this.value=''}
 setAttribute(k,v){this.attrs[k]=v}
 removeAttribute(k){delete this.attrs[k]}
 append(x){this.children.push(x)}
 replaceChildren(){this.children=[]}
 insertAdjacentElement(_,x){this.next=x}
 addEventListener(k,f){(this.listeners[k]??=[]).push(f)}
 dispatchEvent(e){for(const f of this.listeners[e.type]||[])f(e)}
 focus(){document.activeElement=this}
}
const document={createElement:()=>new Element(),activeElement:null};
let timers=new Map(),next=0,requests=[],installed=[],opened=[];
const context={document,window:{DBEST_MEMBER_LIVE:{getToken:()=> 'token'}},Event:class{constructor(type){this.type=type}},
 setTimeout:f=>{timers.set(++next,f);return next},clearTimeout:i=>timers.delete(i),
 mountDeliveryAreaEstimator:()=>{},
 validDeliveryText:v=>String(v||'').trim().length>=4,
 deliverySearchAreas:async()=>[{lat:22.7,lng:85,radiusKm:15}],
 withinDeliveryAreas:()=>true,
 savedAddressPredictions:()=>[],localAddressPredictions:async()=>[],
 sellerAddressPredictions:()=>[],
 googleDeliveryPredictions:(q,areas)=>new Promise(resolve=>requests.push({q,resolve})),
 googleAddress:async (q,t,id)=>({proof:'signed',label:q,id}),
 installMatch:(_,q,v)=>{installed.push({q,v});return true},
 openPin:(...args)=>opened.push(args)};
vm.runInNewContext(part+';this.mount=mountAutocomplete',context);
const field=new Element(),form=new Element();
field.focus();context.mount(form,field,{});
async function flush(){await new Promise(resolve=>setImmediate(resolve))}
function input(v){field.value=v;field.dispatchEvent({type:'input'})}
function runTimer(){const list=[...timers.values()];timers.clear();for(const f of list)void f()}
(async()=>{
 input('Chak');runTimer();await flush();assert.equal(requests.length,1);
 input('Chakradharpur');runTimer();await flush();assert.equal(requests.length,2);
 requests[1].resolve([{id:'new',label:'Chakradharpur, Jharkhand'}]);await flush();
 assert.equal(field.next.children.length,1);
 requests[0].resolve([{id:'old',label:'Old result'}]);await flush();
 assert.equal(field.next.children[0].textContent,'Chakradharpur, Jharkhand');
 field.next.children[0].onclick();await flush();
 assert.equal(field.value,'Chakradharpur, Jharkhand');assert.equal(installed[0].v.id,'new');assert.equal(opened.length,0);
 input('abc');runTimer();await flush();assert.equal(requests.length,2);
 input('Ranchi');runTimer();await flush();requests[2].resolve([{id:'r',label:'Ranchi, India'}]);await flush();
 let prevented=false;field.dispatchEvent({type:'keydown',key:'ArrowDown',preventDefault(){prevented=true}});assert.ok(prevented);
 field.dispatchEvent({type:'keydown',key:'Enter',preventDefault(){}});await flush();assert.equal(installed[1].v.id,'r');
 console.log('Autocomplete debounce, stale response, selection and keyboard checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
