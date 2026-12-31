const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const java = fs.readFileSync('android-app/app/src/main/java/com/dbest4u/app/MainActivity.java','utf8');
const gradle = fs.readFileSync('android-app/app/build.gradle','utf8');
test('only trusted main-frame failures receive the recovery panel', () => {
  assert.match(java,/request\.isForMainFrame\(\) && isSecureDbest\(request\.getUrl\(\)\)/);
  assert.match(java,/onReceivedError\(/);
  assert.match(java,/status == 502 \|\| status == 503 \|\| status == 504/);
});
test('automatic retries are bounded and limited to GET requests', () => {
  assert.match(java,/"GET"\.equalsIgnoreCase\(request\.getMethod\(\)\)/);
  assert.match(java,/safeRetry && transientError && webRetryCount < 2/);
  assert.match(java,/generation == webNavigationGeneration/);
});
test('recovery preserves login storage and offers a way home', () => {
  const section = java.slice(java.indexOf('private void hideWebFailurePanel'),java.indexOf('private boolean isPartner()'));
  assert.match(section,/Back to Partner Home/);
  assert.match(section,/retryWebPage\(target\)/);
  assert.doesNotMatch(section,/clearCache|clearHistory|removeAllCookies|deleteAllData|removeItem/);
});
test('partner release code advances', () => assert.ok(Number(gradle.match(/versionCode \(partnerBuild \? (\d+) : \d+\)/)?.[1]) >= 54));
