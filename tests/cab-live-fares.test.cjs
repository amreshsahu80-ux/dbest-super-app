const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const cab=read('cab-selected-ui-v3.js');
function part(a,b){const i=cab.indexOf(a),j=cab.indexOf(b,i);assert.ok(i>=0&&j>i);return cab.slice(i,j)}
test('one-way fares use competitive estimates and owner tariffs for other vehicles',()=>{
 const ctx={window:{addEventListener(){},DBEST_CAB_COMPETITIVE_FARES:require('../cab-competitive-fares-v1.js')},localStorage:{getItem:()=>null},S:{mode:'ride',tripType:'oneway',route:{km:10},nightHalt:false},totalKm:()=>20,roundRules:()=>({sedan:{perKm:15,nightHalt:1000},suv:{perKm:18,nightHalt:1500}})};
 vm.createContext(ctx);
 vm.runInContext(part('const VEH=[','const S=')+part('function fare(v){','// No confirmed online')+';globalThis.check={applyFareConfig,fare,VEH};',ctx);
 const {applyFareConfig,fare,VEH}=ctx.check;
 assert.equal(applyFareConfig({vehicles:[]}),false);
 const config={surge:1,platformFee:15,taxPercent:0,vehicles:[['bike',30,8],['auto',50,12],['sedan',110,18],['suv',160,23]].map(([id,base,perKm])=>({id,base,perKm,minFare:base}))};
 assert.equal(applyFareConfig(config),true);
 assert.deepEqual(Array.from(VEH,v=>fare(v)),[70,119,305,405]);
 ctx.S.tripType='roundtrip';assert.equal(fare(VEH[2]),300);assert.equal(fare(VEH[3]),360);
 ctx.S.nightHalt=true;assert.equal(fare(VEH[2]),1300);assert.equal(fare(VEH[3]),1860);
});
test('live config synchronizes memory and rejects failed refresh',async()=>{
 let calls=0;const config={vehicles:[{id:'sedan',base:110,perKm:18,minFare:110}]};
 const ctx={window:{DBEST_RUNTIME_CONFIG:{supabaseUrl:'https://example.invalid'},dispatchEvent(){}},localStorage:{setItem(){},getItem(){return null}},sessionStorage:{getItem(){return ''}},CustomEvent:class{},console:{warn(){}},setInterval:()=>1,clearInterval(){},fetch:async()=>{calls++;return {ok:calls===1,json:async()=>({config})}},rideConfig:{drivers:[]}};
 vm.createContext(ctx);vm.runInContext(read('ride-config-live-v1.js'),ctx);
 const api=ctx.window.DBEST_RIDE_CONFIG_LIVE;await api.load();assert.equal(ctx.rideConfig.vehicles[0].base,110);
 assert.equal(await api.load(),null);assert.equal(calls,2);
});
