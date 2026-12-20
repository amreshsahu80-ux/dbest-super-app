const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync('partner-request-sound-v1.js', 'utf8');
function setup(path, native = false) {
  const timers = new Map(), storage = new Map(), vibrations = [], stopped = [];
  let serial = 0, pulses = 0;
  const param = {setValueAtTime(){}, exponentialRampToValueAtTime(){}};
  class AudioContext {
    constructor(){this.state='running';this.currentTime=0;this.destination={}}
    createOscillator(){return {frequency:{},connect(){},start(){pulses++},stop(){}}}
    createGain(){return {gain:param,connect(){},disconnect(){}}}
  }
  const ctx = {location:{pathname:path},AudioContext,document:{readyState:'loading',addEventListener(){}},
    window:null,navigator:{vibrate:v=>vibrations.push(v)},sessionStorage:{
      getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
    setInterval:(f,ms)=>{const id=++serial;timers.set(id,{f,ms,repeat:true});return id},
    setTimeout:(f,ms)=>{const id=++serial;timers.set(id,{f,ms});return id},
    clearInterval:id=>timers.delete(id),clearTimeout:id=>timers.delete(id)};
  ctx.window=ctx;ctx.addEventListener=()=>{};
  if(native)ctx.DbestNativePartnerAlert={stop:id=>stopped.push(id)};
  vm.runInNewContext(source,ctx);
  return {ctx,timers,vibrations,stopped,pulses:()=>pulses};
}
for(const path of ['/Vendor','/vaahak','/ServicePartnerDashboard']) {
  test(path+' repeats for at most ten seconds and deduplicates',()=>{
    const s=setup(path), api=s.ctx.DBEST_PARTNER_REQUEST_SOUND;
    api.start('request-1');
    assert.ok(s.pulses()>0);
    const interval=[...s.timers.values()].find(t=>t.repeat);
    const end=[...s.timers.values()].find(t=>!t.repeat);
    assert.equal(end.ms,10000);
    const before=s.pulses();interval.f();assert.ok(s.pulses()>before);
    end.f();assert.equal(s.timers.size,0);
    api.start('request-1');assert.equal(s.timers.size,0);
  });
}
test('decision stops matching alert and forwards authoritative id to Android',()=>{
  const s=setup('/ServicePartnerDashboard',true);
  s.ctx.DBestPartnerAlerts.postMessage('TX-1','job-uuid');
  assert.deepEqual(s.stopped,['job-uuid']);
});
