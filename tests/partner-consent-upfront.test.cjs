const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync('partner-consent-upfront-v2.js','utf8');

function boot(path,initial={},native=false){
  const values={...initial},timers=[],calls=[];
  const elements={};
  const form={elements:{push:{checked:false},wa:{checked:false},marketing:{checked:false}}};
  function element(tag){
    if(tag==='dialog')return {
      open:false,_nodes:{},addEventListener(){},
      querySelector(s){return s==='form'?form:(this._nodes[s]??={})},
      showModal(){this.open=true},close(){this.open=false}
    };
    return {style:{}};
  }
  const document={readyState:'complete',head:{append(){}},body:{append(el){if(el.id)elements[el.id]=el}},
    createElement:element};
  const localStorage={getItem:k=>values[k]??null,setItem:(k,v)=>{values[k]=v},removeItem:k=>{delete values[k]}};
  const window={DbestNativePartnerAlert:{setPushConsent:v=>calls.push(['native',v]),syncAccount:()=>calls.push(['sync'])},
    DBEST_PUSH:{setPartnerConsent:async v=>calls.push(['push',v])},
    DBEST_WHATSAPP:{status:async()=>({ok:true,mobile:'919876543210'}),saveConsent:async(...a)=>calls.push(['wa',...a])}};
  if(!native)delete window.DbestNativePartnerAlert;
  const ctx={window,document,localStorage,location:{pathname:path},navigator:{},
    setTimeout:f=>timers.push(f),setInterval(){},Date,alert(){}};
  vm.runInNewContext(source,ctx);
  return {window,values,timers,calls,elements,form};
}
test('only the Partner welcome screen automatically asks',()=>{
  for(const path of ['/Vendor','/vaahak','/ServicePartnerDashboard','/service-partner-onboarding-v3.html']){
    const app=boot(path);assert.equal(app.timers.length,0,path);
  }
  const home=boot('/partner');assert.equal(home.timers.length,1);
  home.timers[0]();assert.ok(home.elements.dbestPartnerConsent.open);
});
test('saved choices suppress the welcome prompt',()=>{
  const app=boot('/partner',{dbest_partner_consent_v1:JSON.stringify({push:true,wa:true})});
  assert.equal(app.timers.length,0);
});
test('one welcome action saves optional WhatsApp without collecting a phone number',async()=>{
  const app=boot('/partner');app.timers[0]();app.form.elements.wa.checked=true;
  await app.form.onsubmit({preventDefault(){}});
  assert.deepEqual(JSON.parse(app.values.dbest_partner_consent_v1),{push:false,wa:true,marketing:false,version:2});
  // This browser fixture has no Notification or PushManager support.
});
test('role sync uses the registered mobile for WhatsApp',async()=>{
  const app=boot('/vaahak',{dbest_partner_consent_v1:JSON.stringify({push:true,wa:true,marketing:false}),dbest_vaahak_live_token:'session'},true);
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(app.calls.some(x=>x[0]==='wa'&&x[1]==='919876543210'&&x[2]===true&&x[3]===false));
});
