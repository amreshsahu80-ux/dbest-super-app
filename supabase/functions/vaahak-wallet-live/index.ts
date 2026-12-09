import "jsr:@supabase/functions-js@2/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.112.4";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-vaahak-token, x-dbest-owner-token","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const enc=new TextEncoder();
const out=(b:any,s=200)=>new Response(JSON.stringify(b),{status:s,headers:cors});
const clean=(v:any,n=500)=>String(v??'').trim().slice(0,n);
const safe=(v:any)=>clean(v,120).replace(/[^a-zA-Z0-9._-]+/g,'_')||'proof';
const allowedMimes=['image/jpeg','image/png','image/webp','application/pdf'];
async function sha(v:string){const d=await crypto.subtle.digest('SHA-256',enc.encode(v));return Array.from(new Uint8Array(d)).map(x=>x.toString(16).padStart(2,'0')).join('')}
function istDate(){const p=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const m:any={};for(const x of p)m[x.type]=x.value;return `${m.year}-${m.month}-${m.day}`}
function decodeBase64(v:string){const raw=v.replace(/^data:[^;]+;base64,/,'');const s=atob(raw);return Uint8Array.from(s,c=>c.charCodeAt(0))}

Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return out({error:'method_not_allowed'},405);
 try{
  const url=Deno.env.get('SUPABASE_URL')||'',service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'',clientKey=clean(req.headers.get('apikey'),1000);
  if(!url||!service||!clientKey)return out({error:'invalid_project_client'},401);
  const legacy=clean(Deno.env.get('SUPABASE_ANON_KEY'),1000);let valid=!!legacy&&clientKey===legacy;
  if(!valid){try{const keys=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}');valid=Object.values(keys||{}).some(v=>String(v)===clientKey)}catch{valid=false}}
  if(!valid)return out({error:'invalid_project_client'},401);
  const sb=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const b=await req.json().catch(()=>({})),action=clean(b.action,80);

  async function vaahak(){const token=clean(req.headers.get('x-vaahak-token'),500);if(!token)return null;const h=await sha(token);const {data:s}=await sb.from('vaahak_sessions_live').select('partner_id,expires_at').eq('token_hash',h).gt('expires_at',new Date().toISOString()).order('expires_at',{ascending:false}).limit(1).maybeSingle();if(!s)return null;const {data:p}=await sb.from('vaahak_partners_live').select('id,name,mobile,email,vehicle,vehicle_no,can_ride,can_deliver,owner_approval,agreement_status,agreement_partner_signed_at,owner_assisted_onboarding,operational_hold,available').eq('id',s.partner_id).maybeSingle();return p||null}
  async function owner(){const token=clean(req.headers.get('x-dbest-owner-token'),500);if(!token)return null;const {data,error}=await sb.rpc('validate_owner_session',{p_token:token});return error?null:(data||null)}
  async function ensureAccount(id:string){const {data}=await sb.from('vaahak_wallet_accounts_live').select('partner_id,balance,updated_at').eq('partner_id',id).maybeSingle();if(data)return data;const {data:created,error}=await sb.from('vaahak_wallet_accounts_live').insert({partner_id:id,balance:0}).select('partner_id,balance,updated_at').maybeSingle();if(error&&String(error.code)!=='23505')throw error;if(created)return created;const {data:again}=await sb.from('vaahak_wallet_accounts_live').select('partner_id,balance,updated_at').eq('partner_id',id).maybeSingle();return again||{partner_id:id,balance:0,updated_at:null}}
  async function paymentConfig(){const {data}=await sb.from('app_settings').select('value').eq('key','membership_payment').maybeSingle();const v:any=data?.value||{};const pa=clean(v.upi_id)||'7004630311@icici',pn=clean(v.merchant_qr_payee_name)||'MSSARWASHRESTHSERVICESPRIVATELIMITED',tr=clean(v.merchant_reference)||'EZYS7004630311',mc=clean(v.merchant_category_code)||'1520';return {upiId:pa,payeeName:clean(v.payee_name)||'Sarwashresth Services OPC Pvt. Ltd.',qrPayeeName:pn,merchantReference:tr,mcc:mc,qrPayload:`upi://pay?pa=${encodeURIComponent(pa)}&pn=${encodeURIComponent(pn)}&tr=${encodeURIComponent(tr)}&cu=INR&mc=${encodeURIComponent(mc)}`}}

  if(action==='status'){
   const p=await vaahak();if(!p)return out({error:'vaahak_session_invalid'},401);const account=await ensureAccount(p.id),day=istDate();
   const [{data:txs,error:te},{data:rs,error:re},{data:fees,error:fe},{data:econ,error:ee},{data:sig,error:se}]=await Promise.all([
    sb.from('vaahak_wallet_transactions_live').select('id,tx_type,amount_signed,reference,metadata,created_at').eq('partner_id',p.id).order('created_at',{ascending:false}).limit(30),
    sb.from('vaahak_wallet_recharges_live').select('id,amount,utr,status,submitted_at,decided_at,decision_note').eq('partner_id',p.id).order('submitted_at',{ascending:false}).limit(20),
    sb.from('vaahak_platform_fee_ledger_live').select('id,fee_date,vehicle_class,fee_amount,source_job_id,source_kind,status,created_at').eq('partner_id',p.id).eq('fee_date',day).order('created_at',{ascending:true}),
    sb.rpc('get_vaahak_freedom_status',{p_token:clean(req.headers.get('x-vaahak-token'),500)}),
    sb.from('partner_owner_agreement_signatures').select('signed_at').eq('partner_kind','vaahak').eq('partner_id',p.id).not('signed_at','is',null).limit(1)
   ]);if(te)throw te;if(re)throw re;if(fe)throw fe;if(ee)throw ee;if(se)throw se;
   const pay=await paymentConfig();return out({ok:true,partner:p,activation:{kycHandledSeparately:true,partnerSigned:!!p.agreement_partner_signed_at,ownerApproved:p.owner_approval==='Approved',ownerSigned:!!(sig||[]).length,fullySigned:String(p.agreement_status||'').toLowerCase()==='fully signed'},wallet:{balance:Number(account?.balance||0),updatedAt:account?.updated_at||null,transactions:txs||[],recharges:rs||[]},today:{date:day,fees:fees||[],rideFee:(fees||[]).find((x:any)=>x.source_kind==='ride')||null,marketplaceFee:(fees||[]).find((x:any)=>x.source_kind==='delivery')||null},economy:econ||{},payment:pay});
  }

  if(action==='submit_recharge'){
   const p=await vaahak();if(!p)return out({error:'vaahak_session_invalid'},401);const amount=Number(b.amount||0),utr=clean(b.utr,100),norm=utr.toUpperCase().replace(/[^A-Z0-9]/g,''),mime=clean(b.proofMime,100).toLowerCase(),fileName=safe(b.proofFileName),base64=String(b.proofBase64||'');
   if(!Number.isFinite(amount)||amount<10||amount>50000)return out({error:'invalid_recharge_amount'},400);if(norm.length<6)return out({error:'invalid_utr'},400);if(!allowedMimes.includes(mime))return out({error:'unsupported_proof_type'},400);if(!base64)return out({error:'payment_proof_required'},400);
   let bytes:Uint8Array;try{bytes=decodeBase64(base64)}catch{return out({error:'invalid_proof_data'},400)}if(bytes.byteLength>5*1024*1024)return out({error:'proof_too_large'},413);
   const id=crypto.randomUUID(),ext=mime==='application/pdf'?'pdf':mime==='image/png'?'png':mime==='image/webp'?'webp':'jpg',path=`vaahak/${p.id}/recharges/${id}-${fileName.replace(/\.[^.]+$/,'')}.${ext}`;
   const {error:up}=await sb.storage.from('vaahak-wallet-proof').upload(path,bytes,{contentType:mime,upsert:false});if(up){console.error(up);return out({error:'proof_upload_failed'},500)}
   const {data:r,error}=await sb.from('vaahak_wallet_recharges_live').insert({id,partner_id:p.id,amount:Math.round(amount*100)/100,utr,proof_path:path,proof_mime:mime,proof_file_name:fileName,status:'Pending'}).select('id,amount,utr,status,submitted_at').maybeSingle();
   if(error){await sb.storage.from('vaahak-wallet-proof').remove([path]).catch(()=>{});if(String(error.code)==='23505')return out({error:'utr_already_used'},409);throw error}
   return out({ok:true,recharge:r,message:'Pending Owner Verification'});
  }

  if(action==='owner_list'){
   const who=await owner();if(!who)return out({error:'owner_session_invalid'},401);const status=clean(b.status,30)||'Pending';let q=sb.from('vaahak_wallet_recharges_live').select('id,partner_id,amount,utr,proof_path,proof_mime,proof_file_name,status,submitted_at,decided_at,decided_by,decision_note').order('submitted_at',{ascending:false}).limit(100);if(status!=='All')q=q.eq('status',status);const {data:rows,error}=await q;if(error)throw error;const ids=[...new Set((rows||[]).map((x:any)=>x.partner_id))];let partners:any[]=[];if(ids.length){const pr=await sb.from('vaahak_partners_live').select('id,name,mobile,vehicle,vehicle_no').in('id',ids);if(pr.error)throw pr.error;partners=pr.data||[]}const pm=new Map(partners.map((p:any)=>[p.id,p]));const result=[];for(const r of rows||[]){const {data:signed}=await sb.storage.from('vaahak-wallet-proof').createSignedUrl(r.proof_path,600);const {proof_path,...safeRow}=r;result.push({...safeRow,partner:pm.get(r.partner_id)||null,proofUrl:signed?.signedUrl||null})}return out({ok:true,recharges:result});
  }

  if(action==='owner_decide'){
   const who=await owner();if(!who)return out({error:'owner_session_invalid'},401);const id=clean(b.rechargeId,100),approve=!!b.approve,note=clean(b.note,500);if(!/^[0-9a-f-]{36}$/i.test(id))return out({error:'invalid_recharge_id'},400);const token=clean(req.headers.get('x-dbest-owner-token'),500);const {data,error}=await sb.rpc('dbest_owner_decide_vaahak_wallet_recharge',{p_owner_token:token,p_recharge_id:id,p_approve:approve,p_note:note});if(error){const m=String(error.message||'');if(m.includes('owner_session_invalid'))return out({error:'owner_session_invalid'},401);if(m.includes('recharge_not_found'))return out({error:'recharge_not_found'},404);throw error}return out(data||{ok:true});
  }

  return out({error:'unknown_action'},400);
 }catch(e){console.error(e);return out({error:'unexpected_error',detail:String((e as any)?.message||e)},500)}
});