const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../lib/live-cart-revalidate.mjs');

test('preview cart revalidates offers and requests authoritative delivery quote',async()=>{
 const {revalidateCart}=await load();const calls=[];
 const fake=async(url,options)=>{
  calls.push(String(url));
  if(String(url).includes('marketplace-local-catalog-live'))return {ok:true,json:async()=>({ok:true,products:[{id:'p1',vendor_id:'v1',market_type:'grocery',name:'Rice',price:50,mrp:55,stock:8,active:true,image_url:null}],vendors:[{id:'v1',name:'Test Grocery',type:'grocery',distance_km:2}]})};
  return {ok:true,json:async()=>({ok:true,totalDeliveryFee:30,rows:[{vendorId:'v1',vendorName:'Test Grocery',marketType:'grocery',distanceKm:2,fee:30}],rules:{grocery:{rate_per_km:15}}})};
 };
 const cart=await revalidateCart({lat:22,lng:85,items:[{id:'p1',vendor_id:'v1',name:'Rice',market_type:'grocery',quantity:2}]},'public-test-key',fake,{catalogueUrl:'https://qa.supabase.co/functions/v1/marketplace-local-catalog-live',deliveryRulesUrl:'https://qa.supabase.co/functions/v1/marketplace-delivery-rules'});
 assert.equal(cart.subtotal_paise,10000);assert.equal(cart.deliveryQuote.total,30);assert.equal(cart.deliveryQuote.source,'marketplace-delivery-rules');assert.equal(cart.orderable,false);assert.equal(cart.paymentEnabled,false);assert.equal(calls.length,2);
});

test('cart denies fallback to hard-coded delivery estimates',async()=>{
 const {revalidateCart}=await load();await assert.rejects(()=>revalidateCart({lat:22,lng:85,items:[{id:'p1',vendor_id:'v1',name:'Rice',market_type:'grocery',quantity:1}]},'key',async()=>({ok:true,json:async()=>({ok:true,products:[{id:'p1',vendor_id:'v1',market_type:'grocery',name:'Rice',price:50,stock:8,active:true}],vendors:[{id:'v1',name:'Test',type:'grocery',distance_km:2}]})}),{catalogueUrl:'https://qa.supabase.co/functions/v1/marketplace-local-catalog-live',deliveryRulesUrl:''}),/delivery_rules_not_configured/);
});
