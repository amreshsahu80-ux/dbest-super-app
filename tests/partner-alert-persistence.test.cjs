const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const java='android-app/app/src/main/java/com/dbest4u/app/';
test('partner monitor reconciles instead of disabling on transient missing sessions',()=>{
 const controller=read(java+'NativePushController.java');
 const monitor=controller.slice(controller.indexOf('private final Runnable sessionMonitor'),controller.indexOf('public NativePushController'));
 assert.match(monitor,/partner"\.equals\(activity\.getPackageName\(\)\)\) syncPartnerAccount/);
 assert.match(monitor,/else if \(bound\) accountBinding\.checkAccountContinuity/);
 const binding=read(java+'NativeAccountBinding.java');
 assert.match(binding,/if \(session\.isEmpty\(\)\) \{ connecting = false; return; \}/);
 assert.match(binding,/hash\.equals\(loggedOutHash\)/);
 assert.match(binding,/needs_reregister/);
 assert.match(binding,/deleteToken\(\)/);
});
test('expired FCM token cannot be re-enabled by heartbeat',()=>{
 const edge=read('supabase/functions/native-fcm-register/index.ts');
 assert.match(edge,/prior\?\.permission_status === "expired"/);
 assert.match(edge,/fcm_token_expired/);
});
test('reconnect button requests native recovery and restores consent',async()=>{
 const calls=[],nodes={};
 const box={classList:{contains:()=>true,add(){},remove(){}},style:{},replaceChildren:(...v)=>{box.children=v},append(){}};
 const context={window:null,localStorage:{getItem:()=> 'token'},document:{
  readyState:'complete',getElementById:id=>id==='dbestVaahakAlertStatus'?box:id==='globalStatus'?{textContent:'ONLINE'}:null,
  createElement:()=>({style:{},classList:{},textContent:''})},
  setInterval(){},console,Date,alert:m=>calls.push(m)};
 context.window=context;context.addEventListener=()=>{};
 context.DbestNativePartnerAlert={getPushStatus:()=>JSON.stringify({permission:true,firebase:true,enabled:false,bound:false}),reconnectAlerts:()=>calls.push('reconnect')};
 context.DBEST_PARTNER_CONSENT={pushAllowed:()=>true,enablePush:()=>calls.push('consent')};
 vm.runInNewContext(read('vaahak-alert-status-v1.js'),context);
 await box.children[1].onclick();
 assert.deepEqual(calls,['consent','reconnect']);
});
