import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.112.4";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-dbest-member-token","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const enc=new TextEncoder();
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
async function sha(value:string){const d=await crypto.subtle.digest("SHA-256",enc.encode(value));return Array.from(new Uint8Array(d)).map(x=>x.toString(16).padStart(2,"0")).join("")}
const categories=new Set(["electronics","medicine","grocery","restaurant"]);
function normalizeItems(input:unknown){
 if(!Array.isArray(input)||input.length>10)throw new Error("invalid_cart");
 const seen=new Set<string>();
 return input.map((row:any)=>{
  const p=row?.product,quantity=Number(row?.quantity);
  if(!p||typeof p.id!=="string"||p.id.length>120||typeof p.vendor_id!=="string"||p.vendor_id.length>120||typeof p.name!=="string"||p.name.trim().length<1||p.name.length>180||!categories.has(String(p.market_type||""))||!Number.isSafeInteger(quantity)||quantity<1||quantity>100)throw new Error("invalid_item");
  const key=JSON.stringify([p.vendor_id,p.id]);if(seen.has(key))throw new Error("duplicate_item");seen.add(key);
  return {product:{id:p.id,vendor_id:p.vendor_id,name:p.name.trim(),market_type:p.market_type,vendor_name:typeof p.vendor_name==="string"?p.vendor_name.slice(0,120):"",image_url:typeof p.image_url==="string"&&/^https:\/\//.test(p.image_url)?p.image_url.slice(0,1000):"",stock:Number.isSafeInteger(p.stock)?Math.max(0,Math.min(p.stock,100000)):0},quantity};
 });
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 try{
  const url=Deno.env.get("SUPABASE_URL")||"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
  if(!url||!service)return json({error:"service_unavailable"},503);
  const sb=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}}),token=String(req.headers.get("x-dbest-member-token")||"").trim();
  if(token.length<16||token.length>700)return json({error:"member_session_required"},401);
  const {data:session,error:sessionError}=await sb.from("member_sessions_live").select("member_id").eq("token_hash",await sha(token)).gt("expires_at",new Date().toISOString()).maybeSingle();
  if(sessionError||!session?.member_id)return json({error:"member_session_invalid"},401);
  const body=await req.json().catch(()=>null);if(!body||Array.isArray(body)||Object.keys(body).some(k=>!(["action","items"].includes(k))))return json({error:"invalid_request"},400);
  const action=String(body.action||"");
  if(action==="get"){
   const {data,error}=await sb.from("ai_saathi_member_carts").select("items,updated_at").eq("member_id",String(session.member_id)).maybeSingle();
   if(error)return json({error:"cart_unavailable"},503);return json({ok:true,items:data?.items||[],updatedAt:data?.updated_at||null});
  }
  if(action==="replace"){
   const items=normalizeItems(body.items);
   const {error}=await sb.from("ai_saathi_member_carts").upsert({member_id:String(session.member_id),items,updated_at:new Date().toISOString()},{onConflict:"member_id"});
   if(error)return json({error:"cart_save_failed"},503);return json({ok:true,items,orderable:false,paymentEnabled:false});
  }
  if(action==="clear"){
   const {error}=await sb.from("ai_saathi_member_carts").delete().eq("member_id",String(session.member_id));
   if(error)return json({error:"cart_clear_failed"},503);return json({ok:true,items:[],orderable:false,paymentEnabled:false});
  }
  return json({error:"unknown_action"},400);
 }catch(e){return json({error:e instanceof Error&&["invalid_cart","invalid_item","duplicate_item"].includes(e.message)?e.message:"cart_unavailable"},400)}
});
