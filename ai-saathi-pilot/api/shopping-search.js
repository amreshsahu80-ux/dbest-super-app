module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(process.env.VERCEL_ENV!=="preview"||req.method!=="POST")return res.status(404).json({error:"unavailable"});
 if(!String(req.headers["content-type"]||"").startsWith("application/json"))return res.status(415).json({error:"invalid_content_type"});
 try{
 const b=typeof req.body==="string"?JSON.parse(req.body):req.body;
 if(!b||Array.isArray(b)||Object.keys(b).some(k=>!["queries","selections"].includes(k))||JSON.stringify(b).length>4096)throw Error("invalid_request");
 if(b.selections!==undefined&&(!Array.isArray(b.selections)||b.selections.some(s=>!s||Object.keys(s).some(k=>!["id","vendor_id","quantity"].includes(k)))))throw Error("invalid_selection");
 const {shoppingFixture}=await import("../lib/shopping-fixture.mjs");
 return res.status(200).json(shoppingFixture(b));
 }catch(e){return res.status(400).json({error:"invalid_shopping_request"});}
};