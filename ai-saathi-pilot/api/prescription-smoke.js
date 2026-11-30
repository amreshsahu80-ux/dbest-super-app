"use strict";
module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(process.env.VERCEL_ENV!=="preview"||req.method!=="GET")return res.status(404).json({error:"unavailable"});
 const key=process.env.DBEST_PUBLIC_CATALOGUE_KEY,base=process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL;
 try{
  const tokens=JSON.parse(process.env.DBEST_QA_ROLE_FIXTURE_TOKENS||"{}");
  if(!key||!base||typeof tokens.customer!=="string"||tokens.customer.length<16)return res.status(503).json({error:"qa_prescription_fixtures_not_configured"});
  const auth=new URL(base);if(auth.protocol!=="https:"||!/^[-a-z0-9]+\.supabase\.co$/i.test(auth.hostname)||!auth.pathname.endsWith("/functions/v1/ai-saathi-auth-context"))return res.status(503).json({error:"qa_prescription_service_not_configured"});
  const endpoint=new URL(auth.origin+"/functions/v1/marketplace-master-order-live"),headers={"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key,"x-dbest-member-token":tokens.customer};
  const body={action:"create",parentTxId:"QA-SAATHI-PRESCRIPTION-GUARD-20261130",customerName:"AI Saathi QA Customer",customerMobile:"9000000001",deliveryAddress:"QA fixture location, Chakradharpur",dropLat:22.681,dropLng:85.623,paymentMethod:"Online (QA pending)",trackingToken:"qa-saathi-prescription-guard-tracking-20261130-token",groups:[{vendorId:"qa-saathi-medicine-vendor",marketType:"medicine",items:[{id:"qa-saathi-rx-product",qty:1}]}]};
  const r=await fetch(endpoint.href,{method:"POST",headers,body:JSON.stringify(body),signal:AbortSignal.timeout(12000),cache:"no-store"}),d=await r.json().catch(()=>({})),ok=r.status===409&&d.error==="prescription_review_required";
  return res.status(ok?200:502).json({ok,mode:"isolated-preview-prescription-gate",missingApprovalDenied:ok,orderCreated:false,paymentEnabled:false,productionDataUsed:false});
 }catch(_){return res.status(502).json({error:"qa_prescription_smoke_failed",productionDataUsed:false})}
};
