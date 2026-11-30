import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.112.4";
const bucket="marketplace-prescriptions-private";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-dbest-member-token,x-dbest-owner-token","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
const enc=new TextEncoder(),json=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:cors});
async function sha(value:string){const d=await crypto.subtle.digest("SHA-256",enc.encode(value));return Array.from(new Uint8Array(d)).map(x=>x.toString(16).padStart(2,"0")).join("")}
function validFile(bytes:Uint8Array,mime:string){if(!bytes.length||bytes.length>10485760)return false;if(mime==="application/pdf")return new TextDecoder().decode(bytes.slice(0,5))==="%PDF-";if(mime==="image/jpeg")return bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;if(mime==="image/png")return bytes.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);return false}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 try{
  const url=Deno.env.get("SUPABASE_URL")||"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
  if(!url||!service)return json({error:"service_unavailable"},503);
  const sb=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}}),body=await req.json().catch(()=>null);
  if(!body||Array.isArray(body)||Object.keys(body).some(k=>!["action","vendorId","productId","contentType","byteSize","consent","reviewId","decision"].includes(k)))return json({error:"invalid_request"},400);
  const action=String(body.action||"");
  if(action==="create_upload"){
   const token=String(req.headers.get("x-dbest-member-token")||"").trim();
   if(token.length<16||token.length>700)return json({error:"member_session_required"},401);
   if(body.consent!==true)return json({error:"prescription_consent_required"},400);
   const mime=String(body.contentType||""),size=Number(body.byteSize),vendorId=String(body.vendorId||""),productId=String(body.productId||"");
   if(!["application/pdf","image/jpeg","image/png"].includes(mime)||!Number.isSafeInteger(size)||size<1||size>10485760||!vendorId||vendorId.length>120||!productId||productId.length>120)return json({error:"invalid_prescription_file"},400);
   const {data:session,error:se}=await sb.from("member_sessions_live").select("member_id").eq("token_hash",await sha(token)).gt("expires_at",new Date().toISOString()).maybeSingle();
   if(se||!session?.member_id)return json({error:"member_session_invalid"},401);
   const {data:product,error:pe}=await sb.from("marketplace_catalog_live").select("id").eq("id",productId).eq("vendor_id",vendorId).eq("active",true).eq("requires_prescription",true).maybeSingle();
   if(pe||!product)return json({error:"prescription_item_unavailable"},409);
   const id=crypto.randomUUID(),extension=mime==="application/pdf"?"pdf":mime==="image/png"?"png":"jpg",path=(await sha(String(session.member_id))).slice(0,32)+"/"+id+"."+extension;
   const {data:upload,error:ue}=await sb.storage.from(bucket).createSignedUploadUrl(path,{upsert:false});
   if(ue||!upload?.signedUrl)return json({error:"prescription_upload_unavailable"},503);
   const {error:ie}=await sb.from("marketplace_prescription_reviews_live").insert({id,customer_member_id:String(session.member_id),vendor_id:vendorId,product_id:productId,storage_object:path,mime_type:mime,declared_size:size,consented_at:new Date().toISOString(),status:"pending"});
   if(ie)return json({error:"prescription_review_create_failed"},503);
   return json({ok:true,reviewId:id,uploadUrl:upload.signedUrl,uploadToken:upload.token,status:"pending",orderable:false,paymentEnabled:false});
  }
  if(action==="review"){
   const token=String(req.headers.get("x-dbest-owner-token")||"").trim(),reviewId=String(body.reviewId||""),decision=String(body.decision||"");
   if(token.length<16||token.length>700)return json({error:"owner_session_required"},401);
   if(!reviewId||reviewId.length>80||!["approved","rejected"].includes(decision))return json({error:"invalid_review"},400);
   const {data:owner,error:oe}=await sb.rpc("validate_owner_session",{p_token:token});if(oe||!owner)return json({error:"owner_session_invalid"},401);
   const {data:row,error:re}=await sb.from("marketplace_prescription_reviews_live").select("id,storage_object,mime_type,declared_size,status").eq("id",reviewId).eq("status","pending").maybeSingle();
   if(re||!row)return json({error:"prescription_review_not_pending"},404);
   const {data:file,error:fe}=await sb.storage.from(bucket).download(row.storage_object);
   if(fe||!file)return json({error:"prescription_file_missing"},409);
   const bytes=new Uint8Array(await file.arrayBuffer());if(bytes.length!==Number(row.declared_size)||!validFile(bytes,String(row.mime_type||"")))return json({error:"prescription_file_invalid"},409);
   const {error:ue}=await sb.from("marketplace_prescription_reviews_live").update({status:decision,reviewed_by:"owner:"+await sha(token),reviewed_at:new Date().toISOString()}).eq("id",reviewId).eq("status","pending");
   if(ue)return json({error:"prescription_review_save_failed"},503);
   return json({ok:true,reviewId,status:decision,orderable:false,paymentEnabled:false});
  }
  if(action==="status"){
   const token=String(req.headers.get("x-dbest-member-token")||"").trim(),reviewId=String(body.reviewId||"");
   if(token.length<16||token.length>700||!reviewId)return json({error:"member_session_required"},401);
   const {data:session,error:se}=await sb.from("member_sessions_live").select("member_id").eq("token_hash",await sha(token)).gt("expires_at",new Date().toISOString()).maybeSingle();
   if(se||!session?.member_id)return json({error:"member_session_invalid"},401);
   const {data:row,error:re}=await sb.from("marketplace_prescription_reviews_live").select("id,status,created_at,reviewed_at,expires_at").eq("id",reviewId).eq("customer_member_id",String(session.member_id)).maybeSingle();
   if(re||!row)return json({error:"prescription_review_not_found"},404);
   return json({ok:true,review:{id:row.id,status:row.status,createdAt:row.created_at,reviewedAt:row.reviewed_at,expiresAt:row.expires_at},orderable:false,paymentEnabled:false});
  }
  return json({error:"unknown_action"},400);
 }catch(_){return json({error:"prescription_service_unavailable"},503)}
});