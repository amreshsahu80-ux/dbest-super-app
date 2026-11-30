"use strict";
module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store,max-age=0");
 if(process.env.VERCEL_ENV!=="preview"||req.method!=="POST")return res.status(404).json({error:"unavailable"});
 if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return res.status(415).json({error:"invalid_content_type"});
 const token=String(req.headers["x-dbest-member-token"]||"").trim();
 if(token.length<16||token.length>700)return res.status(401).json({error:"member_session_required"});
 try{
  const body=typeof req.body==="string"?JSON.parse(req.body):req.body;
  if(!body||Array.isArray(body)||!(["get","replace","clear"].includes(body.action))||Object.keys(body).some(k=>!(["action","items"].includes(k)))||JSON.stringify(body).length>12000)return res.status(400).json({error:"invalid_request"});
  if(body.action==="replace"&&!Array.isArray(body.items))return res.status(400).json({error:"invalid_cart"});
  const key=process.env.DBEST_PUBLIC_CATALOGUE_KEY,url=process.env.DBEST_MEMBER_CART_FUNCTION_URL;
  if(!key||!url)return res.status(503).json({error:"cart_service_not_configured"});
  const endpoint=new URL(url);if(endpoint.protocol!=="https:"||!/^[-a-z0-9]+\.supabase\.co$/i.test(endpoint.hostname)||!endpoint.pathname.endsWith("/functions/v1/ai-saathi-member-cart"))return res.status(503).json({error:"cart_service_not_configured"});
  const upstream=await fetch(endpoint.href,{method:"POST",headers:{"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key,"x-dbest-member-token":token},body:JSON.stringify(body),signal:AbortSignal.timeout(10000),cache:"no-store"}),data=await upstream.json().catch(()=>({error:"invalid_cart_response"}));
  return res.status(upstream.status).json(data);
 }catch(_){return res.status(400).json({error:"invalid_request"});}
};
