import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-dbest-partner-token","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json"};
const enc=new TextEncoder();
const json=(b:any,s=200)=>new Response(JSON.stringify(b),{status:s,headers:cors});
const txt=(v:any,n=500)=>String(v??'').trim().slice(0,n);
const emailOf=(v:any)=>txt(v,220).toLowerCase();
const mobileOf=(v:any)=>txt(v,40).replace(/\D/g,'').slice(-10);
async function sha(v:string){const d=await crypto.subtle.digest('SHA-256',enc.encode(v));return Array.from(new Uint8Array(d)).map(x=>x.toString(16).padStart(2,'0')).join('')}
function otp6(){const a=new Uint32Array(1);crypto.getRandomValues(a);return String(a[0]%1000000).padStart(6,'0')}
function accountId(){return 'DBP-'+crypto.randomUUID().replace(/-/g,'').slice(0,12).toUpperCase()}
function validEmail(v:string){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)}
function safeAccount(a:any){return a?{accountId:a.account_id,name:a.name,email:a.email,mobile:a.mobile,roles:a.roles||[],status:a.account_status,linkedMemberId:a.linked_member_id||null}:null}
function safeObj(v:any){return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}

Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return json({error:'method_not_allowed'},405);
 try{
  const url=Deno.env.get('SUPABASE_URL')||'',service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
  if(!url||!service)return json({error:'service_unavailable'},503);
  const sb=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const body=await req.json().catch(()=>({})),action=txt(body.action,40);
  const findPartner=async(login:string)=>{const raw=txt(login,220);let q=sb.from('partner_accounts_live').select('*');if(/\d/.test(raw)&&mobileOf(raw).length===10)q=q.eq('mobile',mobileOf(raw));else q=q.ilike('email',emailOf(raw));const {data,error}=await q.limit(1);if(error)throw error;return data?.[0]||null};
  const paidMemberExists=async(email:string,mobile:string)=>{const {data:e}=await sb.from('onboarding_records').select('external_id,status,payment_status').eq('kind','member').ilike('email',email).is('deleted_at',null).limit(1);if(e?.length)return e[0];if(mobile){const {data:m}=await sb.from('onboarding_records').select('external_id,status,payment_status').eq('kind','member').eq('mobile',mobile).is('deleted_at',null).limit(1);if(m?.length)return m[0]}return null};
  const sendOtp=async(email:string,code:string,purpose:string)=>{const {data:key,error}=await sb.rpc('get_dbest_secret',{p_name:'dbest_resend_api_key'});if(error||!key)throw new Error('email_service_unavailable');const agreement=purpose==='agreement';const subject=agreement?'Sign your DBest Service Partner agreement':purpose==='register'?'Verify your DBest Partner account':'Your DBest Partner login code';const text=agreement?`Your DBest Service Partner agreement OTP is ${code}. It expires in 10 minutes. Enter it only on the DBest agreement screen.`:`Your DBest Partner verification code is ${code}. It expires in 10 minutes. Do not share this code.`;const html=`<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;background:#f5f7fb;margin:0;padding:24px"><table role="presentation" width="100%"><tr><td align="center"><table role="presentation" width="100%" style="max-width:520px;background:#fff;border-radius:16px"><tr><td style="padding:32px"><h2 style="margin:0 0 12px;color:#10213d">${agreement?'DBest Service Partner Agreement':'DBest Partner verification'}</h2><p style="color:#4b5563">Use this 6-digit code:</p><p style="font-size:34px;font-weight:700;letter-spacing:8px;color:#175cff">${code}</p><p style="color:#6b7280">Expires in 10 minutes. Enter it only on the DBest screen.</p></td></tr></table></td></tr></table></body></html>`;const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({from:'DBest <no-reply@dbest4u.com>',to:[email],subject,text,html,tags:[{name:'purpose',value:agreement?'service-partner-agreement-otp':'partner-account-otp'}]})});if(!r.ok){console.error('partner otp email failed',r.status,await r.text());throw new Error('email_send_failed')}};
  const issue=async(email:string,purpose:string,pending:any)=>{const {data:old}=await sb.from('partner_email_otp_live').select('last_sent_at').eq('email',email).maybeSingle();if(old?.last_sent_at&&new Date(old.last_sent_at).getTime()>Date.now()-60000)return {rate:true};const code=otp6(),now=new Date();const {error}=await sb.from('partner_email_otp_live').upsert({email,otp_hash:await sha(code),purpose,pending_payload:pending||{},expires_at:new Date(now.getTime()+10*60000).toISOString(),attempts:0,last_sent_at:now.toISOString(),created_at:now.toISOString()},{onConflict:'email'});if(error)throw error;await sendOtp(email,code,purpose);return {rate:false}};
  const verify=async(email:string,code:string,purpose:string)=>{const {data:o}=await sb.from('partner_email_otp_live').select('*').eq('email',email).eq('purpose',purpose).maybeSingle();if(!o)return {ok:false,reason:'invalid_or_expired_otp'};if(new Date(o.expires_at).getTime()<Date.now()||Number(o.attempts||0)>=5){await sb.from('partner_email_otp_live').delete().eq('email',email);return {ok:false,reason:'invalid_or_expired_otp'}};if(await sha(code)!==o.otp_hash){await sb.from('partner_email_otp_live').update({attempts:Number(o.attempts||0)+1}).eq('email',email);return {ok:false,reason:'invalid_or_expired_otp'}}return {ok:true,row:o}};
  const makeSession=async(a:any)=>{const token=crypto.randomUUID()+crypto.randomUUID();const {error}=await sb.from('partner_sessions_live').insert({token_hash:await sha(token),account_id:a.account_id,expires_at:"9999-12-31T23:59:59.000Z"});if(error)throw error;return token};
  const sessionAccount=async()=>{const token=txt(req.headers.get('x-dbest-partner-token'),500);if(!token)return null;const {data:s}=await sb.from('partner_sessions_live').select('account_id,expires_at').eq('token_hash',await sha(token)).gt('expires_at',new Date().toISOString()).maybeSingle();if(!s)return null;const {data:a}=await sb.from('partner_accounts_live').select('*').eq('account_id',s.account_id).eq('account_status','Active').maybeSingle();return a||null};
  const serviceProfile=async(accountId:string)=>{const {data}=await sb.from('service_partner_profiles_live').select('*').eq('member_id',accountId).maybeSingle();return data||null};

  if(action==='register_request'){
   const name=txt(body.name,180),email=emailOf(body.email),mobile=mobileOf(body.mobile);if(name.length<2||!validEmail(email)||mobile.length!==10)return json({error:'invalid_input'},400);
   const existingMember=await paidMemberExists(email,mobile);if(existingMember&&String(existingMember.status)==='Active'&&['Approved','Razorpay Verified'].includes(String(existingMember.payment_status)))return json({error:'existing_dbest_member',useMemberLogin:true},409);
   const existing=await findPartner(email);if(existing)return json({error:existing.account_status==='Active'?'partner_account_exists':'account_suspended',loginRequired:existing.account_status==='Active'},409);
   const {data:mobileMatch}=await sb.from('partner_accounts_live').select('account_id').eq('mobile',mobile).limit(1);if(mobileMatch?.length)return json({error:'mobile_already_registered'},409);
   const r=await issue(email,'register',{name,mobile,roles:['service_partner']});if(r.rate)return json({error:'otp_rate_limited'},429);return json({ok:true,otpRequired:true});
  }

  if(action==='register_verify'){
   const email=emailOf(body.email),code=txt(body.code,12).replace(/\D/g,'');if(!validEmail(email)||!/^\d{6}$/.test(code))return json({error:'invalid_input'},400);
   const v=await verify(email,code,'register');if(!v.ok)return json({error:v.reason},401);const p=v.row.pending_payload||{},mobile=mobileOf(p.mobile),name=txt(p.name,180);let a=await findPartner(email);
   if(!a){const {data:mm}=await sb.from('partner_accounts_live').select('account_id').eq('mobile',mobile).limit(1);if(mm?.length)return json({error:'mobile_already_registered'},409);const row={account_id:accountId(),name,email,mobile,roles:['service_partner'],account_status:'Active',email_verified:true,updated_at:new Date().toISOString()};const {data,error}=await sb.from('partner_accounts_live').insert(row).select('*').maybeSingle();if(error)throw error;a=data}
   await sb.from('partner_email_otp_live').delete().eq('email',email);const {data:sp,error:spErr}=await sb.from('service_partner_profiles_live').select('approval_status,active,operational_hold,availability_preference').eq('member_id',a.account_id).maybeSingle();if(spErr)throw spErr;
   if(sp?.approval_status==='Approved'&&sp.active&&!sp.operational_hold&&typeof sp.availability_preference==='boolean'){
    const {error}=await sb.from('service_partner_profiles_live').update({availability_status:sp.availability_preference?'Available':'Offline',updated_at:new Date().toISOString()}).eq('member_id',a.account_id);if(error)throw error;
   } const token=await makeSession(a);return json({ok:true,token,account:safeAccount(a)});
  }

  if(action==='login_request'){
   const login=txt(body.login,220);const a=await findPartner(login);if(!a||a.account_status!=='Active')return json({error:'partner_account_not_found'},404);const r=await issue(emailOf(a.email),'login',{account_id:a.account_id});if(r.rate)return json({error:'otp_rate_limited'},429);return json({ok:true,otpRequired:true,maskedEmail:a.email.replace(/^(.{2}).*(@.*)$/,'$1***$2')});
  }

  if(action==='login_verify'){
   const login=txt(body.login,220),code=txt(body.code,12).replace(/\D/g,'');if(!/^\d{6}$/.test(code))return json({error:'invalid_input'},400);const a=await findPartner(login);if(!a||a.account_status!=='Active')return json({error:'partner_account_not_found'},404);const v=await verify(emailOf(a.email),code,'login');if(!v.ok)return json({error:v.reason},401);await sb.from('partner_email_otp_live').delete().eq('email',emailOf(a.email));const {data:sp,error:spErr}=await sb.from('service_partner_profiles_live').select('approval_status,active,operational_hold,availability_preference').eq('member_id',a.account_id).maybeSingle();if(spErr)throw spErr;
   if(sp?.approval_status==='Approved'&&sp.active&&!sp.operational_hold&&typeof sp.availability_preference==='boolean'){
    const {error}=await sb.from('service_partner_profiles_live').update({availability_status:sp.availability_preference?'Available':'Offline',updated_at:new Date().toISOString()}).eq('member_id',a.account_id);if(error)throw error;
   } const token=await makeSession(a);return json({ok:true,token,account:safeAccount(a)});
  }

  if(action==='agreement_status'){
   const a=await sessionAccount();if(!a)return json({error:'partner_session_invalid'},401);const p=await serviceProfile(String(a.account_id));if(!p)return json({error:'service_partner_registration_required'},404);const {data:t}=await sb.from('transactions').select('metadata').eq('transaction_id',p.registration_transaction_id).maybeSingle();const m=safeObj(t?.metadata);return json({ok:true,signed:!!m.agreementPartnerSigned,signedAt:m.agreementPartnerSignedAt||null,agreementVersion:m.agreementVersion||'1.0'});
  }

  if(action==='agreement_request'){
   const a=await sessionAccount();if(!a)return json({error:'partner_session_invalid'},401);const p=await serviceProfile(String(a.account_id));if(!p)return json({error:'service_partner_registration_required'},404);const {data:t}=await sb.from('transactions').select('metadata').eq('transaction_id',p.registration_transaction_id).maybeSingle();const m=safeObj(t?.metadata);if(m.agreementPartnerSigned)return json({ok:true,alreadySigned:true,signedAt:m.agreementPartnerSignedAt||null});const r=await issue(emailOf(a.email),'agreement',{account_id:a.account_id,transaction_id:p.registration_transaction_id,agreement_version:txt(body.version||'1.0',40)});if(r.rate)return json({error:'otp_rate_limited'},429);return json({ok:true,otpRequired:true,maskedEmail:String(a.email).replace(/^(.{2}).*(@.*)$/,'$1***$2')});
  }

  if(action==='agreement_verify'){
   const a=await sessionAccount();if(!a)return json({error:'partner_session_invalid'},401);const code=txt(body.code,12).replace(/\D/g,'');if(!/^\d{6}$/.test(code))return json({error:'invalid_input'},400);const v=await verify(emailOf(a.email),code,'agreement');if(!v.ok)return json({error:v.reason},401);const p=await serviceProfile(String(a.account_id));if(!p)return json({error:'service_partner_registration_required'},404);const txid=String(p.registration_transaction_id||v.row?.pending_payload?.transaction_id||'');if(!txid)return json({error:'registration_transaction_required'},409);const {data:t}=await sb.from('transactions').select('metadata').eq('transaction_id',txid).maybeSingle();const now=new Date().toISOString(),m={...safeObj(t?.metadata),agreementPartnerSigned:true,agreementPartnerSignedAt:now,agreementPartnerEmail:String(a.email),agreementPartnerChannel:'email_otp',agreementVersion:txt(v.row?.pending_payload?.agreement_version||body.version||'1.0',40),agreementStatus:'Partner Signed / Owner Signature Pending'};const {error}=await sb.from('transactions').update({metadata:m,updated_at:now}).eq('transaction_id',txid);if(error)throw error;await sb.from('partner_email_otp_live').delete().eq('email',emailOf(a.email));return json({ok:true,signed:true,signedAt:now,agreementStatus:m.agreementStatus});
  }

  if(action==='me'){
   const a=await sessionAccount();if(!a)return json({error:'partner_session_invalid'},401);return json({ok:true,account:safeAccount(a)});
  }

  if(action==='signout'){
   const token=txt(req.headers.get('x-dbest-partner-token'),500);if(token){const hash=await sha(token),now=new Date().toISOString();
    const {data:s,error:lookup}=await sb.from('partner_sessions_live').select('account_id').eq('token_hash',hash).gt('expires_at',now).maybeSingle();if(lookup)throw lookup;
    if(s){const {data:other,error:oe}=await sb.from('partner_sessions_live').select('token_hash').eq('account_id',s.account_id).neq('token_hash',hash).gt('expires_at',now).limit(1);if(oe)throw oe;
     const {data:members,error:me}=await sb.from('member_sessions_live').select('token_hash').eq('member_id',s.account_id).gt('expires_at',now).limit(1);if(me)throw me;
     if(!other?.length&&!members?.length){const {data:sp,error:spErr}=await sb.from('service_partner_profiles_live').select('availability_status,availability_preference').eq('member_id',s.account_id).maybeSingle();if(spErr)throw spErr;
      if(sp){const {error}=await sb.from('service_partner_profiles_live').update({availability_preference:sp.availability_preference??(sp.availability_status==='Available'),availability_status:'Offline',updated_at:now}).eq('member_id',s.account_id).eq('availability_status','Available');if(error)throw error}}}
    const {error}=await sb.from('partner_sessions_live').delete().eq('token_hash',hash);if(error)throw error}return json({ok:true});
  }
  return json({error:'unknown_action'},400);
 }catch(e){console.error(e);const m=String((e as any)?.message||e);return json({error:m==='email_service_unavailable'||m==='email_send_failed'?m:'unexpected_error'},m==='email_service_unavailable'?503:m==='email_send_failed'?502:500)}
});