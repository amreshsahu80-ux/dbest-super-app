import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info,x-dbest-owner-token,x-dbest-super-admin-token","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json"};
const json=(v:any,status=200)=>new Response(JSON.stringify(v),{status,headers:cors});
const enc=new TextEncoder();
const hex=(b:Uint8Array)=>Array.from(b,x=>x.toString(16).padStart(2,"0")).join("");
async function sha(s:string){return hex(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(s))))}
async function otpHash(secret:string,email:string,code:string){
 const k=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return hex(new Uint8Array(await crypto.subtle.sign("HMAC",k,enc.encode(email+":"+code))));
}
function otp(){const a=new Uint32Array(1);do{crypto.getRandomValues(a)}while(a[0]>=4294000000);return String(a[0]%1000000).padStart(6,"0")}
const validEmail=(s:string)=>s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 try{
  const secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const sb=createClient(Deno.env.get("SUPABASE_URL")!,secret,{auth:{persistSession:false,autoRefreshToken:false}});
  const b=await req.json().catch(()=>({})),action=String(b.action||"");
  const email=String(b.email||"").trim().toLowerCase();
  const ownerToken=String(req.headers.get("x-dbest-owner-token")||"").trim();
  const token=String(req.headers.get("x-dbest-super-admin-token")||"").trim();
  if(action==="login_request"){
   if(!validEmail(email))return json({error:"valid_email_required"},400);
   const {data:key,error:ke}=await sb.rpc("get_dbest_secret",{p_name:"dbest_resend_api_key"});
   if(ke||!key)return json({error:"email_service_unavailable"},503);
   const code=otp(),hash=await otpHash(secret,email,code);
   const {data:id,error}=await sb.rpc("dbest_super_admin_issue",{p_email:email,p_hash:hash});
   if(error)throw error;
   if(id){
    const mail=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({from:"DBest <no-reply@dbest4u.com>",to:[email],subject:"Your DBest Super Admin login code",text:"Your Super Admin login code is "+code+". It expires in 10 minutes. Do not share this code."})});
    if(!mail.ok)return json({error:"email_send_failed"},502);
   }
   return json({ok:true,message:"If this is an active Super Admin email, a code will be sent."});
  }
  if(action==="login_verify"){
   const code=String(b.code||"").trim();if(!validEmail(email)||!/^\d{6}$/.test(code))return json({error:"invalid_or_expired_otp"},401);
   const newToken=hex(crypto.getRandomValues(new Uint8Array(32)));
   const {data:id,error}=await sb.rpc("dbest_super_admin_verify",{p_email:email,p_hash:await otpHash(secret,email,code),p_token_hash:await sha(newToken)});
   if(error)throw error;if(!id)return json({error:"invalid_or_expired_otp"},401);
   return json({ok:true,token:newToken});
  }
  if(["owner_list","owner_create","owner_set_active"].includes(action)){
   if(!ownerToken)return json({error:"owner_session_required"},401);
   const {data:owner,error}=await sb.rpc("validate_owner_session",{p_token:ownerToken});
   if(error||!owner)return json({error:"owner_session_invalid"},401);
   if(action==="owner_list"){
    const {data,error}=await sb.from("dbest_platform_super_admins").select("id,admin_id,name,email,mobile,active,created_at,last_login_at").order("created_at",{ascending:false});
    if(error)throw error;return json({ok:true,admins:data||[]});
   }
   if(action==="owner_create"){
    const name=String(b.name||"").trim(),mobile=String(b.mobile||"").trim();
    if(!name||name.length>160||!validEmail(email)||mobile.length>30)return json({error:"valid_name_and_email_required"},400);
    const {data:id,error:e}=await sb.rpc("dbest_super_admin_create",{p_name:name,p_email:email,p_mobile:mobile,p_owner:String(owner)});
    if(e?.code==="23505")return json({error:"super_admin_email_exists"},409);
    if(e||!id)throw e||Error("create_failed");return json({ok:true,id});
   }
   const id=String(b.id||"");if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||typeof b.active!=="boolean")return json({error:"invalid_input"},400);
   const {data:ok,error:e}=await sb.rpc("dbest_super_admin_set_active",{p_id:id,p_active:b.active,p_owner:String(owner)});
   if(e)throw e;if(!ok)return json({error:"super_admin_not_found"},404);return json({ok:true});
  }
  if(!token||token.length>200)return json({error:"super_admin_session_required"},401);
  const hash=await sha(token);
  if(action==="signout"){
   const {error}=await sb.from("dbest_platform_super_admin_sessions").delete().eq("token_hash",hash);if(error)throw error;return json({ok:true});
  }
  const {data:id,error}=await sb.rpc("dbest_super_admin_authorize",{p_token_hash:hash,p_action:"workspace:"+action});
  if(error||!id)return json({error:"super_admin_session_invalid"},401);
  if(action==="me"){
   const {data:a,error:e}=await sb.from("dbest_platform_super_admins").select("admin_id,name,email").eq("id",id).maybeSingle();
   if(e||!a)return json({error:"super_admin_session_invalid"},401);return json({ok:true,admin:a});
  }
  if(action==="members"){
   const offset=Math.min(100000,Math.max(0,Math.floor(Number(b.offset)||0)));
   const {data,error:e}=await sb.from("onboarding_records").select("external_id,name,email,mobile,category,status,payment_status,email_verified,created_at").eq("kind","member").is("deleted_at",null).order("created_at",{ascending:false}).range(offset,offset+99);
   if(e)throw e;return json({ok:true,members:data||[]});
  }
  if(action==="member_document"){
   const memberId=String(b.memberId||"");
   const {data:r,error:e}=await sb.from("onboarding_records").select("payload").eq("kind","member").eq("external_id",memberId).is("deleted_at",null).maybeSingle();
   if(e||!r)return json({error:"member_not_found"},404);
   const doc=r.payload?.aadhaar_document;
   if(!doc?.path||String(doc.bucket||"member-kyc")!=="member-kyc"||String(doc.path).split("/")[1]!==memberId||String(doc.path).includes(".."))return json({ok:true,url:null});
   const {data,error:de}=await sb.storage.from("member-kyc").createSignedUrl(String(doc.path),300);
   if(de)throw de;return json({ok:true,url:data?.signedUrl||null});
  }
  return json({error:"unknown_action"},400);
 }catch(_){console.error("super admin request failed");return json({error:"request_failed"},500)}
});