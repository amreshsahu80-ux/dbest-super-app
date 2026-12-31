const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base='android-app/app/src/main/java/com/dbest4u/app/';
const read=p=>fs.readFileSync(p,'utf8');
test('notification settings use one native flow for both apps',()=>{
 const push=read(base+'NativePushController.java'), activity=read(base+'MainActivity.java');
 const tap=push.slice(push.indexOf('private void onTap()'),push.indexOf('private void openSystemSettings()'));
 assert.match(tap,/setPositiveButton\(connected|setPositiveButton\("Turn off"/);
 assert.match(tap,/requestOrEnable\(\)/);
 assert.match(activity,/showNotificationOptions\(\)/);
 assert.match(activity,/saveNativePartnerPushChoice/);
 assert.match(read('partner-consent-upfront-v2.js'),/showNotificationOptions/);
});
test('stale token recovery precedes new registration and permission settings fallback',()=>{
 const push=read(base+'NativePushController.java');
 const request=push.slice(push.indexOf('private void requestOrEnable()'),push.indexOf('public void partnerConsent'));
 assert.ok(request.indexOf('forgetDeletedToken()')<request.lastIndexOf('enable()'));
 assert.match(request,/openSystemSettings\(\)/);
 assert.match(request,/shouldShowRequestPermissionRationale/);
 assert.doesNotMatch(push,/Keep this QA app open/);
});
test('registration checks opt-in before and after server request',()=>{
 const binding=read(base+'NativeAccountBinding.java');
 assert.match(binding,/boolean allowed = activity.getSharedPreferences/);
 assert.match(binding,/if \(ok && \(!activity.getSharedPreferences/);
 assert.match(binding,/Never authorize a prior member/);
});
test('expired tokens are refreshed for main and partner apps',()=>{
 const binding=read(base+'NativeAccountBinding.java');
 assert.match(binding,/if \(tokenExpired\) \{/);
 assert.doesNotMatch(binding,/if \(tokenExpired && partnerBuild\(\)\)/);
 assert.match(binding,/if \(deleted\.isSuccessful\(\)\)/);
});
test('notification settings display app version and connection feedback',()=>{
 const push=read(base+'NativePushController.java');
 assert.match(push,/BuildConfig\.VERSION_CODE/);
 assert.match(push,/accountBinding\.registrationNotice\(\)/);
});
