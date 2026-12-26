import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "npm:@supabase/supabase-js@2.112.4";
const headers={"Content-Type":"application/json","Cache-Control":"private, no-store","Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"apikey,authorization,content-type,x-dbest-member-token","Access-Control-Allow-Methods":"POST,OPTIONS"};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
const sha=async(v:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const fields='id,label,address_text,updated_at';
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return json({error:'method_not_allowed'},405);
 const token=String(req.headers.get('x-dbest-member-token')||'').trim();
 if(token.length<24||token.length>512)return json({error:'member_session_required'},401);
 const url=Deno.env.get('SUPABASE_URL')||'',key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
 if(!url||!key)return json({error:'service_unavailable'},503);
 try{
  const raw=await req.text();if(raw.length>2048)return json({error:'request_too_large'},413);
  let body:any;try{body=JSON.parse(raw)}catch{return json({error:'invalid_request'},400)}
  if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'invalid_request'},400);
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:session,error:authError}=await db.from('member_sessions_live').select('member_id').eq('token_hash',await sha(token)).gt('expires_at',new Date().toISOString()).maybeSingle();
  if(authError)return json({error:'service_unavailable'},503);
  if(!session?.member_id)return json({error:'member_session_invalid'},401);
  const member=String(session.member_id),table='dbest_member_delivery_addresses';
  if(body.action==='list'){
   const {data,error}=await db.from(table).select(fields).eq('member_id',member).order('updated_at',{ascending:false}).limit(20);
   if(error)throw error;return json({ok:true,addresses:data||[]});
  }
  if(body.action==='save'){
   const address=String(body.address||'').trim().replace(/\s+/g,' '),label=String(body.label||'Other').trim();
   if(address.length<12||address.length>220||address.split(/\s+/).length<3||!['Home','Work','Other'].includes(label))return json({error:'invalid_address'},400);
   const hash=await sha(address.normalize('NFKC').toLowerCase());
   const {data,error}=await db.from(table).upsert({member_id:member,address_hash:hash,label,address_text:address,updated_at:new Date().toISOString()},{onConflict:'member_id,address_hash'}).select(fields).single();
   if(error)throw error;return json({ok:true,address:data});
  }
  if(body.action==='delete'){
   const id=String(body.id||'');if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return json({error:'invalid_id'},400);
   const {error}=await db.from(table).delete().eq('member_id',member).eq('id',id);if(error)throw error;return json({ok:true});
  }
  return json({error:'invalid_action'},400);
 }catch{return json({error:'service_unavailable'},503)}
});