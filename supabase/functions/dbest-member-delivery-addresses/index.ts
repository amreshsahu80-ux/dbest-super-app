import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "npm:@supabase/supabase-js@2.112.4";
const headers={"Content-Type":"application/json","Cache-Control":"private, no-store","Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"apikey,authorization,content-type,x-dbest-member-token","Access-Control-Allow-Methods":"POST,OPTIONS"};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
const sha=async(v:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)))).map(x=>x.toString(16).padStart(2,'0')).join('');

const enc=new TextEncoder();
function b64url(bytes:Uint8Array){let s='';for(const b of bytes)s+=String.fromCharCode(b);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function unb64url(s:string){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))}
function keyFor(secret:string){return crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])}
function validPoint(lat:any,lng:any,precision:any){return typeof lat==='number'&&typeof lng==='number'&&Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=85&&Math.abs(lng)<=180&&!(lat===0&&lng===0)&&['pin','geocoded','address','area'].includes(precision)}
async function verifyProof(secret:string,proof:string,member:string,address:string){
 try{const [p,s,...extra]=proof.split('.');if(!p||!s||extra.length)return null;
 if(!await crypto.subtle.verify('HMAC',await keyFor(secret),unb64url(s),enc.encode('dbest-delivery-v1|'+p)))return null;
 const d=JSON.parse(new TextDecoder().decode(unb64url(p)));
 if(d.member!==member||!Number.isFinite(d.exp)||d.exp<=Date.now()||d.hash!==await sha(address)||!validPoint(d.lat,d.lng,d.precision))return null;
 return d;
 }catch{return null}
}
async function freshProof(secret:string,member:string,address:string,lat:number,lng:number,precision:string){
 const exp=Date.now()+3600000,p=b64url(enc.encode(JSON.stringify({member,hash:await sha(address),lat,lng,precision,exp})));
 const sig=await crypto.subtle.sign('HMAC',await keyFor(secret),enc.encode('dbest-delivery-v1|'+p));
 return {proof:p+'.'+b64url(new Uint8Array(sig)),lat,lng,precision,expiresAt:exp,label:precision==='pin'?'Confirmed delivery pin':precision==='area'?'Saved locality estimate':address};
}

const fields='id,label,address_text,updated_at';
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return json({error:'method_not_allowed'},405);
 const token=String(req.headers.get('x-dbest-member-token')||'').trim();
 if(token.length<24||token.length>512)return json({error:'member_session_required'},401);
 const url=Deno.env.get('SUPABASE_URL')||'',key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
 if(!url||!key)return json({error:'service_unavailable'},503);
 try{
  const raw=await req.text();if(raw.length>4096)return json({error:'request_too_large'},413);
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
   if(address.length<4||address.length>220||!/[\p{L}\p{N}]/u.test(address)||!['Home','Work','Other'].includes(label))return json({error:'invalid_address'},400);
   const hash=await sha(address.normalize('NFKC').toLowerCase());
   const verified=await verifyProof(key,String(body.proof||''),member,String(body.address||'').trim());
   const location=verified?{delivery_lat:verified.lat,delivery_lng:verified.lng,delivery_precision:verified.precision,location_verified_at:new Date().toISOString()}:{};
   const {data,error}=await db.from(table).upsert({member_id:member,address_hash:hash,label,address_text:address,updated_at:new Date().toISOString(),...location},{onConflict:'member_id,address_hash'}).select(fields).single();
   if(error)throw error;return json({ok:true,address:data});
  }
  if(body.action==='resolve'||body.action==='remember_location'){
   const id=String(body.id||'');if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return json({error:'invalid_id'},400);
   const {data:row,error}=await db.from(table).select('id,address_text,delivery_lat,delivery_lng,delivery_precision').eq('member_id',member).eq('id',id).maybeSingle();
   if(error)throw error;if(!row)return json({error:'address_not_found'},404);
   if(body.action==='resolve'){
    const location=validPoint(row.delivery_lat,row.delivery_lng,row.delivery_precision)?await freshProof(key,member,row.address_text,row.delivery_lat,row.delivery_lng,row.delivery_precision):null;
    return json({ok:true,address:row.address_text,location});
   }
   const d=await verifyProof(key,String(body.proof||''),member,row.address_text);
   if(!d)return json({error:'invalid_location_proof'},400);
   const update=await db.from(table).update({delivery_lat:d.lat,delivery_lng:d.lng,delivery_precision:d.precision,location_verified_at:new Date().toISOString()}).eq('member_id',member).eq('id',id).eq('address_text',row.address_text);
   if(update.error)throw update.error;return json({ok:true});
  }
  if(body.action==='delete'){
   const id=String(body.id||'');if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return json({error:'invalid_id'},400);
   const {error}=await db.from(table).delete().eq('member_id',member).eq('id',id);if(error)throw error;return json({ok:true});
  }
  return json({error:'invalid_action'},400);
 }catch{return json({error:'service_unavailable'},503)}
});