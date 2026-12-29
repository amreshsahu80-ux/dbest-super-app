import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-dbest-owner-token","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const json=(b:any,s=200)=>new Response(JSON.stringify(b),{status:s,headers:cors});
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return json({error:'method_not_allowed'},405);
 try{
  const token=String(req.headers.get('x-dbest-owner-token')||'').trim(); if(!token)return json({error:'owner_session_required'},401);
  const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:ownerEmail,error:ve}=await sb.rpc('validate_owner_session',{p_token:token}); if(ve||!ownerEmail)return json({error:'owner_session_invalid'},401);
  const body=await req.json().catch(()=>({}));if(body.validateOnly===true)return json({ok:true});
  const {data:rows,error}=await sb.from('onboarding_records').select('*').eq('kind','member').is('deleted_at',null).order('created_at',{ascending:true}); if(error)throw error;
  const members=(rows||[]).map((r:any)=>{const p=r.payload||{};return {id:String(r.external_id||''),name:String(r.name||''),email:String(r.email||''),mobile:String(r.mobile||''),tier:String(r.category||'guest').toLowerCase(),status:String(r.status||''),paymentStatus:String(r.payment_status||''),paidAmount:Number(r.payment_amount||0),paymentRef:String(r.payment_ref||''),ref:String(p.referral_code||''),upline:String(p.upline||''),city:String(p.city||''),kyc:String(p.kyc_status||''),card:!!p.card_issued,emailVerified:!!r.email_verified,createdAt:String(r.created_at||'')};});
  const {data:trs,error:te}=await sb.from('transactions').select('*').order('transaction_date',{ascending:false}).limit(1000); if(te)throw te;
  const transactions=(trs||[]).map((t:any)=>({id:String(t.transaction_id||t.id||''),userId:String(t.actor_ref||''),user:String(t.actor_name||''),section:String(t.section||''),sub:String(t.subsection||''),amount:Number(t.amount||0),status:String(t.payment_status||''),partner:String(t.counterparty_name||''),created:String(t.transaction_date||t.created_at||''),createdISO:String(t.transaction_date||t.created_at||''),details:String(t.metadata?.details||''),source:String(t.metadata?.source||'DBest'),partnerUrl:String(t.metadata?.partnerUrl||''),meta:t.metadata||{},payoutAmount:Number(t.payout_amount||0)}));
  return json({ok:true,members,transactions});
 }catch(e){console.error(e);return json({error:'unexpected_error'},500)}
});