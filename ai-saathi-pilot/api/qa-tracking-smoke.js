module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(process.env.VERCEL_ENV!=="preview"||req.method!=="GET")return res.status(404).json({error:"unavailable"});
 try{
  const tokens=JSON.parse(process.env.DBEST_QA_ROLE_FIXTURE_TOKENS||"{}"),key=process.env.DBEST_PUBLIC_CATALOGUE_KEY;
  const {customerOrderSummary}=await import("../lib/order-tracking.mjs");
  const result=await customerOrderSummary(tokens.customer,key,fetch,{orderId:"QA-SAATHI-ORDER-1"});
  const ok=result.orderId==="QA-SAATHI-ORDER-1"&&result.statusCode==="out_for_delivery"&&result.vendorName==="Saathi QA Electronics North";
  return res.status(ok?200:502).json({ok,mode:"isolated-preview-authenticated-read-only",result,orderWrites:false,paymentEnabled:false,productionDataUsed:false});
 }catch(_){return res.status(502).json({error:"qa_tracking_smoke_failed"})}
};
