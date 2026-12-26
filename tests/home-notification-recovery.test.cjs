const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','home-notifications-v14.js'),'utf8');
function setup(fetch){
 let tokenValue='first',now=1000;
 class Clock extends Date{static now(){return now}}
 const ctx={window:{DBEST_RUNTIME_CONFIG:{supabaseUrl:'https://example.test',supabasePublishableKey:'public'}},
  Date:Clock,AbortController,fetch,setTimeout,clearTimeout,Math,Promise,
  dialog:null,lastToken:'',items:[],scope:'',read:new Set(),failed:false,loading:null,rejectedToken:'',nextAttempt:0,failures:0,
  token:()=>tokenValue,badge(){},render(){},loadRead(){}};
 vm.createContext(ctx);vm.runInContext(src.slice(src.indexOf('async function refresh(){'),src.indexOf('function mount(){')),ctx);
 return {ctx,setToken:v=>{tokenValue=v},advance:n=>{now+=n}};
}
test('unauthorized token stops polling until the session changes',async()=>{
 let calls=0;const x=setup(async()=>{calls++;return {status:401,ok:false}});
 await x.ctx.refresh();await x.ctx.refresh();assert.equal(calls,1);assert.equal(x.ctx.failed,'auth');
 x.setToken('new');await x.ctx.refresh();assert.equal(calls,2);
});
test('network errors back off and recover',async()=>{
 let calls=0;const x=setup(async()=>{if(++calls===1)throw Error('offline');return {ok:true,status:200,json:async()=>({scope:'scope',items:[]})}});
 await x.ctx.refresh();await x.ctx.refresh();assert.equal(calls,1);x.advance(3001);await x.ctx.refresh();
 assert.equal(calls,2);assert.equal(x.ctx.failed,false);
});
