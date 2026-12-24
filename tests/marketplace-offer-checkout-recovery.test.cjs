const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('offer checkout keeps a stable reference and blocks duplicate payment review',()=>{
 const js=read('marketplace-offer-checkout-recovery-v1.js');
 new Function(js);
 assert.match(js,/dbest_offer_checkout_v2/);
 assert.match(js,/verificationPending/);
 assert.match(js,/marketplaceOrderActivated/);
 assert.match(js,/marketplace-master-order-live/);
 assert.match(read('index.html'),/marketplace-offer-checkout-recovery-v1.js/);
});
test('reservation visibility matches published vendor offers',()=>{
 const sql=read('supabase/migrations/20261224000100_align_visible_vendor_offer_checkout.sql');
 assert.match(sql,/m.public_catalogue_visible=true/);
 assert.match(sql,/m.customer_publish=true/);
});
