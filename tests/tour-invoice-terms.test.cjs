const test=require('node:test');
const assert=require('node:assert/strict');
const {tourInvoiceTerms}=require('../server/tour-invoice-terms');
test('tour terms preserve quoted inclusions and exclusions',()=>{
 const t=tourInvoiceTerms({included:['Vehicle'],extras:['Parking']});
 assert.deepEqual(t.inclusions,['Vehicle']);
 assert.deepEqual(t.exclusions,['Parking']);
 assert.ok(t.conditions.some(x=>/cancellation/i.test(x)));
});
test('older quotes receive defaults without inventing cancellation charges',()=>{
 const t=tourInvoiceTerms(null);
 assert.ok(t.inclusions.includes('Vehicle and fuel'));
 assert.ok(t.exclusions.includes('Tolls'));
 assert.ok(t.conditions.some(x=>/not a GST tax invoice/.test(x)));
});
