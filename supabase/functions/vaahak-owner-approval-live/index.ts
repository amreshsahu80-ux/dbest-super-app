import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.112.4";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-dbest-owner-token","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json"};
const json=(b:any,s=200)=>new Response(JSON.stringify(b),{status:s,headers:cors});
const txt=(v:any,n=300)=>String(v??'').trim().slice(0,n);
const labels:any={id_proof:'Identity Proof',driving_licence:'Driving Licence',rc:'Vehicle RC',insurance:'Vehicle Insurance',puc:'PUC / Pollution Certificate',fitness_permit:'Fitness / Permit'};
function required(vehicle:string){const r=['id_proof','driving_licence','rc','insurance','puc'];if(/auto|car|suv|van|commercial|taxi/i.test(vehicle||''))r.push('fitness_permit');return r}
function mapDbError(e:any){const m=String(e?.message||e||'');if(m.includes('vaahak_kyc_incomplete'))return 'kyc_incomplete';if(m.includes('vaahak_partner_signature_required'))return 'partner_signature_required';if(m.includes('vaahak_owner_signature_required'))return 'owner_signature_required';return 'approval_update_failed'}

Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return json({error:'method_not_allowed'},405);
 try{
  const url=Deno.env.get('SUPABASE_URL')||'',service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
  if(!url||!service)return json({error:'service_unavailable'},503);
  if(!txt(req.headers.get('apikey'),500))return json({error:'invalid_project_client'},401);
  const sb=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const ownerToken=txt(req.headers.get('x-dbest-owner-token'),500);if(!ownerToken)return json({error:'owner_session_invalid'},401);
  const {data:owner,error:oe}=await sb.rpc('validate_owner_session',{p_token:ownerToken});if(oe||!owner)return json({error:'owner_session_invalid'},401);
  const b=await req.json().catch(()=>({})),action=txt(b.action,60);

  async function statusFor(p:any){
    const [{data:docs,error:de},{data:sigs,error:se}]=await Promise.all([
      sb.from('partner_kyc_documents').select('doc_type').eq('partner_kind','vaahak').eq('partner_id',p.id),
      sb.from('partner_owner_agreement_signatures').select('signed_at').eq('partner_kind','vaahak').eq('partner_id',p.id).not('signed_at','is',null).limit(1)
    ]);if(de)throw de;if(se)throw se;
    const have=new Set((docs||[]).map((d:any)=>String(d.doc_type))),reqd=required(String(p.vehicle||'')),missing=reqd.filter(x=>!have.has(x));
    const kycComplete=missing.length===0,partnerSigned=!!p.agreement_partner_signed_at,ownerSigned=!!(sigs||[]).length,approved=String(p.owner_approval||'')==='Approved';
    let nextStep='approved';if(!kycComplete)nextStep='kyc_required';else if(!partnerSigned)nextStep='partner_signature_required';else if(!approved)nextStep='owner_approval_required';else if(!ownerSigned)nextStep='owner_signature_required';else nextStep='fully_signed';
    return {id:p.id,name:p.name||'',vehicle:p.vehicle||'',vehicleNo:p.vehicle_no||'',ownerApproval:p.owner_approval||'Pending',agreementStatus:p.agreement_status||'Pending',available:!!p.available,kycComplete,missing,missingLabels:missing.map(x=>labels[x]||x),partnerSigned,partnerSignedAt:p.agreement_partner_signed_at||null,ownerSigned,nextStep};
  }

  if(action==='owner_status'){
    const id=txt(b.partnerId,100).toUpperCase();let q=sb.from('vaahak_partners_live').select('id,name,vehicle,vehicle_no,owner_approval,agreement_status,agreement_partner_signed_at,available,created_at,updated_at');if(id)q=q.eq('id',id);const {data:partners,error}=await q.order('created_at',{ascending:false});if(error)throw error;
    const out=[];for(const p of partners||[])out.push(await statusFor(p));return json({ok:true,partners:out});
  }

  if(action==='approve'){
    const id=txt(b.partnerId,100).toUpperCase(),approve=!!b.approve;if(!id)return json({error:'partner_id_required'},400);
    const {data:p,error:pe}=await sb.from('vaahak_partners_live').select('id,name,vehicle,vehicle_no,owner_approval,agreement_status,agreement_partner_signed_at,available,operational_hold').eq('id',id).maybeSingle();if(pe)throw pe;if(!p)return json({error:'vaahak_not_found'},404);
    const st=await statusFor(p);
    if(approve&&!st.kycComplete)return json({error:'kyc_incomplete',missing:st.missing,missingLabels:st.missingLabels,status:st},409);
    if(approve&&!st.partnerSigned)return json({error:'partner_signature_required',status:st},409);
    const now=new Date().toISOString();
    const patch:any={owner_approval:approve?'Approved':'Rejected',available:approve&&!p.operational_hold?(p.owner_approval==='Approved'?!!p.available:true):false,updated_at:now};
    patch.agreement_status=approve?(st.ownerSigned?'Fully Signed':'KYC Approved / Owner Signature Pending'):'Rejected / KYC';
    const {data,error}=await sb.from('vaahak_partners_live').update(patch).eq('id',id).select('id,name,vehicle,vehicle_no,owner_approval,agreement_status,agreement_partner_signed_at,available,created_at,updated_at').maybeSingle();
    if(error){const code=mapDbError(error);return json({error:code,detail:String(error.message||error),status:st},code==='approval_update_failed'?500:409)}
    if(!data)return json({error:'vaahak_not_found'},404);
    const after=await statusFor(data);return json({ok:true,partner:data,status:after,nextStep:after.nextStep});
  }
  return json({error:'unknown_action'},400);
 }catch(e){console.error(e);return json({error:'unexpected_error',detail:String((e as any)?.message||e)},500)}
});