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

test('workspace back control has a 48dp touch target',()=>{
  const header=java.split('private LinearLayout makePartnerHeader()')[1].split('private void openPortal(')[0];
  assert.match(header,/bar\.addView\(back, new LinearLayout\.LayoutParams\(dp\(48\), dp\(48\)\)\)/);
});

test('workspace Back and Home have distinct navigation behavior',()=>{
  const header=java.split('private LinearLayout makePartnerHeader()')[1].split('private void openPortal(')[0];
  assert.match(header,/back\.setOnClickListener\(v -> \{\s*if \(webView\.canGoBack\(\)\) webView\.goBack\(\);\s*else showPartnerHome\(\);\s*\}\);/);
  assert.match(header,/home\.setOnClickListener\(v -> showPartnerHome\(\)\);/);
  assert.match(header,/bar\.addView\(home, new LinearLayout\.LayoutParams\(dp\(64\), dp\(48\)\)\)/);
  assert.match(header,/back\.setContentDescription\("Go back"\)/);
  assert.match(header,/home\.setContentDescription\("Return to Partner Home"\)/);
});

test('home alerts status reflects consent and Android notification permission',()=>{
  assert.match(java,/boolean optedIn = consent != null && consent\.optBoolean\("push"\)/);
  assert.match(java,/NotificationManagerCompat\.from\(this\)\.areNotificationsEnabled\(\)/);
  assert.match(java,/String state = optedIn && allowed \? "On" : "Off"/);
  assert.match(java,/homeNotificationStatus\.setText\("Alerts\\n" \+ state\)/);
  assert.match(java,/homeNotificationStatus\.setOnClickListener\(v -> showPartnerConsent\(true\)\)/);
  assert.match(java,/brand\.addView\(homeNotificationStatus, new LinearLayout\.LayoutParams\(dp\(72\), dp\(48\)\)\)/);
  for(const method of ['private void showPartnerHome()', 'private void savePartnerConsent(String raw)', 'protected void onResume()']) {
    const body=java.split(method)[1];
    assert.ok(body && body.slice(0,2000).includes('refreshHomeNotificationStatus();'),method);
  }
});

test('home header reserves fixed accessible controls and flexible logo width',()=>{
  const home=java.split('private View makeHome()')[1].split('private final android.os.Handler offersHandler')[0];
  assert.match(home,/brand\.addView\(logo, new LinearLayout\.LayoutParams\(0, dp\(48\), 1\)\)/);
  assert.match(home,/brand\.addView\(homeNotificationStatus, new LinearLayout\.LayoutParams\(dp\(72\), dp\(48\)\)\)/);
  assert.match(home,/brand\.addView\(privacy, new LinearLayout\.LayoutParams\(dp\(48\), dp\(48\)\)\)/);
  assert.match(home,/logo\.setScaleType\(ImageView\.ScaleType\.FIT_CENTER\)/);
});

test('compact landing preserves all role cards and their onboarding routes',()=>{
  const home=java.split('private View makeHome()')[1].split('private final android.os.Handler offersHandler')[0];
  assert.match(home,/boolean compact = width < 340/);
  for(const [role,route,join] of [['Vendor','/Vendor','/partner?type=Vendor'],['Vaahak','/vaahak','/partner?type=Vaahak'],['Service Partner','/ServicePartnerDashboard','/partner?type=Service%20Partner']]) {
    const cards=home.split('roleTile("'+role+'"').slice(1);
    assert.equal(cards.length,role==='Service Partner'?1:2,role);
    for(const card of cards) assert.ok(card.split('));')[0].includes('"'+route+'", "'+join+'"'),role);
  }
  assert.match(home,/page\.addView\(brand\);\s*space\(page, 8\);/);
  assert.match(home,/heroText\.setPadding\(dp\(17\), dp\(8\), dp\(76\), dp\(8\)\)/);
});
