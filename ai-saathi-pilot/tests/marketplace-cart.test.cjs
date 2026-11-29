const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../lib/marketplace-cart-fixture.mjs');
const fixture={mode:'synthetic-fixture',orderable:false,results:[{id:'rice',vendor_id:'a',name:'Rice',stock:5,price:60.25},{id:'oil',vendor_id:'b',name:'Oil',stock:2,price:120}]};
test('multi-vendor cart computes subtotal in paise without enabling payment',async()=>{
 const {prepareFixtureCart}=await load();
 const cart=prepareFixtureCart(fixture,[{id:'rice',vendor_id:'a',quantity:2},{id:'oil',vendor_id:'b',quantity:1}]);
 assert.equal(cart.subtotal_paise,24050);assert.equal(cart.items.length,2);assert.equal(cart.orderable,false);assert.equal(cart.paymentEnabled,false);assert.equal(cart.finalTotal,null);assert.equal(cart.deliveryFee,null);
});
test('rejects stock overflow, wrong vendor, fractional quantity, duplicate and non-fixture cart',async()=>{
 const {prepareFixtureCart}=await load();
 const item={id:'rice',vendor_id:'a',quantity:1};
 for(const s of [{...item,quantity:6},{...item,vendor_id:'b'},{...item,quantity:1.5}])assert.throws(()=>prepareFixtureCart(fixture,[s]),/invalid_selection/);
 assert.throws(()=>prepareFixtureCart(fixture,[item,item]),/duplicate_selection/);
 assert.throws(()=>prepareFixtureCart({...fixture,orderable:true},[item]),/invalid_cart/);
});
