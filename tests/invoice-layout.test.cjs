const test=require('node:test');
const assert=require('node:assert/strict');
const {PDFDocument}=require('pdf-lib');
const {makeInvoicePdf}=require('../server/invoice-pdf');
test('tour voucher stays on one A4 page with a long itinerary',async()=>{
 const data={bookingId:'4b2b53ce-2679-4ff2-9cb0-c594e3663712',issuedAt:'2026-12-20T15:15:27Z',
  vehicle:'Sedan',bookingMode:'zero',status:'pending_supplier_confirmation',paymentStatus:'not_collected',
  itinerary:{pickup:{label:'राँची'},destination:{label:'Shillong'},stops:Array.from({length:8},(_,i)=>({label:'Long destination '+i+' '.repeat(2)+'Town and district '.repeat(8)})),passengers:4},
  estimatedTotal:32632,paid:0,balance:32632};
 const pdf=await PDFDocument.load(await makeInvoicePdf('tour',data));
 assert.equal(pdf.getPageCount(),1);
 assert.equal(pdf.getTitle(),'DBest Tour Cab Booking Invoice');
 assert.ok(Math.abs(pdf.getPage(0).getHeight()-841.89)<0.1);
});
