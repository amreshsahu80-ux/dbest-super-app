const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const java=fs.readFileSync('android-app/app/src/main/java/com/dbest4u/app/MainActivity.java','utf8');
const gradle=fs.readFileSync('android-app/app/build.gradle','utf8');
test('Partner uses the Visual Hub landing and bundled art',()=>{
  for(const label of ['Partner Hub','Partner Success Stories','Partner Offers & Updates'])
    assert.ok(java.includes(label),label);
  for(const name of ['hub_store','hub_ride','hub_service','spot_vendor','spot_vaahak','spot_service'])
    assert.ok(java.includes('R.drawable.'+name),name);
  assert.ok(!java.includes('Your work. Your growth.'));
});
test('landing links use native home while role links keep their routes',()=>{
  assert.match(java,/isDbest\(incoming\) && !isPartnerLanding\(incoming\)/);
  assert.match(java,/isPartner\(\) && isPartnerLanding\(uri\)/);
  for(const route of ['/Vendor','/vaahak','/ServicePartnerDashboard','/partner?type=Vendor'])
    assert.ok(java.includes(route),route);
});
test('Partner version increments independently',()=>{
  const codes=gradle.match(/versionCode \(partnerBuild \? (\d+) : (\d+)\)/);
  assert.ok(codes);assert.ok(Number(codes[1])>=51);assert.ok(Number(codes[2])>=41);
  assert.match(gradle,/versionName \(partnerBuild \? '\d+\.\d+\.\d+' : '\d+\.\d+\.\d+'\)/);
});

test('all three partner story cards are visible in one row',()=>{
  assert.match(java,/spotlightNames = \{ "Vendor", "Vaahak", "Service Partner" \}/);
  assert.match(java,/cards\.addView\(card, new LinearLayout\.LayoutParams\(0, -2, 1f\)\)/);
  assert.match(java,/setImageResource\(spotlightImages\[i\]\)/);
  assert.match(java,/Illustrative partner journeys/);
});

test('Partner Home shows actual alert consent and permission state and opens settings',()=>{
  assert.match(java,/homeNotificationStatus\.setOnClickListener\(v -> showPartnerConsent\(true\)\)/);
  assert.match(java,/boolean optedIn = consent != null && consent\.optBoolean\("push"\)/);
  assert.match(java,/NotificationManagerCompat\.from\(this\)\.areNotificationsEnabled\(\)/);
  assert.match(java,/optedIn && allowed \? "On" : "Off"/);
  assert.match(java,/homeNotificationStatus\.setText\("Alerts\\n" \+ state\)/);
  assert.match(java,/homeNotificationStatus\.setContentDescription/);
});

test('workspace Back follows history and Home returns directly to native landing',()=>{
  assert.match(java,/back\.setOnClickListener\(v -> \{\s*if \(webView\.canGoBack\(\)\) webView\.goBack\(\);\s*else showPartnerHome\(\);\s*\}\);/);
  assert.match(java,/home\.setOnClickListener\(v -> showPartnerHome\(\)\);/);
  assert.match(java,/clearPartnerHistory = true;/);
  assert.match(java,/partnerHeader\.setVisibility\(View\.GONE\);/);
});

 test('Partner native landing hides web content and native floating notification dock',()=>{
  const push=fs.readFileSync('android-app/app/src/main/java/com/dbest4u/app/NativePushController.java','utf8');
  const refresh=push.split('public void refreshVisibility()')[1].split('// The website')[0];
  assert.match(refresh,/com\.dbest4u\.partner/);
  assert.match(refresh,/dock\.setVisibility\(View\.GONE\);[\s\S]*?whatsappProxy\.setVisibility\(View\.INVISIBLE\);/);
  const home=java.split('private void showPartnerHome()')[1].split('private JSONObject partnerConsent()')[0];
  assert.match(home,/webView\.setVisibility\(View\.GONE\);/);
});

 test('workspace Back and Home retain 48dp minimum touch height',()=>{
  assert.match(java,/bar\.addView\(back, new LinearLayout\.LayoutParams\(dp\(48\), dp\(48\)\)\)/);
  assert.match(java,/bar\.addView\(home, new LinearLayout\.LayoutParams\(dp\(64\), dp\(48\)\)\)/);
});
