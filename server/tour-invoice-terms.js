function list(values,fallback){
 if(!Array.isArray(values)||!values.length)return fallback;
 const result=values.filter(v=>typeof v==='string'&&v.trim()).slice(0,8).map(v=>v.trim().slice(0,180));
 return result.length?result:fallback;
}
function tourInvoiceTerms(estimate){
 return {
  inclusions:list(estimate?.included,['Vehicle and fuel','Driver allowance','Night halt allowance when applicable']),
  exclusions:list(estimate?.extras,['Tolls','Parking','State permits and applicable taxes']),
  conditions:[
   'The booking and final fare are subject to supplier confirmation. The amount shown is an estimate until confirmed.',
   'Tolls, parking, state permits and applicable taxes may be charged separately at actuals where applicable.',
   'For changes or cancellation, contact DBest. Applicable charges and refund eligibility will be confirmed for the booking.',
   'This booking invoice is not a GST tax invoice.'
  ]
 };
}
module.exports={tourInvoiceTerms};
