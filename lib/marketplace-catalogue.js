// Read-only public catalogue and nearby-offer relay for WebView and browser clients.
const BASE='https://ydedmotbacnllkijzmvp.supabase.co/functions/v1/';
const PUBLIC_KEY=process.env.DBEST_SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_PUBLISHABLE_KEY||'sb_publishable_qWqQExdtL5ddWcK_yLCcNA__-ZUBtox';
const CATEGORIES=new Set(['Grocery & FMCG','Restaurant','Medicines (OTC)','Electronics']);
function buildCatalogueUrl(input){
 const kind=String(input?.kind||''),category=String(input?.category||'');
 if(!CATEGORIES.has(category))return null;
 const params=new URLSearchParams({category});
 if(kind==='master'){
  const page=Number(input.page??0);
  if(!Number.isInteger(page)||page<0||page>100)return null;
  params.set('page',String(page));
  const q=String(input.q||'').trim().slice(0,100);if(q)params.set('q',q);
  return BASE+'dbest-public-master-catalogue?'+params;
 }
 if(kind==='offers'){
  if(input.lat==null||input.lng==null||input.lat===''||input.lng==='')return null;
  const lat=Number(input.lat),lng=Number(input.lng);
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return null;
  params.set('lat',String(lat));params.set('lng',String(lng));
  return BASE+'dbest-nearby-vendor-catalogue-preview?'+params;
 }
 return null;
}
async function handler(req,res){
 res.setHeader('Cache-Control','no-store, max-age=0');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'})}
 let input=req.method==='GET'?req.query:req.body;try{if(typeof input==='string')input=JSON.parse(input)}catch(_){input=null}
 if(req.method==='GET'&&input?.kind!=='master')return res.status(400).json({error:'invalid_catalogue_request'});
 const url=buildCatalogueUrl(input);
 if(!url)return res.status(400).json({error:'invalid_catalogue_request'});
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7000);
 try{
  const upstream=await fetch(url,{headers:{apikey:PUBLIC_KEY},signal:controller.signal,cache:'no-store'});
  if(!upstream.ok)throw Error('upstream_unavailable');
  const data=await upstream.json();
  if(data?.ok!==true||!Array.isArray(data.items))throw Error('invalid_upstream');
  return res.status(200).json(data);
 }catch(_){res.setHeader('Retry-After','3');return res.status(503).json({error:'catalogue_temporarily_unavailable'})}
 finally{clearTimeout(timer)}
}
module.exports=handler;
module.exports.buildCatalogueUrl=buildCatalogueUrl;
