import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-dbest-owner-token","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const esc=(s:string)=>String(s??'').replace(/[&<>\"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'\"':"&quot;"}[c]||c));
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
 if(req.method!=="POST") return new Response(JSON.stringify({error:"method_not_allowed"}),{status:405,headers:cors});
 try{
  const token=String(req.headers.get("x-dbest-owner-token")||"").trim();
  if(!token) return new Response(JSON.stringify({error:"owner_session_required"}),{status:401,headers:cors});
  const url=Deno.env.get("SUPABASE_URL")!,serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const sb=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:ownerEmail,error:sessErr}=await sb.rpc("validate_owner_session",{p_token:token});
  const actor=(!sessErr&&ownerEmail)?String(ownerEmail):await delegatedOnboarding(sb,token,'member:approve');
  if(!actor) return new Response(JSON.stringify({error:"owner_session_invalid"}),{status:401,headers:cors});
  const body=await req.json().catch(()=>({}));
  const memberId=String(body?.memberId||"").trim();
  const overrideReason=String(body?.overrideReason||"Owner manual override / exceptional onboarding").trim().slice(0,500);
  if(!memberId) return new Response(JSON.stringify({error:"member_id_required"}),{status:400,headers:cors});
  const fields="id,external_id,name,email,mobile,category,status,payment_status,payment_amount,payment_ref,payload,email_verified,deleted_at";
  let member:any=null,memberErr:any=null;
  ({data:member,error:memberErr}=await sb.from("onboarding_records").select(fields).eq("kind","member").eq("external_id",memberId).maybeSingle());
  if(!member&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(memberId))({data:member,error:memberErr}=await sb.from("onboarding_records").select(fields).eq("kind","member").eq("id",memberId).maybeSingle());
  if(memberErr||!member) return new Response(JSON.stringify({error:"member_not_found"}),{status:404,headers:cors});
  if(actor.startsWith('Super Admin ')&&(!member.email_verified||!['Approved','Paid','Completed'].includes(String(member.payment_status))))return new Response(JSON.stringify({error:'verified_email_and_payment_required'}),{status:409,headers:cors});
  const payload=(member.payload&&typeof member.payload==='object')?{...member.payload}:{};
  const alreadySent=!!payload.welcome_mail_sent_at;
  const now=new Date().toISOString();
  delete payload.deleted_at;delete payload.deleted_by;
  const newPayload={...payload,card_issued:true,status:"Active",payment_status:"Approved",approved_by:actor,approved_at:now,owner_override:!actor.startsWith('Super Admin '),owner_override_reason:overrideReason,owner_override_at:now,email_verification_bypassed:!member.email_verified};
  const {error:updateErr}=await sb.from("onboarding_records").update({status:"Active",payment_status:"Approved",deleted_at:null,deleted_by:null,payload:newPayload,updated_at:now}).eq("id",member.id);
  if(updateErr) return new Response(JSON.stringify({error:"approval_update_failed"}),{status:500,headers:cors});
  await sb.from("transactions").update({payment_status:"Owner Override Approved / Membership Active",updated_at:now}).eq("actor_ref",String(member.external_id||memberId)).eq("section","Membership");
  if(alreadySent) return new Response(JSON.stringify({ok:true,emailSent:false,alreadySent:true,memberId:member.external_id||memberId,ownerOverride:true}),{status:200,headers:cors});
  const email=String(member.email||'').trim().toLowerCase();
  if(!email.includes('@')) return new Response(JSON.stringify({ok:true,emailSent:false,error:"member_email_missing",memberId:member.external_id||memberId,ownerOverride:true}),{status:200,headers:cors});
  const {data:resendKey,error:secretErr}=await sb.rpc("get_dbest_secret",{p_name:"dbest_resend_api_key"});
  if(secretErr||!resendKey) return new Response(JSON.stringify({ok:true,emailSent:false,error:"email_service_unavailable",memberId:member.external_id||memberId,ownerOverride:true}),{status:200,headers:cors});
  const name=esc(member.name||"Member"),id=esc(member.external_id||memberId),plan=esc(member.category||"DBest Member"),amount=Number(member.payment_amount||0);
  const subject=`Welcome to DBest — Membership Activated (${member.external_id||memberId})`;
  const text=`Hi ${member.name||'Member'}, welcome to DBest. Your membership has been activated by DBest. Member ID: ${member.external_id||memberId}. Membership: ${member.category||'DBest Member'}. Approved payment: ₹${amount}. You can now log in and use your DBest member dashboard.`;
  const html=`<!doctype html><html><body style="margin:0;background:#f4f7fc;font-family:Arial,Helvetica,sans-serif;color:#13213a"><div style="max-width:620px;margin:28px auto;background:white;border-radius:18px;overflow:hidden;border:1px solid #e1e8f2"><div style="padding:26px;background:linear-gradient(135deg,#10264d,#175cff,#745cff);color:white"><div style="font-size:13px;opacity:.9">DBest • Owner Activation</div><h1 style="margin:8px 0 0;font-size:28px">Hi ${name}, Welcome to DBest.</h1></div><div style="padding:26px"><p>Your membership has been <b>activated by DBest</b>.</p><p><b>Member ID:</b> ${id}<br><b>Membership:</b> ${plan}<br><b>Approved amount:</b> ₹${amount.toLocaleString('en-IN')}</p><p>You can now log in to your DBest account and use your active membership.</p><p style="margin-top:28px">Regards,<br><b>DBest / Sarwashresth Services OPC Pvt. Ltd.</b></p></div></div></body></html>`;
  const mail=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${resendKey}`,"Content-Type":"application/json"},body:JSON.stringify({from:"DBest <no-reply@dbest4u.com>",to:[email],subject,text,html,tags:[{name:"purpose",value:"member-owner-activation"}]})});
  if(mail.ok)await sb.from("onboarding_records").update({payload:{...newPayload,welcome_mail_status:"Sent",welcome_mail_sent_at:now},updated_at:new Date().toISOString()}).eq("id",member.id);
  return new Response(JSON.stringify({ok:true,emailSent:mail.ok,memberId:member.external_id||memberId,ownerOverride:true,emailVerificationBypassed:!member.email_verified}),{status:200,headers:cors});
 }catch(e){console.error(e);return new Response(JSON.stringify({error:"unexpected_error"}),{status:500,headers:cors});}
});
// Delegated onboarding access is checked against the current account and member on every request.
async function delegatedOnboarding(sb:any, token:string, operation:string):Promise<string|null> {
  if(!token || token.length>700) return null;
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  const hash=Array.from(new Uint8Array(bytes)).map(x=>x.toString(16).padStart(2,'0')).join('');
  const {data:s,error:se}=await sb.from('member_sessions_live').select('member_id').eq('token_hash',hash).gt('expires_at',new Date().toISOString()).maybeSingle();
  if(se||!s) return null;
  const memberId=String(s.member_id||'');
  const {data:a,error:ae}=await sb.from('super_admin_accounts').select('admin_id,admin_level,status,permissions,territory_meta,email').eq('territory_meta->>member_id',memberId).eq('admin_level','Super').eq('status','Active').maybeSingle();
  if(ae||!a||a.permissions?.onboarding_full!==true) return null;
  if(!memberId) return null;
  const {data:m,error:me}=await sb.from('onboarding_records').select('external_id,email,status').eq('kind','member').eq('external_id',memberId).is('deleted_at',null).maybeSingle();
  if(me||!m||m.status!=='Active'||String(m.email).toLowerCase()!==String(a.email).toLowerCase()) return null;
  const {error:auditError}=await sb.from('territory_admin_onboarding_audit').insert({admin_id:a.admin_id,action:'onboarding_access',performed_by:memberId,details:{operation}});
  if(auditError) return null;
  return 'Super Admin '+a.admin_id+' (member '+memberId+')';
}
