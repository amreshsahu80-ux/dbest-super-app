const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const index=read('index.html'),html=read('index-26.html');
function client(fetch,online=true){
 const start=index.indexOf('function installHomeConfigClient(){'),end=index.indexOf('installHomeConfigClient();',start)+'installHomeConfigClient();'.length;
 assert.ok(start>=0&&end>start);
 const ctx={window:null,fetch,AbortController,navigator:{onLine:online},Date,Promise,console,
   setTimeout:(fn,ms)=>setTimeout(fn,Math.max(1,Math.round(ms/100))),clearTimeout};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(index.slice(start,end),ctx);return ctx;
}
const payload=()=>({ok:true,master:{modules:[
 {module_key:'car',enabled:true,visibility:'public'},
 {module_key:'rail',enabled:false,visibility:'public'},
 {module_key:'partner',enabled:true,visibility:'partner'},
 {module_key:'travel',enabled:true,visibility:'public'}]},
 config:{serviceControl:{travel:{visible:false},__visibilityV2:{sections:{rail:false}}}}});
const response=data=>({ok:true,json:async()=>data});
test('same-origin success avoids direct fallback and coalesces requests',async()=>{
 let calls=[];const ctx=client(async url=>{calls.push(url);return response(payload())});
 const a=ctx.DBEST_GET_HOME_CONFIG(),b=ctx.DBEST_GET_HOME_CONFIG();assert.equal(a,b);
 const result=await a;assert.equal(result.master.modules.length,4);assert.equal(calls.length,1);
});
test('slow proxy can recover through direct fallback',async()=>{
 let aborted=false,calls=[];const ctx=client((url,opt)=>{
  calls.push(url);if(url.startsWith('/'))return new Promise((resolve,reject)=>opt.signal.addEventListener('abort',()=>{aborted=true;reject(Error('aborted'))}));
  return Promise.resolve(response(payload()));
 });
 await ctx.DBEST_GET_HOME_CONFIG();assert.equal(calls.length,2);assert.equal(aborted,true);
});
test('invalid and incomplete settings fail closed, then can recover',async()=>{
 let good=false;const ctx=client(async()=>response(good?payload():{ok:true,master:{modules:[{}]},config:{}}));
 await assert.rejects(ctx.DBEST_GET_HOME_CONFIG());good=true;await ctx.DBEST_GET_HOME_CONFIG();
 assert.equal(ctx.DBEST_HOME_DIAGNOSTICS.stage,'ready');
});
test('offline rejects promptly without network calls',async()=>{
 const ctx=client(()=>{throw Error('unexpected network')},false);
 await assert.rejects(ctx.DBEST_GET_HOME_CONFIG(),/offline/);assert.equal(ctx.DBEST_HOME_DIAGNOSTICS.lastFailure,'offline');
});
function home(){
 let now=100000,throwRender=false,events=[],renders=0;
 class Clock extends Date{static now(){return now}}
 const ctx={window:null,Date:Clock,Math,console,Set,Map,JSON,Promise,AbortController,navigator:{onLine:true},
  setTimeout:()=>1,clearTimeout(){},addEventListener(){},dispatchEvent:e=>events.push(e.type),
  Event:class{constructor(type){this.type=type}},
  document:{hidden:false,addEventListener(){},getElementById(){return null},documentElement:{classList:{contains:()=>true,remove(){}}}},
  builtInServices:[['car'],['rail'],['travel'],['partner']],services:[['car'],['rail'],['travel'],['partner']],
  serviceControl:{},customServices:[],tiers:{},T:{},masterDesign:{},liveMediaMap:{},
  localStorage:{setItem(){}},applyServiceControl(){},applyMasterDesign(){},
  liveOwnerConfig:null,initialOwnerSyncDone:false,
  render(){renders++;if(throwRender)throw Error('render failed')},
  DBEST_HOME_DIAGNOSTICS:{lastSuccessAt:now},DBEST_GET_HOME_CONFIG:async()=>({master:payload().master,owner:payload().config})
 };
 ctx.window=ctx;vm.createContext(ctx);
 const vis=html.slice(html.indexOf('function serviceVisible(id)'),html.indexOf('const externalIds='));
 const sync=html.slice(html.indexOf('let ownerSyncBusy=false'),html.indexOf('window.syncOwnerMasterConfig='));
 vm.runInContext(vis+'\n'+sync,ctx);
 return {ctx,events,advance:n=>{now+=n},failRender:v=>{throwRender=v},renders:()=>renders};
}
test('only public enabled and Owner-visible services appear',async()=>{
 const x=home();assert.equal(x.ctx.serviceVisible('car'),false);
 await x.ctx.syncOwnerMasterConfig(true);
 assert.equal(x.ctx.serviceVisible('car'),true);
 for(const id of ['rail','travel','partner','unknown'])assert.equal(x.ctx.serviceVisible(id),false,id);
});
test('expired settings hide tiles and a successful refresh restores them',async()=>{
 const x=home();await x.ctx.syncOwnerMasterConfig(true);x.advance(300001);x.ctx.expireHomeVisibility();
 assert.equal(x.ctx.serviceVisible('car'),false);
 await x.ctx.syncOwnerMasterConfig(true);assert.equal(x.ctx.serviceVisible('car'),true);assert.ok(x.renders()>=3);
});
test('a render failure rolls back visibility and allows retry',async()=>{
 const x=home();x.failRender(true);await x.ctx.syncOwnerMasterConfig(true);
 assert.equal(x.ctx.serviceVisible('car'),false);
 x.failRender(false);await x.ctx.syncOwnerMasterConfig(true);assert.equal(x.ctx.serviceVisible('car'),true);
});
test('failed refresh retains verified settings until their deadline',async()=>{
 const x=home();await x.ctx.syncOwnerMasterConfig(true);
 x.ctx.DBEST_GET_HOME_CONFIG=async()=>{throw Error('offline')};
 await x.ctx.syncOwnerMasterConfig(true);assert.equal(x.ctx.serviceVisible('car'),true);
 x.advance(300001);x.ctx.expireHomeVisibility();assert.equal(x.ctx.serviceVisible('car'),false);
});
test('home presentation is bundled and shell errors have recovery',()=>{
 assert.match(html,/id="dbest-home-journey-inline"/);
 assert.match(index,/async function loadApplicationShell/);
 assert.doesNotMatch(index,/src="\.\/home-journey-v16\.js/);
});
