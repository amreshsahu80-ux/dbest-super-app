module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(process.env.VERCEL_ENV!=="preview"||req.method!=="POST")return res.status(404).json({error:"unavailable"});
 if(!String(req.headers["content-type"]||"").startsWith("application/json"))return res.status(415).json({error:"invalid_content_type"});
 try{
 const b=typeof req.body==="string"?JSON.parse(req.body):req.body;
 if(!b||Array.isArray(b)||Object.keys(b).some(k=>!["query","lat","lng","marketType","sort","vendor"].includes(k))||JSON.stringify(b).length>1024)return res.status(400).json({error:"invalid_search"});
 const {discoverLivePreview}=await import("../lib/live-catalogue-preview.mjs");
 const key=process.env.DBEST_PUBLIC_CATALOGUE_KEY,endpoint=process.env.DBEST_CATALOGUE_FUNCTION_URL;
 if(!key||!endpoint)return res.status(503).json({error:"catalogue_not_configured"});
 return res.status(200).json(await discoverLivePreview(b,key,fetch,endpoint));
 }catch(e){return res.status(400).json({error:"catalogue_search_failed"});}
};
