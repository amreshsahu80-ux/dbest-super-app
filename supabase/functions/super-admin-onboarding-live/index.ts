import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info,x-dbest-owner-token,x-dbest-member-token","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json"};
const json=(v:any,status=200)=>new Response(JSON.stringify(v),{status,headers:cors});
async function sha(s:string){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))).map(b=>b.toString(16).padStart(2,"0")).join("")}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 try{
  const sb=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const b=await req.json().catch(()=>({})),action=String(b.action||"");
  const ownerToken=String(req.headers.get("x-dbest-owner-token")||"").trim();
  const memberToken=String(req.headers.get("x-dbest-member-token")||"").trim();
  if(["owner_list","owner_grant","owner_revoke"].includes(action)){
   if(!ownerToken)return json({error:"owner_session_required"},401);
   const {data:owner,error}=await sb.rpc("validate_owner_session",{p_token:ownerToken});
   if(error||!owner)return json({error:"owner_session_invalid"},401);
   if(action==="owner_list"){
    const {data,error}=await sb.from("super_admin_accounts").select("admin_id,name,email,status,permissions,territory_meta,created_at").eq("admin_level","Super").order("created_at",{ascending:false});
    if(error)throw error;return json({ok:true,admins:data||[]});
   }
   if(action==="owner_revoke"){
    const id=String(b.adminId||"").trim();if(!id)return json({error:"admin_id_required"},400);
    const {data:a,error:e}=await sb.from("super_admin_accounts").select("admin_id,permissions").eq("admin_id",id).eq("admin_level","Super").maybeSingle();
    if(e||!a)return json({error:"super_admin_not_found"},404);
    const {error:u}=await sb.from("super_admin_accounts").update({status:"Disabled",permissions:{...(a.permissions||{}),onboarding_full:false},updated_at:new Date().toISOString()}).eq("admin_id",id);
    if(u)throw u;
    await sb.from("territory_admin_onboarding_audit").insert({admin_id:id,action:"super_onboarding_revoked",performed_by:String(owner),details:{}});
    return json({ok:true});
   }
   const memberId=String(b.memberId||"").trim().slice(0,100);
   const {data:m,error:me}=await sb.from("onboarding_records").select("external_id,name,email,mobile,status,email_verified").eq("kind","member").eq("external_id",memberId).is("deleted_at",null).maybeSingle();
   if(me||!m||m.status!=="Active"||!m.email_verified||!m.email)return json({error:"active_verified_member_required"},400);
   const email=String(m.email).trim().toLowerCase();
   const {data:existing,error:ee}=await sb.from("super_admin_accounts").select("admin_id,admin_level,territory_meta").eq("email",email).maybeSingle();
   if(ee)throw ee;
   if(existing&&(existing.admin_level!=="Super"||existing.territory_meta?.member_id!==memberId))return json({error:"account_already_has_admin_record"},409);
   const id=existing?.admin_id||"SA-"+crypto.randomUUID().slice(0,12).toUpperCase();
   const permissions={marketplace_view:false,cab_view:false,home_jobs_view:false,services_view:false,vendors_view:false,earnings_view:false,orders_intervene:false,payments_review:false,vendor_approve:false,vendor_hold:false,vaahak_hold:false,service_partner_hold:false,home_job_reassign:false,service_requests_manage:false,members_view:false,onboarding_full:true};
   const record={admin_id:id,name:m.name,email,mobile:m.mobile||null,admin_level:"Super",status:"Active",permissions,territory_meta:{member_id:memberId},created_by_owner:String(owner),onboarding_fee:0,onboarding_payment_status:"Not Required",updated_at:new Date().toISOString()};
   const {error:save}=existing?await sb.from("super_admin_accounts").update(record).eq("admin_id",id):await sb.from("super_admin_accounts").insert(record);
   if(save)throw save;
   await sb.from("territory_admin_onboarding_audit").insert({admin_id:id,action:"super_onboarding_granted",performed_by:String(owner),details:{member_id:memberId}});
   return json({ok:true,adminId:id});
  }
  if(!memberToken||memberToken.length>500)return json({error:"member_session_required"},401);
  const {data:s,error:se}=await sb.from("member_sessions_live").select("member_id").eq("token_hash",await sha(memberToken)).gt("expires_at",new Date().toISOString()).maybeSingle();
  if(se||!s)return json({error:"member_session_invalid"},401);
  const {data:a,error:ae}=await sb.from("super_admin_accounts").select("admin_id,permissions,email,territory_meta").eq("admin_level","Super").eq("status","Active").eq("territory_meta->>member_id",s.member_id).maybeSingle();
  const {data:m,error:me}=await sb.from("onboarding_records").select("email,status").eq("kind","member").eq("external_id",s.member_id).is("deleted_at",null).maybeSingle();
  if(ae||me||!a||!m||m.status!=="Active"||String(a.email).toLowerCase()!==String(m.email).toLowerCase()||a.permissions?.onboarding_full!==true)return json({error:"super_admin_access_required"},403);
  if(action==="me")return json({ok:true,adminId:a.admin_id});
  if(action==="members"){
   const offset=Math.max(0,Math.floor(Number(b.offset)||0));
   const {data,error}=await sb.from("onboarding_records").select("external_id,name,email,mobile,category,status,payment_status,email_verified,created_at").eq("kind","member").is("deleted_at",null).order("created_at",{ascending:false}).range(offset,offset+99);
   if(error)throw error;return json({ok:true,members:data||[]});
  }
  if(action==="member_document"){
   const {data:r,error}=await sb.from("onboarding_records").select("payload").eq("kind","member").eq("external_id",String(b.memberId||"")).is("deleted_at",null).maybeSingle();
   if(error||!r)return json({error:"member_not_found"},404);
   const doc=r.payload?.aadhaar_document;
   if(!doc?.path||String(doc.bucket||"member-kyc")!=="member-kyc"||String(doc.path).split("/")[1]!==String(b.memberId)||String(doc.path).includes(".."))return json({ok:true,url:null});
   const {data,error:de}=await sb.storage.from("member-kyc").createSignedUrl(String(doc.path),300);
   if(de)throw de;return json({ok:true,url:data?.signedUrl||null});
  }
  return json({error:"unknown_action"},400);
 }catch(e){console.error("super-admin-onboarding failed");return json({error:"request_failed"},500)}
});