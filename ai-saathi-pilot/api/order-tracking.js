module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(process.env.VERCEL_ENV!=="preview"||req.method!=="POST")return res.status(404).json({error:"unavailable"});
 if(!String(req.headers["content-type"]||"").startsWith("application/json"))return res.status(415).json({error:"invalid_content_type"});
 try{
  const b=typeof req.body==="string"?JSON.parse(req.body):req.body;
  if(!b||Array.isArray(b)||Object.keys(b).some(k=>!["action","orderId"].includes(k))||b.action!=="track"||(b.orderId!==undefined&&(typeof b.orderId!=="string"||b.orderId.length>80)))return res.status(400).json({error:"invalid_tracking_request"});
  const token=req.headers["x-dbest-member-token"],key=process.env.DBEST_PUBLIC_CATALOGUE_KEY;
  const {customerOrderSummary}=await import("../lib/order-tracking.mjs");
  const result=await customerOrderSummary(token,key,fetch,{orderId:b.orderId||""});return res.status(200).json({ok:true,...result});
 }catch(e){const error=String(e.message||"");const status=error==="member_session_required"?401:error==="member_session_invalid"?401:error==="customer_role_required"?403:error==="order_not_found"?404:503;return res.status(status).json({error:status===503?"tracking_unavailable":error||"tracking_unavailable"});}
};
