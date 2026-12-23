const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('role workspaces omit promotional banners and retain live work',()=>{
 const vendor=read('vendor.html'),driver=read('vaahak-standalone-v2.html'),service=read('service-partner-free-account.js');
 assert.ok(!vendor.includes('<div class="vendorHero"><img'));
 assert.ok(!driver.includes('<div class="vhDashHero"><img'));
 assert.ok(!service.includes('<div class="spModernHero"><img'));
 assert.ok(vendor.includes('id="currentOrders"'));
 assert.ok(driver.includes('id="jobs"'));
 assert.ok(service.includes('spWorkspaceTitle'));
 assert.ok(read('service-partner-job-execution.js').includes('workspace.insertBefore(box,quick)'));
});
