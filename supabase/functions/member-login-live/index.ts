import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-dbest-member-token","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const enc=new TextEncoder();
async function sha(v:string){const d=await crypto.subtle.digest("SHA-256",enc.encode(v));return Array.from(new Uint8Array(d)).map(x=>x.toString(16).padStart(2,"0")).join("")}
const json=(body:any,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
const mask=(e:string)=>{const [a,b]=String(e||'').split('@');if(!a||!b)return 'your registered email';return (a.length<=2?a[0]+'*':a.slice(0,2)+'***')+'@'+b};
const safeObj=(v:any)=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const DEMO:Record<string,string>={
  DMGUEST01:'4dfe79b6a5228163412c89c54794eee34ad15f6604862ba5bd216286605420fb',
  DMPROMO01:'6d8cec27ad86798d665ee6ccf209d637d4ee29b29e5c23c9146f5d6ae249f85d',
  DMPRIME01:'7852e364fd52e3bdd0646452cb274058c8d3d6d42219754500ad6205c7d0dcac',
  DMLEADER01:'084d74d389345d0eb4bdaf9344bb745d118bf62fde5e36b8f482f5fb93ba4a57'
};
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
 if(req.method!=='POST') return json({error:'method_not_allowed'},405);
 try{
  const body=await req.json().catch(()=>({}));
  const action=String(body.action||'request').trim().toLowerCase();
  const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
  if(action==='signout'){
   const token=String(req.headers.get('x-dbest-member-token')||'').trim().slice(0,500);
   if(token){const hash=await sha(token),now=new Date().toISOString();
    const {data:s,error:lookup}=await sb.from('member_sessions_live').select('member_id').eq('token_hash',hash).maybeSingle();if(lookup)throw lookup;
    if(s){const {data:other,error:oe}=await sb.from('member_sessions_live').select('token_hash').eq('member_id',s.member_id).neq('token_hash',hash).gt('expires_at',now).limit(1);if(oe)throw oe;
     const {data:partners,error:pe}=await sb.from('partner_sessions_live').select('token_hash').eq('account_id',s.member_id).gt('expires_at',now).limit(1);if(pe)throw pe;
     if(!other?.length&&!partners?.length){const {data:sp,error:spErr}=await sb.from('service_partner_profiles_live').select('availability_status,availability_preference').eq('member_id',s.member_id).maybeSingle();if(spErr)throw spErr;
      if(sp){const {error}=await sb.from('service_partner_profiles_live').update({availability_preference:sp.availability_preference??(sp.availability_status==='Available'),availability_status:'Offline',updated_at:now}).eq('member_id',s.member_id).eq('availability_status','Available');if(error)throw error}}}
    const {error}=await sb.from('member_sessions_live').delete().eq('token_hash',hash);if(error)throw error}
   return json({ok:true});
  }
  if(action==='persist_session'){
   const token=String(req.headers.get('x-dbest-member-token')||'').trim().slice(0,500);if(!token)return json({error:'member_session_invalid'},401);
   const hash=await sha(token),now=new Date().toISOString();const {data:s,error}=await sb.from('member_sessions_live').select('member_id').eq('token_hash',hash).gt('expires_at',now).maybeSingle();if(error)throw error;if(!s)return json({error:'member_session_invalid'},401);
   const {data:member,error:me}=await sb.from('onboarding_records').select('external_id').eq('kind','member').eq('external_id',s.member_id).eq('status','Active').is('deleted_at',null).in('payment_status',['Approved','Razorpay Verified','PayU Verified','Verified','Starter Free']).maybeSingle();if(me)throw me;if(!member)return json({error:'member_session_invalid'},401);
   const {error:updated}=await sb.from('member_sessions_live').update({expires_at:'9999-12-31T23:59:59.000Z'}).eq('token_hash',hash).gt('expires_at',now);if(updated)throw updated;return json({ok:true});
  }
  const toMember=(r:any)=>{const p=safeObj(r.payload);return {id:String(r.external_id||''),name:String(r.name||''),email:String(r.email||''),mobile:String(r.mobile||''),tier:String(r.category||'guest').toLowerCase(),status:'Active',paymentStatus:String(r.payment_status||''),paidAmount:Number(r.payment_amount||0),paymentRef:String(r.payment_ref||''),ref:String(p.referral_code||''),upline:String(p.upline||p.referral_upline||''),city:String(p.city||''),pan:String(p.pan||''),aadhaar:String(p.aadhaar||''),kyc:String(p.kyc_status||'Approved'),card:(p.card_issued===true||['approved','not required'].includes(String(p.kyc_status||'').toLowerCase())),emailVerified:!!r.email_verified}};
  const sessionResponse=async(row:any)=>{const token=crypto.randomUUID()+crypto.randomUUID();const {error:sessionError}=await sb.from('member_sessions_live').insert({token_hash:await sha(token),member_id:String(row.external_id||''),expires_at:'9999-12-31T23:59:59.000Z'});if(sessionError)throw sessionError;const {data:sp,error:spErr}=await sb.from('service_partner_profiles_live').select('approval_status,active,operational_hold,availability_preference').eq('member_id',String(row.external_id||'')).maybeSingle();if(spErr)throw spErr;
   if(sp?.approval_status==='Approved'&&sp.active&&!sp.operational_hold&&typeof sp.availability_preference==='boolean'){
    const {error}=await sb.from('service_partner_profiles_live').update({availability_status:sp.availability_preference?'Available':'Offline',updated_at:new Date().toISOString()}).eq('member_id',String(row.external_id||''));if(error)throw error;
   } const member=toMember(row);const {data:allRows}=await sb.from('onboarding_records').select('*').eq('kind','member').eq('status','Active').in('payment_status',['Approved','Razorpay Verified','PayU Verified','Verified','Starter Free']).is('deleted_at',null);const all=(allRows||[]).map(toMember),byUpline=new Map<string,any[]>();for(const m of all){const k=String(m.upline||'');if(!byUpline.has(k))byUpline.set(k,[]);byUpline.get(k)!.push(m)}const branch:any[]=[];const seen=new Set<string>();const walk=(ref:string)=>{for(const m of(byUpline.get(ref)||[])){if(seen.has(m.id))continue;seen.add(m.id);branch.push(m);if(m.ref)walk(m.ref)}};if(member.ref)walk(member.ref);const ids=[member.id,...branch.map(x=>x.id)];let transactions:any[]=[];if(ids.length){const {data:tx}=await sb.from('transactions').select('*').in('actor_ref',ids).order('transaction_date',{ascending:false}).limit(500);transactions=(tx||[]).map((t:any)=>({id:String(t.transaction_id||t.id),userId:String(t.actor_ref||''),user:String(t.actor_name||''),section:String(t.section||''),sub:String(t.subsection||''),amount:Number(t.amount||0),status:String(t.payment_status||''),partner:String(t.counterparty_name||''),createdISO:String(t.transaction_date||t.created_at||''),created:String(t.transaction_date||t.created_at||''),details:String(t.reference||''),meta:t.metadata||{}}))}return json({ok:true,token,member,branch,transactions})};
  if(action==='demo_login'){
    const id=String(body.login||'').trim().toUpperCase();
    const password=String(body.password||'');
    if(!DEMO[id])return json({error:'demo_member_not_allowed'},403);
    if((await sha(password))!==DEMO[id])return json({error:'invalid_demo_credentials'},401);
    const {data:rows,error}=await sb.from('onboarding_records').select('*').eq('kind','member').eq('external_id',id).eq('status','Active').in('payment_status',['Approved','Razorpay Verified','PayU Verified','Verified','Starter Free']).is('deleted_at',null).limit(1);
    if(error)throw error;const row=rows?.[0];if(!row)return json({error:'demo_member_not_found'},404);
    return await sessionResponse(row);
  }
  if(action==='supabase_session'){
    const accessToken=String(body.accessToken||'').trim();if(!accessToken)return json({error:'supabase_session_required'},401);
    const {data:userData,error:userError}=await sb.auth.getUser(accessToken);if(userError||!userData?.user)return json({error:'supabase_session_invalid'},401);
    const email=String(userData.user.email||'').trim().toLowerCase();if(!email)return json({error:'verified_email_required'},409);
    const {data:rows,error}=await sb.from('onboarding_records').select('*').eq('kind','member').eq('status','Active').in('payment_status',['Approved','Razorpay Verified','PayU Verified','Verified','Starter Free']).ilike('email',email).is('deleted_at',null).order('updated_at',{ascending:false}).limit(1);if(error)throw error;const row=rows?.[0];if(!row)return json({error:'active_member_not_found'},404);
    return await sessionResponse(row);
  }
  const raw=String(body.login||'').trim();if(!raw)return json({error:'login_required'},400);
  const up=raw.toUpperCase(),em=raw.toLowerCase(),mob=raw.replace(/\D/g,'').slice(-10);
  let q=sb.from('onboarding_records').select('*').eq('kind','member').eq('status','Active').in('payment_status',['Approved','Razorpay Verified','PayU Verified','Verified','Starter Free']).is('deleted_at',null);
  if(em.includes('@')) q=q.eq('email',em); else if(/^\d{10}$/.test(mob)) q=q.eq('mobile',mob); else q=q.eq('external_id',up);
  const {data,error}=await q.order('updated_at',{ascending:false}).limit(1);if(error)throw error;const row=data?.[0];if(!row)return json({error:'member_not_found'},404);
  const email=String(row.email||'').trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json({error:'registered_email_missing'},409);
  if(action==='request'){
    const {data:code,error:issueError}=await sb.rpc('issue_member_email_otp',{p_email:email});if(issueError){const msg=String(issueError.message||'');return json({error:msg.includes('otp_rate_limited')?'otp_rate_limited':'otp_issue_failed'},msg.includes('otp_rate_limited')?429:400)}
    const {data:resendKey,error:secretError}=await sb.rpc('get_dbest_secret',{p_name:'dbest_resend_api_key'});if(secretError||!resendKey)return json({error:'email_service_unavailable'},503);
    const subject='Your DBest login verification code',text=`Your DBest login verification code is ${code}. It expires in 10 minutes. Do not share this code with anyone.`,html=`<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;background:#f5f7fb;margin:0;padding:24px"><div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;padding:32px"><h2 style="color:#10213d">DBest secure login</h2><p>Use this 6-digit code:</p><div style="font-size:34px;font-weight:700;letter-spacing:8px;color:#175cff;margin:20px 0">${code}</div><p style="color:#6b7280">Expires in 10 minutes. Do not share it.</p></div></body></html>`;
    const mail=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${resendKey}`,'Content-Type':'application/json'},body:JSON.stringify({from:'DBest <no-reply@dbest4u.com>',to:[email],subject,text,html,tags:[{name:'purpose',value:'member-login-otp'}]})});if(!mail.ok)return json({error:'email_send_failed'},502);return json({ok:true,otpRequired:true,maskedEmail:mask(email)});
  }
  if(action!=='verify')return json({error:'unknown_action'},400);
  const code=String(body.code||'').replace(/\D/g,'');if(!/^\d{6}$/.test(code))return json({error:'invalid_otp_format'},400);
  const {data:verified,error:verifyError}=await sb.rpc('verify_member_email_otp',{p_email:email,p_code:code});if(verifyError||!verified)return json({error:'invalid_or_expired_otp'},401);
  return await sessionResponse(row);
 }catch(e){console.error(e);return json({error:'unexpected_error'},500)}
});