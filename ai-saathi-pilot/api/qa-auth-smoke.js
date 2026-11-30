function reply(res,status,body){return res.status(status).json(body)}
module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(process.env.VERCEL_ENV!=="preview"||req.method!=="GET")return reply(res,404,{error:"unavailable"});
 try{
  const key=process.env.DBEST_PUBLIC_CATALOGUE_KEY,url=process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL;
  let tokens={};try{tokens=JSON.parse(process.env.DBEST_QA_ROLE_FIXTURE_TOKENS||"{}")}catch(_){return reply(res,503,{error:"qa_fixtures_not_configured"})}
  if(!key||!url||!["customer","vendor","vaahak","partner","owner"].every(k=>typeof tokens[k]==="string"&&tokens[k].length>=16))return reply(res,503,{error:"qa_fixtures_not_configured"});
  const u=new URL(url);if(u.protocol!=="https:"||!/^[-a-z0-9]+\.supabase\.co$/i.test(u.hostname)||!u.pathname.endsWith("/functions/v1/ai-saathi-auth-context"))return reply(res,503,{error:"auth_service_not_configured"});
  const headers={"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key};
  const cases=[
   ["customer","x-dbest-member-token","customer","catalogue_search"],
   ["vendor","x-vendor-token","partner","own_vendor_orders"],
   ["vaahak","x-vaahak-token","partner","own_delivery_jobs"],
   ["partner","x-dbest-partner-token","partner","own_assigned_work"],
   ["owner","x-dbest-owner-token","owner","owner_overview"],
  ];
  const results=[];
  for(const [name,header,role,capability] of cases){
   const h={...headers,[header]:tokens[name]};
   const response=await fetch(u.href,{method:"POST",headers:h,body:JSON.stringify({action:"context"}),signal:AbortSignal.timeout(8000),cache:"no-store"});
   const data=await response.json().catch(()=>({}));
   results.push({fixture:name,ok:response.ok&&data.ok===true&&data.role===role&&Array.isArray(data.capabilities)&&data.capabilities.includes(capability),role:data.role||null,error:data.error||null});
  }
  const spoof=await fetch(u.href,{method:"POST",headers,body:JSON.stringify({action:"context",role:"owner"}),signal:AbortSignal.timeout(8000),cache:"no-store"});
  const spoofBody=await spoof.json().catch(()=>({}));results.push({fixture:"role-spoof-denied",ok:spoof.status===400&&spoofBody.error==="invalid_request",status:spoof.status});
  const wrong=await fetch(u.href,{method:"POST",headers:{...headers,"x-dbest-owner-token":tokens.customer},body:JSON.stringify({action:"context"}),signal:AbortSignal.timeout(8000),cache:"no-store"});
  const wrongBody=await wrong.json().catch(()=>({}));results.push({fixture:"cross-role-token-denied",ok:wrong.status===401&&wrongBody.error==="session_invalid",status:wrong.status});
  return reply(res,results.every(x=>x.ok)?200:502,{ok:results.every(x=>x.ok),mode:"isolated-preview-auth-read-only",results,productionDataUsed:false,orderWrites:false,paymentEnabled:false});
 }catch(_){return reply(res,502,{error:"qa_auth_smoke_failed"})}
};
