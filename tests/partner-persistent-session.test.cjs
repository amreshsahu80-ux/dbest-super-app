const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('native status and consent recovery use Android state',()=>{
 const push=read('android-app/app/src/main/java/com/dbest4u/app/NativePushController.java');
 for(const s of ['partnerAlertStatus','resumePartnerConsent','accountBinding.hasAccountBinding()','areNotificationsEnabled()'])assert.ok(push.includes(s),s);
 const main=read('android-app/app/src/main/java/com/dbest4u/app/MainActivity.java');
 for(const s of ['getPushStatus','prepareLogout','resumePartnerConsent'])assert.ok(main.includes(s),s);
});
test('role logout revokes sessions and Vaahak offers an actionable alert control',()=>{
 for(const [p,action] of [['vaahak-standalone-v2.html',"call('signout'"],['vendor.html',"api('signout'"],['service-partner-free-account.js',"action:'signout'"]]){
  const s=read(p);assert.ok(s.includes('beforeLogout'),p);assert.ok(s.includes(action),p);
 }
 const s=read('vaahak-alert-status-v1.js');assert.ok(s.includes('getPushStatus'));assert.ok(s.includes('Enable / reconnect alerts'));
});
