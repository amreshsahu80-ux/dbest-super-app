import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors={
  "Access-Control-Allow-Origin":"*",
  "Access-Control-Allow-Headers":"authorization,apikey,content-type,x-dbest-member-token,x-dbest-owner-token",
  "Access-Control-Allow-Methods":"POST,OPTIONS",
  "Content-Type":"application/json"
};
const enc=new TextEncoder();
const json=(b:any,s=200)=>new Response(JSON.stringify(b),{status:s,headers:cors});
const txt=(v:any,n=500)=>String(v??'').trim().slice(0,n);
const num=(v:any)=>{const n=Number(v);return Number.isFinite(n)?n:0};
const esc=(s:any)=>String(s??'').replace(/[&<>\"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'\"':"&quot;"}[c]||c));
async function sha(v:string){const d=await crypto.subtle.digest('SHA-256',enc.encode(v));return Array.from(new Uint8Array(d)).map(x=>x.toString(16).padStart(2,'0')).join('')}
function safeObj(v:any){return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}
function documentManifest(v:any){
  const o=safeObj(v),out:any={};
  for(const [k,x] of Object.entries(o)){
    const r:any=safeObj(x);
    out[txt(k,80)]={name:txt(r.name||r.fileName||k,180),type:txt(r.type||r.mime||'',100),size:num(r.size||0)};
  }
  return out;
}
function mailSummary(app:any){
  const out:any={};
  const blocked=/(aadhaar|aadhar|pan|bank|account|ifsc|chassis|passport|password|otp|pin|card|cvv|dob|birth)/i;
  for(const [k,v] of Object.entries(safeObj(app))){
    if(blocked.test(k))continue;
    const s=txt(v,220);if(s)out[k]=s;
  }
  return out;
}

Deno.serve(async(req:Request)=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
  if(req.method!=='POST')return json({error:'method_not_allowed'},405);
  try{
    const url=Deno.env.get('SUPABASE_URL')||'',service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
    if(!url||!service)return json({error:'service_unavailable'},503);
    const sb=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
    const body=await req.json().catch(()=>({})),action=txt(body.action||'create',40);

    if(action==='create'){
      const token=txt(req.headers.get('x-dbest-member-token'),500);if(!token)return json({error:'member_session_required'},401);
      const {data:sess}=await sb.from('member_sessions_live').select('member_id,expires_at').eq('token_hash',await sha(token)).gt('expires_at',new Date().toISOString()).maybeSingle();
      if(!sess)return json({error:'member_session_invalid'},401);
      const memberId=txt(sess.member_id,100);
      const {data:member}=await sb.from('onboarding_records').select('external_id,name,email,mobile,status,payment_status').eq('kind','member').eq('external_id',memberId).is('deleted_at',null).maybeSingle();
      if(!member||String(member.status||'')!=='Active')return json({error:'active_member_required'},403);

      const tx=body.transaction||body;
      const txid=txt(tx.transactionId||tx.id,120);if(!txid)return json({error:'transaction_id_required'},400);
      const section=txt(tx.section,160)||'DBest Manual Service';
      const subsection=txt(tx.sub||tx.subsection,180);
      const application=safeObj(tx.application||tx.meta?.application);
      const docs=documentManifest(tx.documents||tx.meta?.documents);
      const requestId='SR-'+txid.replace(/[^A-Za-z0-9_-]/g,'').slice(0,100);
      const now=new Date().toISOString();
      const {data:existing}=await sb.from('service_requests_live').select('id,email_status,email_sent_at,created_at').eq('transaction_id',txid).maybeSingle();
      const row={
        request_id:requestId,transaction_id:txid,member_id:memberId,member_name:txt(member.name,180),member_email:txt(member.email,220),member_mobile:txt(member.mobile,80),
        section,subsection,amount:num(tx.amount),payment_status:txt(tx.paymentStatus||tx.paymentStage||tx.status||'Payment Pending',160),status:existing?'New':'New',
        application,document_manifest:docs,updated_at:now
      };
      const {data:stored,error:storeErr}=await sb.from('service_requests_live').upsert(row,{onConflict:'transaction_id'}).select('*').maybeSingle();
      if(storeErr)throw storeErr;

      const {data:ops}=await sb.from('app_settings').select('value').eq('key','manual_service_operations').maybeSingle();
      const cfg=safeObj(ops?.value),opsEmail=txt(cfg.email,220),enabled=cfg.enabled!==false;
      if(!opsEmail||!enabled)return json({ok:true,request:stored,emailSent:false,emailStatus:'disabled_or_unconfigured'});
      if(existing?.email_sent_at)return json({ok:true,request:stored,emailSent:false,emailStatus:'already_sent'});

      const {data:resendKey}=await sb.rpc('get_dbest_secret',{p_name:'dbest_resend_api_key'});
      if(!resendKey){await sb.from('service_requests_live').update({notification_to:opsEmail,email_status:'Email Service Unavailable',updated_at:new Date().toISOString()}).eq('transaction_id',txid);return json({ok:true,request:stored,emailSent:false,emailStatus:'email_service_unavailable'});}

      const summary=mailSummary(application);
      const summaryRows=Object.entries(summary).map(([k,v])=>`<tr><td style="padding:7px;border-bottom:1px solid #eef2f7;color:#64748b">${esc(k)}</td><td style="padding:7px;border-bottom:1px solid #eef2f7"><b>${esc(v)}</b></td></tr>`).join('');
      const subject=`DBest Service Request • ${section}${subsection?' • '+subsection:''} • ${txid}`;
      const text=`New DBest manual service request. Request ID: ${requestId}. Transaction ID: ${txid}. Member: ${member.name||memberId} (${memberId}). Service: ${section}${subsection?' / '+subsection:''}. Amount: ₹${num(tx.amount)}. Payment/transaction status: ${txt(tx.paymentStatus||tx.paymentStage||tx.status||'Payment Pending',160)}. Open the DBest Owner console to review the full application and authorised documents. Do not process until payment/eligibility is confirmed where applicable.`;
      const html=`<!doctype html><html><body style="margin:0;background:#f4f7fc;font-family:Arial,Helvetica,sans-serif;color:#13213a"><div style="max-width:680px;margin:28px auto;background:#fff;border:1px solid #e1e8f2;border-radius:18px;overflow:hidden"><div style="padding:22px 26px;background:linear-gradient(135deg,#10264d,#175cff);color:white"><small>DBest • Manual Service Operations</small><h2 style="margin:7px 0 0">New Service Request</h2></div><div style="padding:24px 26px"><table style="width:100%;border-collapse:collapse"><tr><td style="padding:8px;border-bottom:1px solid #eef2f7">Request ID</td><td style="padding:8px;border-bottom:1px solid #eef2f7"><b>${esc(requestId)}</b></td></tr><tr><td style="padding:8px;border-bottom:1px solid #eef2f7">Transaction ID</td><td style="padding:8px;border-bottom:1px solid #eef2f7"><b>${esc(txid)}</b></td></tr><tr><td style="padding:8px;border-bottom:1px solid #eef2f7">Member</td><td style="padding:8px;border-bottom:1px solid #eef2f7"><b>${esc(member.name||memberId)}</b> (${esc(memberId)})</td></tr><tr><td style="padding:8px;border-bottom:1px solid #eef2f7">Contact</td><td style="padding:8px;border-bottom:1px solid #eef2f7">${esc(member.mobile||'—')} • ${esc(member.email||'—')}</td></tr><tr><td style="padding:8px;border-bottom:1px solid #eef2f7">Service</td><td style="padding:8px;border-bottom:1px solid #eef2f7"><b>${esc(section)}${subsection?' / '+esc(subsection):''}</b></td></tr><tr><td style="padding:8px;border-bottom:1px solid #eef2f7">Amount</td><td style="padding:8px;border-bottom:1px solid #eef2f7"><b>₹${num(tx.amount).toLocaleString('en-IN')}</b></td></tr><tr><td style="padding:8px;border-bottom:1px solid #eef2f7">Payment / Status</td><td style="padding:8px;border-bottom:1px solid #eef2f7"><b>${esc(tx.paymentStatus||tx.paymentStage||tx.status||'Payment Pending')}</b></td></tr></table>${summaryRows?`<h3 style="margin-top:20px">Non-sensitive Application Summary</h3><table style="width:100%;border-collapse:collapse">${summaryRows}</table>`:''}<div style="margin-top:20px;padding:12px 14px;border-radius:12px;background:#fff7e8;border:1px solid #f6ddb0;color:#76520c"><b>Privacy:</b> Identity documents are not attached to this email. Open the authenticated DBest Owner console to review documents. Confirm payment/eligibility before processing where applicable.</div><p style="margin-top:22px"><a href="https://dbest4u.com" style="display:inline-block;background:#175cff;color:white;text-decoration:none;padding:11px 16px;border-radius:10px;font-weight:bold">Open DBest Owner Console</a></p></div></div></body></html>`;
      const mail=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${resendKey}`,'Content-Type':'application/json'},body:JSON.stringify({from:'DBest <no-reply@dbest4u.com>',to:[opsEmail],subject,text,html,tags:[{name:'purpose',value:'manual-service-request'}]})});
      let mailData:any={};try{mailData=await mail.json()}catch(_){ }
      if(!mail.ok){console.error('Service request email failed',mail.status,mailData);await sb.from('service_requests_live').update({notification_to:opsEmail,email_status:'Failed',updated_at:new Date().toISOString()}).eq('transaction_id',txid);return json({ok:true,request:stored,emailSent:false,emailStatus:'failed'});}
      await sb.from('service_requests_live').update({notification_to:opsEmail,email_status:'Sent',email_id:txt(mailData?.id,180),email_sent_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('transaction_id',txid);
      return json({ok:true,request:{...stored,notification_to:opsEmail,email_status:'Sent'},emailSent:true});
    }

    const ownerToken=txt(req.headers.get('x-dbest-owner-token'),500);if(!ownerToken)return json({error:'owner_session_required'},401);
    const {data:ownerData,error:ownerErr}=await sb.rpc('validate_owner_session',{p_token:ownerToken});
    const delegated=(!ownerErr&&ownerData)?null:(['list','update'].includes(action)?await delegatedOnboarding(sb,ownerToken,'payout_kyc:'+action):null);
    const owner=(!ownerErr&&ownerData)||delegated;if(!owner)return json({error:'owner_session_invalid'},401);

    if(action==='list'){
      const {data,error}=await sb.from('service_requests_live').select('*').order('created_at',{ascending:false}).limit(500);if(error)throw error;
      const {data:ops}=await sb.from('app_settings').select('value').eq('key','manual_service_operations').maybeSingle();
      return json({ok:true,requests:delegated?(data||[]).filter((r:any)=>r.section==='Payout KYC'):(data||[]),settings:delegated?{}:safeObj(ops?.value)});
    }
    if(action==='update'){
      const transactionId=txt(body.transactionId||body.transaction_id,120);if(!transactionId)return json({error:'transaction_id_required'},400);
      const allowed=new Set(['New','In Progress','Awaiting Customer','Completed','Rejected']);
      const status=txt(body.status,80);if(status&&!allowed.has(status))return json({error:'invalid_status'},400);
      const {data:before,error:beforeErr}=await sb.from('service_requests_live').select('*').eq('transaction_id',transactionId).maybeSingle();if(beforeErr)throw beforeErr;if(!before)return json({error:'request_not_found'},404);
      if(delegated&&(before.section!=='Payout KYC'||!((status==='Completed'&&body.paymentStatus==='KYC Verified / Payout Eligible')||(status==='Rejected'&&body.paymentStatus==='KYC Rejected / Payout On Hold'))))return json({error:'onboarding_scope_required'},403);
      const patch:any={updated_at:new Date().toISOString()};if(status)patch.status=status;if(Object.prototype.hasOwnProperty.call(body,'ownerNote'))patch.owner_note=txt(body.ownerNote,2000);if(Object.prototype.hasOwnProperty.call(body,'paymentStatus'))patch.payment_status=txt(body.paymentStatus,160);
      const {data,error}=await sb.from('service_requests_live').update(patch).eq('transaction_id',transactionId).select('*').maybeSingle();if(error)throw error;

      if(String(before.section||'')==='Payout KYC'&&before.member_id&&(status==='Completed'||status==='Rejected')){
        const {data:m,error:me}=await sb.from('onboarding_records').select('id,payload').eq('kind','member').eq('external_id',String(before.member_id)).is('deleted_at',null).maybeSingle();if(me)throw me;
        if(m){
          const p=safeObj(m.payload),verified=status==='Completed',now=new Date().toISOString();
          const next={...p,payout_profile_status:verified?'Verified':'Rejected',payout_enabled:verified,payout_kyc_transaction_id:transactionId,payout_kyc_verified_at:verified?now:null,payout_kyc_rejected_at:verified?null:now,payout_kyc_reviewed_by:String(owner)};
          const {error:ue}=await sb.from('onboarding_records').update({payload:next,updated_at:now}).eq('id',m.id);if(ue)throw ue;
        }
      }
      return json({ok:true,request:data});
    }
    if(action==='save_settings'){
      const email=txt(body.email,220).toLowerCase();if(!/^\S+@\S+\.\S+$/.test(email))return json({error:'valid_email_required'},400);
      const value={email,enabled:body.enabled!==false,updatedBy:String(owner),updatedAt:new Date().toISOString()};
      const {error}=await sb.from('app_settings').upsert({key:'manual_service_operations',value,updated_at:new Date().toISOString()},{onConflict:'key'});if(error)throw error;return json({ok:true,settings:value});
    }
    return json({error:'unknown_action'},400);
  }catch(e){console.error(e);return json({error:'unexpected_error',detail:String((e as any)?.message||e)},500)}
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
