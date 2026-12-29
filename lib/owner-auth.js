// Same-origin Owner authentication gateway. The key is the public Supabase publishable key.
const SUPABASE_URL="https://ydedmotbacnllkijzmvp.supabase.co";
const PUBLISHABLE_KEY="sb_publishable_qWqQExdtL5ddWcK_yLCcNA__-ZUBtox";
const paths={send:'send-owner-otp',verify:'verify-owner-otp',validate:'owner-live-network',network:'owner-live-network'};
function reply(res,status,data){res.setHeader('Cache-Control','no-store, max-age=0');res.setHeader('Content-Type','application/json');return res.status(status).json(data)}
module.exports=async function ownerAuth(req,res){
 res.setHeader('Cache-Control','no-store, max-age=0');
 if(req.method==='GET'&&req.query?.check==='1'){
  try{
   const r=await fetch(SUPABASE_URL+'/functions/v1/verify-owner-otp',{method:'POST',headers:{apikey:PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({code:''}),signal:AbortSignal.timeout(10000)});
   const d=await r.json().catch(()=>({}));
   return reply(res,r.status===400&&d.error==='invalid_input'?200:503,{ok:r.status===400&&d.error==='invalid_input'});
  }catch(_){return reply(res,503,{ok:false})}
 }
 if(req.method!=='POST'){res.setHeader('Allow','POST');return reply(res,405,{error:'method_not_allowed'})}
 const origin=req.headers.origin,host=req.headers.host;
 try{
  if(req.headers['sec-fetch-site']==='cross-site'||(origin&&new URL(origin).host!==host))return reply(res,403,{error:'origin_rejected'});
 }catch(_){return reply(res,403,{error:'origin_rejected'})}
 if(Number(req.headers['content-length']||0)>8192)return reply(res,413,{error:'request_too_large'});
 let body=req.body;try{if(typeof body==='string')body=JSON.parse(body)}catch(_){return reply(res,400,{error:'invalid_input'})}
 if(!body||typeof body!=='object'||Array.isArray(body))return reply(res,400,{error:'invalid_input'});
 const action=String(body.action||'');if(!Object.hasOwn(paths,action))return reply(res,400,{error:'invalid_action'});
 const email=String(body.email||'').trim().toLowerCase(),code=String(body.code||'').trim();
 if((action==='send'||action==='verify')&&(email.length>254||!/^\S+@\S+\.\S+$/.test(email)))return reply(res,400,{error:'invalid_email'});
 if(action==='verify'&&!/^\d{6}$/.test(code))return reply(res,400,{error:'invalid_input'});
 const token=String(req.headers['x-dbest-owner-token']||'').trim();
 if((action==='validate'||action==='network')&&(!token||token.length>500))return reply(res,401,{error:'owner_session_required'});
 const headers={apikey:PUBLISHABLE_KEY,'Content-Type':'application/json'};
 if(action==='validate'||action==='network')headers['x-dbest-owner-token']=token;
 const payload=action==='send'?{email}:action==='verify'?{email,code}:action==='validate'?{validateOnly:true}:{};
 try{
  const r=await fetch(SUPABASE_URL+'/functions/v1/'+paths[action],{method:'POST',headers,body:JSON.stringify(payload),signal:AbortSignal.timeout(18000)});
  const d=await r.json().catch(()=>({}));
  if(!r.ok){const error=typeof d.error==='string'?d.error:'upstream_request_failed';return reply(res,r.status,{error})}
  if(action==='send')return reply(res,200,{ok:d.ok===true});
  if(action==='verify')return reply(res,200,{ok:d.ok===true,ownerToken:d.ownerToken,expiresIn:d.expiresIn});
  if(action==='validate')return reply(res,200,{ok:d.ok===true});
  return reply(res,200,d);
 }catch(_){return reply(res,503,{error:'upstream_unavailable'})}
};
