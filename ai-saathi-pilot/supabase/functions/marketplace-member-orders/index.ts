import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-dbest-member-token","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const enc=new TextEncoder();
const json=(b:any,s=200)=>new Response(JSON.stringify(b),{status:s,headers:cors});
async function sha(v:string){const d=await crypto.subtle.digest('SHA-256',enc.encode(v));return Array.from(new Uint8Array(d)).map(x=>x.toString(16).padStart(2,'0')).join('')}
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return json({error:'method_not_allowed'},405);
 try{
  const url=Deno.env.get('SUPABASE_URL')||'',service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
  if(!url||!service)return json({error:'service_unavailable'},503);
  const got=String(req.headers.get('apikey')||'').trim(),legacy=String(Deno.env.get('SUPABASE_ANON_KEY')||'').trim();
  let keyOk=!!got&&!!legacy&&got===legacy;
  if(!keyOk){try{const p=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}');keyOk=Object.values(p||{}).some((v:any)=>String(v)===got)}catch(_){}}
  if(!keyOk)return json({error:'invalid_project_client'},401);
  const token=String(req.headers.get('x-dbest-member-token')||'').trim();
  if(!token)return json({error:'member_session_required'},401);
  const sb=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:s}=await sb.from('member_sessions_live').select('member_id,expires_at').eq('token_hash',await sha(token)).gt('expires_at',new Date().toISOString()).maybeSingle();
  if(!s)return json({error:'member_session_invalid'},401);
  const {data:orders,error}=await sb.from('marketplace_orders_live').select('*').eq('customer_member_id',s.member_id).order('created_at',{ascending:false}).limit(100);
  if(error)throw error;
  const vendorIds=[...new Set((orders||[]).map((o:any)=>o.vendor_id).filter(Boolean))];
  const jobIds=[...new Set((orders||[]).map((o:any)=>o.vaahak_job_id).filter(Boolean))];
  let vendors:any[]=[],jobs:any[]=[];
  if(vendorIds.length){const {data}=await sb.from('marketplace_vendors_live').select('id,name,type,city,address,mobile').in('id',vendorIds);vendors=data||[]}
  if(jobIds.length){const {data}=await sb.from('vaahak_jobs_live').select('id,status,assigned_partner_id,payment_status,payment_method,accepted_at,started_at,completed_at').in('id',jobIds);jobs=data||[]}
  const partnerIds=[...new Set(jobs.map((j:any)=>j.assigned_partner_id).filter(Boolean))];
  let partners:any[]=[];if(partnerIds.length){const {data}=await sb.from('vaahak_partners_live').select('id,name,mobile,vehicle,vehicle_no,rating,profile_photo_url').in('id',partnerIds);partners=data||[]}
  const vm=Object.fromEntries(vendors.map((v:any)=>[v.id,v])),jm=Object.fromEntries(jobs.map((j:any)=>[j.id,j])),pm=Object.fromEntries(partners.map((p:any)=>[p.id,p]));
  const rows=(orders||[]).map((o:any)=>{const j=o.vaahak_job_id?jm[o.vaahak_job_id]||null:null;const partner=j?.assigned_partner_id?pm[j.assigned_partner_id]||null:null;const completedAt=o.completed_at||(j?.status==='Completed'?j.completed_at:null);const picked=o.picked_up_at||((j?.status==='Trip Started'||j?.status==='Completed')?j.started_at:null);const assigned=o.vaahak_assigned_at||j?.accepted_at||null;const paymentReceived=o.payment_received_at||(['Received','Prepaid','Legacy Completed'].includes(String(j?.payment_status||''))?completedAt:null);let status=String(o.status||'Order Placed');if(completedAt)status='Delivered / Completed';else if(paymentReceived)status='Payment Received / Delivery Pending';else if(picked)status='Out for Delivery';else if(assigned)status='Vaahak Assigned';return {...o,customer_token_hash:undefined,status,vendor:vm[o.vendor_id]||null,job:j,vaahak:partner,derived:{assigned_at:assigned,picked_up_at:picked,payment_received_at:paymentReceived,completed_at:completedAt}}});
  const completed=rows.filter((o:any)=>!!o.derived?.completed_at||/Delivered|Completed/i.test(String(o.status||''))),cancelled=rows.filter((o:any)=>!!o.cancelled_at||/Reject|Cancel/i.test(String(o.status||''))),active=rows.filter((o:any)=>!completed.includes(o)&&!cancelled.includes(o));
  return json({ok:true,memberId:s.member_id,orders:rows,summary:{all:rows.length,active:active.length,completed:completed.length,cancelled:cancelled.length}});
 }catch(e){console.error(e);return json({error:'unexpected_error'},500)}
});