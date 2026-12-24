const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const agreement=read('vaahak-agreement-dashboard-entry.js'),wallet=read('vaahak-wallet-ui-v1.js');
test('agreement label is stable across repeated status responses',()=>{
 const part=agreement.slice(agreement.indexOf('function updateButton('),agreement.indexOf('function loadWallet('));
 let writes=0,label='';const btn={style:{background:'',color:''},get textContent(){return label},set textContent(v){writes++;label=v}};
 const ctx={document:{querySelector:()=>btn}};vm.createContext(ctx);vm.runInContext(part+';this.update=updateButton',ctx);
 ctx.update({agreement_partner_signed_at:'2026-01-01'},btn);ctx.update({agreement_partner_signed_at:'2026-01-01'},btn);
 assert.equal(writes,1);ctx.update({},btn);assert.equal(writes,2);
});
test('agreement observer ignores unrelated dashboard mutations after installation',()=>{
 let observer,scheduled=0;const ctx={window:{},document:{documentElement:{},querySelector:s=>s.includes('wallet-ui')?{}:{},},location:{pathname:'/Vaahak'},MutationObserver:class{constructor(cb){observer=cb}observe(){}},setTimeout:()=>++scheduled,clearTimeout:()=>{},setInterval:()=>{},localStorage:{getItem:()=> 'token'}};
 ctx.window.DBEST_RUNTIME_CONFIG={supabaseUrl:'https://example.test',supabasePublishableKey:'test'};vm.createContext(ctx);vm.runInContext(agreement,ctx);const initial=scheduled;observer();observer();assert.equal(scheduled,initial);
});
test('going offline remains available if wallet status is unavailable',async()=>{
 const part=wallet.slice(wallet.indexOf('function wrapOnline('),wallet.indexOf('function wrapLoad('));let calls=0;
 const ctx={window:{toggleOnline:async()=>{calls++}},document:{getElementById:()=>({textContent:'Go Offline'})},post:async()=>{throw Error('wallet unavailable')}};
 vm.createContext(ctx);vm.runInContext(part+';wrapOnline()',ctx);await ctx.window.toggleOnline();assert.equal(calls,1);
});
test('wallet observer does not refresh on every dashboard mutation',()=>{
 const observer=wallet.slice(wallet.indexOf('const mo=new MutationObserver'),wallet.indexOf('window.addEventListener(\'dbest-vaahak-status\''));
 assert.ok(!observer.includes('refresh('));assert.ok(!wallet.includes('inject();wrapOnline();wrapLoad();'));
});
