const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),h=read('index-26.html'),j=read('home-journey-v16.js');
function context(prefetch){
 const seen=[],ctx={AbortController,setTimeout,clearTimeout,DBEST_HOME_PREFETCH:Promise.resolve(prefetch),serviceControl:{rail:{visible:true}},builtInServices:[['car'],['travel'],['rail']],services:[['car'],['travel'],['rail']],customServices:[],tiers:{},localStorage:{setItem(){}},applyServiceControl(){},applyMasterDesign(){},dbestRevealHome(){},dbestHomeGateFailure(){seen.push('error')},render(){seen.push(['render',ctx.serviceVisible('travel'),ctx.serviceVisible('rail'),ctx.serviceVisible('car')])},dispatchEvent(){},addEventListener(){},Event:class{},console,DBEST_SUPABASE_URL:'https://example.test',DBEST_SUPABASE_KEY:'test',initialOwnerSyncDone:false,ownerSyncBusy:false,dbestLastOwnerConfigSignature:null,liveOwnerConfig:null};
 ctx.window=ctx;vm.createContext(ctx);
 const visible=h.slice(h.indexOf('function serviceVisible(id)'),h.indexOf('const externalIds='));
 const sync=h.slice(h.indexOf('async function syncOwnerMasterConfig('),h.indexOf('window.syncOwnerMasterConfig='));
 vm.runInContext(visible+'\n'+sync,ctx);return {ctx,seen};
}
test('no services are visible before live Owner settings arrive',()=>{
 const {ctx}=context(null);assert.equal(ctx.serviceVisible('car'),false);
});
test('live Owner visibility wins over enabled modules before first render',async()=>{
 const {ctx,seen}=context({master:{modules:[{module_key:'car',enabled:true},{module_key:'travel',enabled:true},{module_key:'rail',enabled:true}]},owner:{serviceControl:{travel:{visible:false},__visibilityV2:{sections:{rail:false}}}}});
 await ctx.syncOwnerMasterConfig(true);assert.deepEqual(seen,[['render',false,false,true]]);
});
test('failed configuration does not render default services',async()=>{
 const {ctx,seen}=context(null);ctx.fetch=async()=>{throw Error('offline')};await ctx.syncOwnerMasterConfig(true);assert.deepEqual(seen,['error']);assert.equal(ctx.serviceVisible('car'),false);
});
test('carousel skips hidden destinations and waits for verified settings',()=>{
 assert.match(j,/if\(!window.DBEST_HOME_CONFIG_READY\)return/);
 const part=j.slice(j.indexOf('function nextAvailable('),j.indexOf('function restartCarousel('));
 const ctx={artworks:Array(3),slideTargets:['car','travel','rail'],canGo:id=>id!=='travel'};vm.createContext(ctx);vm.runInContext(part,ctx);
 assert.equal(ctx.nextAvailable(0,1),2);
});
