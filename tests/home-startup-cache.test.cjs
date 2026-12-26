const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const start=html.indexOf('function installHomeConfigClient(){'),end=html.indexOf('installHomeConfigClient();')+'installHomeConfigClient();'.length;
const source=html.slice(start,end);
function setup(){
 const storage=new Map(),localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
 const window={},config={ok:true,master:{modules:[{module_key:'car',enabled:true,visibility:'public'}],content:[],media:[],design:{}},config:{serviceControl:{car:{visible:true},__visibilityV2:{sections:{car:true}}},payout:{self:1}}};
 const ctx={window,localStorage,navigator:{onLine:true},AbortController,setTimeout,clearTimeout,fetch:async()=>({ok:true,json:async()=>config})};
 vm.runInNewContext(source,ctx);return {window,storage,config};
}
test('only successful live settings populate a short-lived Home cache',async()=>{const {window,storage}=setup();assert.equal(window.DBEST_READ_HOME_CACHE(),null);await window.DBEST_GET_HOME_CONFIG();const entry=window.DBEST_READ_HOME_CACHE();assert.ok(entry);assert.equal(entry.data.owner.payout,undefined);assert.ok(entry.expiresAt>Date.now());const key='dbest_home_public_snapshot_v1',raw=JSON.parse(storage.get(key));raw.savedAt=Date.now()-21000;storage.set(key,JSON.stringify(raw));assert.equal(window.DBEST_READ_HOME_CACHE(),null)});
test('rejects malformed and future cache entries',async()=>{const {window,storage}=setup();await window.DBEST_GET_HOME_CONFIG();const key='dbest_home_public_snapshot_v1',raw=JSON.parse(storage.get(key));raw.savedAt=Date.now()+10000;storage.set(key,JSON.stringify(raw));assert.equal(window.DBEST_READ_HOME_CACHE(),null);raw.savedAt=Date.now();raw.data.owner.serviceControl.__visibilityV2.sections.car='yes';storage.set(key,JSON.stringify(raw));assert.equal(window.DBEST_READ_HOME_CACHE(),null)});
