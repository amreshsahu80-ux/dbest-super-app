module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(process.env.VERCEL_ENV!=="preview"||req.method!=="POST")return res.status(404).json({error:"unavailable"});
 if(!String(req.headers["content-type"]||"").startsWith("application/json"))return res.status(415).json({error:"invalid_content_type"});
 try{
  const b=typeof req.body==="string"?JSON.parse(req.body):req.body;
  if(!b||Array.isArray(b)||b.action!=="context"||Object.keys(b).some(k=>k!=="action")||JSON.stringify(b).length>512)return res.status(400).json({error:"invalid_request"});
  const tokens={"x-dbest-member-token":req.headers["x-dbest-member-token"],"x-vendor-token":req.headers["x-vendor-token"],"x-vaahak-token":req.headers["x-vaahak-token"],"x-dbest-partner-token":req.headers["x-dbest-partner-token"],"x-dbest-owner-token":req.headers["x-dbest-owner-token"]};
  const provided=Object.entries(tokens).filter(([,v])=>typeof v==="string"&&v.trim());
  if(provided.length!==1)return res.status(401).json({error:"one_authenticated_session_required"});
  const key=process.env.DBEST_PUBLIC_CATALOGUE_KEY,url=process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL;
  if(!key||!url)return res.status(503).json({error:"auth_service_not_configured"});
  const u=new URL(url);
  if(u.protocol!=="https:"||!/^[-a-z0-9]+\.supabase\.co$/i.test(u.hostname)||!u.pathname.endsWith("/functions/v1/ai-saathi-auth-context"))return res.status(503).json({error:"auth_service_not_configured"});
  const headers={"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key};
  headers[provided[0][0]]=provided[0][1];
  const out=await fetch(u.href,{method:"POST",headers,body:JSON.stringify({action:"context"}),signal:AbortSignal.timeout(8000),cache:"no-store"});
  const data=await out.json().catch(()=>({error:"invalid_auth_response"}));
  if(!out.ok||data.ok!==true||!["customer","partner","owner"].includes(data.role)||!Array.isArray(data.capabilities))return res.status(out.status===401||out.status===403?out.status:503).json({error:data.error||"session_invalid"});
  return res.status(200).json({ok:true,role:data.role,partnerKind:data.partnerKind||null,capabilities:data.capabilities,sessionExpiresAt:data.sessionExpiresAt||null});
 }catch(_){return res.status(503).json({error:"auth_context_unavailable"});}
};
