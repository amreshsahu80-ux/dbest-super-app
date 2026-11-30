const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resolveGst,productTax}=require('../lib/gst-classifier.cjs');
const entry={hsnSac:'0101.21',ratePercent:5,taxInclusive:false,effectiveFrom:'2026-01-01',reviewed:true,source:'reviewed QA fixture'};

test('GST resolver matches reviewed effective classifications by exact HSN',()=>{
 const result=resolveGst({product:{hsn_sac:'010121',tax_inclusive:false,name:'Unrelated name'},registry:[entry],asOf:'2026-11-30'});
 assert.equal(result.status,'verified');assert.equal(result.ratePercent,5);assert.equal(result.taxInclusive,false);
});
test('GST resolver never guesses from product name or broad marketplace category',()=>{
 assert.equal(resolveGst({product:{name:'QA Phone',marketType:'electronics'},registry:[entry]}).status,'review_required');
 assert.equal(resolveGst({product:{hsnSac:'010121'},registry:[{...entry,reviewed:false}]}).status,'review_required');
});
test('GST resolver blocks conflicting rates and missing inclusive/exclusive metadata',()=>{
 const conflict=resolveGst({product:{hsnSac:'010121',taxInclusive:false},registry:[entry,{...entry,ratePercent:12}]});
 assert.equal(conflict.reason,'conflicting_tax_classifications');
 assert.equal(resolveGst({product:{hsnSac:'010121'},registry:[entry]}).reason,'tax_inclusive_unknown');
});
test('tax math handles inclusive and exclusive prices without inventing rates',()=>{
 assert.deepEqual(productTax({unitPrice:100,qty:2,gstRatePercent:5,taxInclusive:false}),{tax:10,net:200,gross:210});
 assert.deepEqual(productTax({unitPrice:105,qty:2,gstRatePercent:5,taxInclusive:true}),{tax:10,net:200,gross:210});
 assert.throws(()=>productTax({unitPrice:10,qty:1,gstRatePercent:5,taxInclusive:null}),/tax_inclusive_flag_required/);
});
