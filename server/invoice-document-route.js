const crypto=require('crypto');
const {makeInvoicePdf}=require('./invoice-pdf');
const secret=String(process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SERVICE_KEY||process.env.SUPABASE_SECRET_KEY||'').trim();
function key(){if(!secret)throw Error('invoice_service_unavailable');return crypto.createHash('sha256').update('dbest-invoice-ticket-v1:'+secret).digest()}
function seal(value){
 const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key(),iv);
 const body=Buffer.concat([c.update(JSON.stringify(value),'utf8'),c.final()]);
 return Buffer.concat([iv,c.getAuthTag(),body]).toString('base64url');
}
function unseal(ticket){
 if(typeof ticket!=='string'||ticket.length>3500)throw Error('invalid_ticket');
 const b=Buffer.from(ticket,'base64url');if(b.length<29)throw Error('invalid_ticket');
 const c=crypto.createDecipheriv('aes-256-gcm',key(),b.subarray(0,12));c.setAuthTag(b.subarray(12,28));
 const v=JSON.parse(Buffer.concat([c.update(b.subarray(28)),c.final()]).toString('utf8'));
 if(!Number.isFinite(v.exp)||v.exp<Date.now()||v.exp>Date.now()+300000)throw Error('expired_ticket');
 return v;
}
async function capture(fn,headers,body){
 let status=200,data;
 const res={setHeader(){},status(n){status=n;return this},json(v){data=v;return this}};
 await fn({method:'POST',headers,body},res);return {status,data};
}
module.exports=function documentRoute(invoiceDetails){
 async function load(kind,headers,refs){
  if(kind==='tour'){
   const r=await capture(require('./tour-cab-payment'),headers,{action:'invoice',id:refs.id});
   return {status:r.status,data:r.data?.invoice};
  }
  if(kind==='ride')return require('./ride-invoice').loadRide(headers['x-dbest-member-token'],refs.id);
  if(kind==='transaction'){
   const r=await capture(invoiceDetails,headers,{transactionId:refs.transactionId,orderId:refs.orderId});
   return {status:r.status,data:r.data};
  }
  return {status:400};
 }
 return async function handler(req,res){
  res.setHeader('Cache-Control','no-store, max-age=0');
  res.setHeader('Referrer-Policy','no-referrer');
  if(req.method==='GET'&&req.query?.documentTicket){
   let v;try{v=unseal(req.query.documentTicket)}catch(_){return res.status(400).json({error:'invoice_link_expired'})}
   try{
    const result=await load(v.kind,{'x-dbest-member-token':v.token},v.refs);
    if(result.status!==200||!result.data)return res.status(result.status>=400?result.status:404).json({error:'invoice_unavailable'});
    const pdf=await makeInvoicePdf(v.kind,result.data);
    const ref=String(v.kind==='tour'?(result.data.bookingReference||'tour'):result.data.transaction?.id||'receipt').replace(/[^a-z0-9_-]/gi,'_').slice(0,80);
    res.setHeader('Content-Type','application/pdf');
    res.setHeader('Content-Disposition','attachment; filename="DBest_Invoice_'+ref+'.pdf"');
    res.setHeader('X-Content-Type-Options','nosniff');
    return res.status(200).send(pdf);
   }catch(e){console.error('Invoice PDF generation failed');return res.status(503).json({error:'invoice_pdf_unavailable'})}
  }
  if(req.method==='POST'&&req.body?.documentAction==='ticket'){
   const kind=String(req.body.kind||''),token=String(req.headers['x-dbest-member-token']||'').trim();
   if(!token||token.length>512||!['tour','transaction','ride'].includes(kind))return res.status(400).json({error:'invalid_invoice_request'});
   const refs={id:String(req.body.id||'').slice(0,120),transactionId:String(req.body.transactionId||'').slice(0,120),orderId:String(req.body.orderId||'').slice(0,120)};
   try{
    const result=await load(kind,{'x-dbest-member-token':token},refs);
    if(result.status!==200||!result.data)return res.status(result.status>=400?result.status:404).json({error:'invoice_unavailable'});
    const ticket=seal({kind,token,refs,exp:Date.now()+180000});
    const reference=kind==='tour'?result.data.bookingReference:result.data.transaction?.id;
    return res.status(200).json({url:'/api/marketplace/invoice-details?documentTicket='+encodeURIComponent(ticket),reference});
   }catch(e){return res.status(503).json({error:'invoice_unavailable'})}
  }
  return invoiceDetails(req,res);
 };
};
