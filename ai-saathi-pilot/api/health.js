"use strict";
module.exports=async function handler(req,res){
 res.setHeader("Cache-Control","no-store,max-age=0");
 if(req.method!=="GET")return res.status(405).json({error:"method_not_allowed"});
 const active=process.env.VERCEL_ENV==="preview"&&process.env.AI_SAATHI_PILOT_SPEND_AUTHORIZATION_USD==="5"&&process.env.AI_SAATHI_LLM_ENABLED==="true"&&process.env.AI_SAATHI_COST_GATE_APPROVED==="true"&&process.env.AI_SAATHI_PRIVACY_GATE_APPROVED==="true"&&!!process.env.KV_REST_API_URL&&!!process.env.KV_REST_API_TOKEN&&!!process.env.AI_SAATHI_RATE_LIMIT_SALT&&["openai/gpt-5.4-mini","openai/gpt-5.4-nano","google/gemini-2.5-flash"].includes(process.env.AI_GATEWAY_MODEL)&&!!process.env.AI_GATEWAY_API_KEY;
 const safeSupabaseUrl=value=>{try{const u=new URL(value||"");return u.protocol==="https:"&&/^[-a-z0-9]+\.supabase\.co$/i.test(u.hostname)}catch(_){return false}};
 const previewCatalogueConfigured=process.env.VERCEL_ENV==="preview"&&!!process.env.DBEST_PUBLIC_CATALOGUE_KEY&&safeSupabaseUrl(process.env.DBEST_CATALOGUE_FUNCTION_URL);
 const previewAuthConfigured=process.env.VERCEL_ENV==="preview"&&!!process.env.DBEST_PUBLIC_CATALOGUE_KEY&&safeSupabaseUrl(process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL);
 const previewTrackingConfigured=previewAuthConfigured&&safeSupabaseUrl(process.env.DBEST_MARKETPLACE_MEMBER_ORDERS_FUNCTION_URL);
 const previewCartConfigured=process.env.VERCEL_ENV==="preview"&&!!process.env.DBEST_PUBLIC_CATALOGUE_KEY&&(()=>{try{const u=new URL(process.env.DBEST_MEMBER_CART_FUNCTION_URL||"");return u.protocol==="https:"&&/^[-a-z0-9]+\.supabase\.co$/i.test(u.hostname)&&u.pathname.endsWith("/functions/v1/ai-saathi-member-cart")}catch(_){return false}})();
 return res.status(200).json({status:"ok",service:"dbest-ai-saathi-multilingual-qa",mode:active?"model-eligible":"simulation",modelCallsAllowed:active,aiModelEnabled:active,liveToolsEnabled:false,databaseConnected:false,productionDatabaseConnected:false,isolatedPreviewCatalogueConfigured:previewCatalogueConfigured,isolatedPreviewAuthConfigured:previewAuthConfigured,isolatedPreviewTrackingConfigured:previewTrackingConfigured,isolatedPreviewCartConfigured:previewCartConfigured,paymentsEnabled:false,productionWritesEnabled:false});
};
