const {tourInvoiceTerms}=require('./tour-invoice-terms');
const {tourReference}=require('./tour-reference');
const crypto = require('crypto');
const BASE = String(process.env.SUPABASE_URL || 'https://ydedmotbacnllkijzmvp.supabase.co').replace(/\/+$/, '');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const fail = (status, message) => Object.assign(new Error(message), {status});
function equalHex(a,b) {
  if (!/^[a-f0-9]{64}$/i.test(String(a)) || !/^[a-f0-9]{64}$/i.test(String(b))) return false;
  return crypto.timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
}
async function db(path, options={}) {
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '').trim();
  if (!key) throw fail(503,'Booking service is unavailable.');
  const headers = {apikey:key,'Content-Type':'application/json',...options.headers};
  if (/^eyJ[^.]*\.[^.]+\.[^.]+$/.test(key)) headers.Authorization='Bearer '+key;
  const r=await fetch(BASE+'/rest/v1/'+path,{...options,headers,signal:AbortSignal.timeout(15000)});
  if(!r.ok) throw fail(503,'Booking storage is unavailable.');
  const text=await r.text();return text?JSON.parse(text):null;
}
const query = o => new URLSearchParams(o).toString();
async function gateway(path, options={}) {
  const key=String(process.env.RAZORPAY_KEY_ID||'').trim(), secret=String(process.env.RAZORPAY_KEY_SECRET||'').trim();
  if(!key||!secret) throw fail(503,'Online payment is currently unavailable.');
  const r=await fetch('https://api.razorpay.com/v1'+path,{...options,headers:{Authorization:'Basic '+Buffer.from(key+':'+secret).toString('base64'),'Content-Type':'application/json'},signal:AbortSignal.timeout(15000)});
  if(!r.ok) throw fail(503,'Razorpay could not be reached. Please retry.');
  return r.json();
}
const fields='id,itinerary,vehicle_key,estimate,status,created_at,confirmed_total,booking_mode,advance_amount,payment_status,payment_order_id,payment_id,invoice_number,invoice_issued_at';
async function getBooking(id,member) {
  if(!UUID.test(id)) throw fail(400,'Invalid booking reference.');
  const rows=await db('dbest_tour_requests?'+query({select:fields,id:'eq.'+id,member_id:'eq.'+member,limit:'1'}));
  if(!rows?.[0]) throw fail(404,'Booking was not found.');
  return rows[0];
}
function invoice(row) {
  if(!row.invoice_number || !row.invoice_issued_at) return null;
  const total=Number(row.estimate?.total||0), paid=['paid','refund_due'].includes(row.payment_status)?Number(row.advance_amount):0;
  const finalTotal=Number(row.confirmed_total||total);
  return {number:row.invoice_number,bookingReference:tourReference(row.id),issuedAt:row.invoice_issued_at,bookingId:row.id,
    vehicle:row.estimate?.label||row.vehicle_key,itinerary:row.itinerary,
    estimatedTotal:total,paid,balance:Math.max(0,Math.round((finalTotal-paid)*100)/100),
    bookingMode:row.booking_mode,paymentStatus:row.payment_status,status:row.status,terms:tourInvoiceTerms(row.estimate),
    confirmedTotal:row.confirmed_total||null};
}
async function settle(row, payment) {
  const amount=Math.round(Number(row.advance_amount)*100);
  if(payment.order_id!==row.payment_order_id || payment.amount!==amount || payment.currency!=='INR' || payment.status!=='captured')
    throw fail(409,'Payment is not captured yet. Retry from My tour requests.');
  const patch={payment_status:'paid',payment_id:payment.id,status:'pending_supplier_confirmation',
    invoice_number:'DTI-'+row.id.toUpperCase(),invoice_issued_at:new Date().toISOString(),updated_at:new Date().toISOString()};
  await db('dbest_tour_requests?'+query({id:'eq.'+row.id,payment_order_id:'eq.'+row.payment_order_id,status:'eq.awaiting_payment'}),{
    method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(patch)});
}
module.exports=async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST') {res.setHeader('Allow','POST');return res.status(405).json({error:'Method not allowed.'});}
  try {
    const token=String(req.headers['x-dbest-member-token']||'').trim();
    if(!token||token.length>512) throw fail(401,'Please sign in again.');
    const sessions=await db('member_sessions_live?'+query({select:'member_id',token_hash:'eq.'+sha(token),expires_at:'gt.'+new Date().toISOString(),limit:'1'}));
    if(!sessions?.[0]) throw fail(401,'Please sign in again.');
    const b=req.body&&typeof req.body==='object'?req.body:{}, member=String(sessions[0].member_id);
    let row=await getBooking(String(b.id||''),member);
    if(b.action==='invoice') {
      const inv=invoice(row);if(!inv) throw fail(409,'Invoice is available after payment is verified.');
      return res.status(200).json({invoice:inv});
    }
    if(!['checkout','verify'].includes(b.action)) throw fail(400,'Invalid action.');
    if(row.payment_status==='paid'||row.booking_mode==='zero') {
      const inv=invoice(row);if(inv)return res.status(200).json({invoice:inv});
      throw fail(409,'Invoice is not available for this booking.');
    }
    if(row.booking_mode!=='advance_5' || row.status!=='awaiting_payment') throw fail(409,'Booking cannot be paid.');
    if(b.action==='verify') {
      const paymentId=String(b.paymentId||''), orderId=String(b.orderId||'');
      if(!/^pay_[A-Za-z0-9]+$/.test(paymentId)||!/^order_[A-Za-z0-9]+$/.test(orderId)||orderId!==row.payment_order_id)
        throw fail(400,'Invalid payment reference.');
      const secret=String(process.env.RAZORPAY_KEY_SECRET||'').trim();
      const sig=crypto.createHmac('sha256',secret).update(orderId+'|'+paymentId).digest('hex');
      if(!secret||!equalHex(sig,b.signature)) throw fail(400,'Payment signature could not be verified.');
      const payment=await gateway('/payments/'+paymentId);
      await settle(row,payment);
    } else {
      // Reconcile a captured payment if the checkout callback was interrupted.
      if(row.payment_order_id) {
        const list=await gateway('/orders/'+row.payment_order_id+'/payments');
        const captured=(list.items||[]).find(p=>p.status==='captured'&&p.order_id===row.payment_order_id);
        if(captured) await settle(row,captured);
      } else {
        const amount=Math.round(Number(row.advance_amount)*100);
        if(!Number.isSafeInteger(amount)||amount<100||amount>100000000) throw fail(400,'Invalid advance amount.');
        const order=await gateway('/orders',{method:'POST',body:JSON.stringify({amount,currency:'INR',
          receipt:'DT-'+row.id.replace(/-/g,'').slice(0,32),notes:{tour_booking_id:row.id}})});
        // Concurrent checkout attempts must use the one stored order.
        await db('dbest_tour_requests?'+query({id:'eq.'+row.id,member_id:'eq.'+member,payment_order_id:'is.null',status:'eq.awaiting_payment'}),{
          method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({payment_order_id:order.id,updated_at:new Date().toISOString()})});
      }
    }
    row=await getBooking(row.id,member);
    const inv=invoice(row);if(inv) return res.status(200).json({invoice:inv});
    if(b.action==='verify') throw fail(409,'Payment is being processed. Retry from My tour requests.');
    const keyId=String(process.env.RAZORPAY_KEY_ID||'').trim();
    if(!keyId||!row.payment_order_id) throw fail(503,'Payment checkout is unavailable.');
    return res.status(200).json({checkout:{keyId,orderId:row.payment_order_id,amount:Math.round(Number(row.advance_amount)*100),currency:'INR'}});
  } catch(e) {
    return res.status(Number(e.status)||500).json({error:e.status?e.message:'Unable to process booking payment.'});
  }
};
