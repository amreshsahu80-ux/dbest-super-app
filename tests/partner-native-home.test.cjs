const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const java=fs.readFileSync('android-app/app/src/main/java/com/dbest4u/app/MainActivity.java','utf8');
const gradle=fs.readFileSync('android-app/app/build.gradle','utf8');
test('Partner uses the Visual Hub landing and bundled art',()=>{
  for(const label of ['Partner Hub','Partner Success Stories','Partner Offers & Updates'])
    assert.ok(java.includes(label),label);
  for(const name of ['hub_store','hub_ride','hub_service','spot_vendor','spot_vaahak','spot_service','hub_bell'])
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
  assert.match(gradle,/partnerBuild \? 49 : 40/);
  assert.match(gradle,/partnerBuild \? '1\.0\.37' : '1\.0\.39'/);
});

