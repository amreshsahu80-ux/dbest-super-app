module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(process.env.VERCEL_ENV!=="preview"||req.method!=="POST")return res.status(404).json({error:"unavailable"});
 if(!String(req.headers["content-type"]||"").startsWith("application/json"))return res.status(415).json({error:"invalid_content_type"});
 try{
 const b=typeof req.body==="string"?JSON.parse(req.body):req.body;
 if(!b||Array.isArray(b)||Object.keys(b).some(k=>!["items","lat","lng"].includes(k))||JSON.stringify(b).length>8192)return res.status(400).json({error:"invalid_cart"});
 if(!process.env.DBEST_PUBLIC_CATALOGUE_KEY||!process.env.DBEST_CATALOGUE_FUNCTION_URL||!process.env.DBEST_DELIVERY_RULES_FUNCTION_URL)return res.status(503).json({error:"cart_services_not_configured"});
 const {revalidateCart}=await import("../lib/live-cart-revalidate.mjs");
 return res.status(200).json(await revalidateCart(b,process.env.DBEST_PUBLIC_CATALOGUE_KEY,fetch,{catalogueUrl:process.env.DBEST_CATALOGUE_FUNCTION_URL,deliveryRulesUrl:process.env.DBEST_DELIVERY_RULES_FUNCTION_URL}));
 }catch(e){return res.status(400).json({error:e.message==="item_unavailable"?"item_unavailable":"cart_validation_failed"});}
};
