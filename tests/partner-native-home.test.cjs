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

test('Partner home alerts reflect native consent and permission state',()=>{
  const push=fs.readFileSync('android-app/app/src/main/java/com/dbest4u/app/NativePushController.java','utf8');
  assert.match(java,/nativePush\.bindPartnerHomeAlertButton\(notifications\)/);
  assert.match(java,/notifications\.setOnClickListener\(v -> \{ if \(nativePush != null\) nativePush\.showSettings\(\); \}\)/);
  assert.match(push,/boolean enabled\s*=\s*isEnabled\(\)\s*&&\s*permissionGranted\(\)/);
  assert.match(push,/partnerHomeAlertButton\.setText\(enabled \? "Alerts ON" : "Alerts OFF"\)/);
});

test('workspace Back and Home remain separate actions',()=>{
  const header=java.slice(java.indexOf('private LinearLayout makePartnerHeader()'));
  assert.match(header,/if \(webView\.canGoBack\(\)\) webView\.goBack\(\);\s*else showPartnerHome\(\);/);
  assert.match(header,/home\.setOnClickListener\(v -> showPartnerHome\(\)\)/);
});
test('WhatsApp preferences are inline after offers and retain consent action',()=>{
  const landing=java.slice(java.indexOf('private View makeHome()'));
  assert.match(landing,/addPartnerOffers\(page\);[\s\S]*?whatsapp\.setOnClickListener\(v -> showPartnerConsent\(true\)\);[\s\S]*?page\.addView\(whatsapp, new LinearLayout\.LayoutParams\(-1, dp\(48\)\)\);\s*return scroll;/);
});

test('workspace navigation retains accessible touch targets and flexible title',()=>{
  const header=java.slice(java.indexOf('private LinearLayout makePartnerHeader()'),java.indexOf('private void openPortal('));
  assert.match(header,/bar\.addView\(back, new LinearLayout\.LayoutParams\(dp\(48\), dp\(48\)\)\)/);
  assert.match(header,/bar\.addView\(home, new LinearLayout\.LayoutParams\(dp\(64\), dp\(48\)\)\)/);
  assert.match(header,/title\.setEllipsize\(android\.text\.TextUtils\.TruncateAt\.END\)/);
  assert.match(header,/bar\.addView\(title, new LinearLayout\.LayoutParams\(0, -2, 1\)\)/);
});
