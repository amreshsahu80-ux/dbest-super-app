import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-dbest-member-token,x-dbest-partner-token,x-dbest-owner-token","Access-Control-Allow-Methods":"POST,OPTIONS"};
const enc=new TextEncoder();
const BUCKET='service-documents';
const MAX=8*1024*1024;
const allowed=(t:string)=>t==='application/pdf'||t.startsWith('image/')||t==='application/msword'||t==='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const json=(b:any,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors,'Content-Type':'application/json'}});
const txt=(v:any,n=500)=>String(v??'').trim().slice(0,n);
async function sha(v:string){const d=await crypto.subtle.digest('SHA-256',enc.encode(v));return Array.from(new Uint8Array(d)).map(x=>x.toString(16).padStart(2,'0')).join('')}
async function memberIdFromToken(sb:any,token:string){if(!token)return'';const {data}=await sb.from('member_sessions_live').select('member_id,expires_at').eq('token_hash',await sha(token)).gt('expires_at',new Date().toISOString()).maybeSingle();return txt(data?.member_id,100)}
async function partnerIdFromToken(sb:any,token:string){if(!token)return'';const {data:s}=await sb.from('partner_sessions_live').select('account_id,expires_at').eq('token_hash',await sha(token)).gt('expires_at',new Date().toISOString()).maybeSingle();if(!s?.account_id)return'';const {data:a}=await sb.from('partner_accounts_live').select('account_id').eq('account_id',s.account_id).eq('account_status','Active').maybeSingle();return txt(a?.account_id,100)}
async function ownerOk(sb:any,token:string){if(!token)return false;const {data,error}=await sb.rpc('validate_owner_session',{p_token:token});return !error&&!!data}
function safeName(s:string){return s.replace(/[^A-Za-z0-9._-]+/g,'_').replace(/^_+|_+$/g,'').slice(0,120)||'document'}
async function ensureBucket(sb:any){const {data}=await sb.storage.getBucket(BUCKET);if(data)return;const {error}=await sb.storage.createBucket(BUCKET,{public:false,fileSizeLimit:MAX,allowedMimeTypes:['application/pdf','image/jpeg','image/png','image/webp','image/heic','image/heif','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document']});if(error&&!/already exists/i.test(String(error.message||'')))throw error}

Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return json({error:'method_not_allowed'},405);
 try{
  const url=Deno.env.get('SUPABASE_URL')||'',service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
  if(!url||!service)return json({error:'service_unavailable'},503);
  const sb=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const ct=req.headers.get('content-type')||'';

  if(ct.includes('multipart/form-data')){
   const memberToken=txt(req.headers.get('x-dbest-member-token'),500),partnerToken=txt(req.headers.get('x-dbest-partner-token'),500);
   const memberId=await memberIdFromToken(sb,memberToken),partnerId=!memberId?await partnerIdFromToken(sb,partnerToken):'';const actorId=memberId||partnerId;
   if(!actorId)return json({error:'partner_or_member_session_invalid'},401);
   const fd=await req.formData();const txid=txt(fd.get('transaction_id'),120),field=txt(fd.get('field'),100)||'document',file=fd.get('file');
   if(!txid)return json({error:'transaction_id_required'},400);if(!(file instanceof File))return json({error:'file_required'},400);if(file.size<=0||file.size>MAX)return json({error:'file_size_invalid',maxBytes:MAX},400);const mime=txt(file.type||'application/octet-stream',160);if(!allowed(mime))return json({error:'file_type_not_allowed'},400);
   const {data:reqRow}=await sb.from('service_requests_live').select('transaction_id,member_id').eq('transaction_id',txid).eq('member_id',actorId).maybeSingle();
   let owned=!!reqRow;if(!owned){const {data:p}=await sb.from('service_partner_profiles_live').select('member_id,registration_transaction_id').eq('member_id',actorId).eq('registration_transaction_id',txid).maybeSingle();owned=!!p}
   if(!owned)return json({error:'registration_or_service_request_not_found'},404);
   await ensureBucket(sb);const path=`${safeName(actorId)}/${safeName(txid)}/${safeName(field)}-${crypto.randomUUID()}-${safeName(file.name)}`;const bytes=new Uint8Array(await file.arrayBuffer());const {error:upErr}=await sb.storage.from(BUCKET).upload(path,bytes,{contentType:mime,upsert:false,cacheControl:'0'});if(upErr)throw upErr;
   const {data:row,error:dbErr}=await sb.from('service_request_documents').insert({transaction_id:txid,member_id:actorId,field_name:field,storage_path:path,file_name:txt(file.name,180),content_type:mime,size_bytes:file.size}).select('*').maybeSingle();if(dbErr){await sb.storage.from(BUCKET).remove([path]);throw dbErr}
   return json({ok:true,document:{id:row.id,field_name:row.field_name,file_name:row.file_name,content_type:row.content_type,size_bytes:row.size_bytes}});
  }

  const body=await req.json().catch(()=>({})),action=txt(body.action,40);
  if(action==='owner_list'){
   const token=txt(req.headers.get('x-dbest-owner-token'),500);const realOwner=await ownerOk(sb,token);const delegated=!realOwner?await delegatedOnboarding(sb,token,'documents:owner_list'):null;if(!realOwner&&!delegated)return json({error:'owner_session_invalid'},401);const txid=txt(body.transactionId||body.transaction_id,120);if(!txid)return json({error:'transaction_id_required'},400);
   if(delegated){const [{data:p},{data:k}]=await Promise.all([sb.from('service_partner_profiles_live').select('member_id').eq('registration_transaction_id',txid).limit(1).maybeSingle(),sb.from('service_requests_live').select('transaction_id').eq('transaction_id',txid).eq('section','Payout KYC').maybeSingle()]);if(!p&&!k)return json({error:'onboarding_document_required'},403);}
   const {data:rows,error}=await sb.from('service_request_documents').select('id,field_name,file_name,content_type,size_bytes,storage_path,created_at').eq('transaction_id',txid).order('created_at',{ascending:true});if(error)throw error;const docs=[];for(const r of rows||[]){const {data}=await sb.storage.from(BUCKET).createSignedUrl(r.storage_path,600);docs.push({id:r.id,field_name:r.field_name,file_name:r.file_name,content_type:r.content_type,size_bytes:r.size_bytes,created_at:r.created_at,url:data?.signedUrl||null})}return json({ok:true,documents:docs});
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
