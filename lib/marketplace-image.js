// Same-origin delivery for public DBest catalogue images only.
const HOST='ydedmotbacnllkijzmvp.supabase.co';
const PREFIX='/storage/v1/object/public/dbest-catalogue-public/';
const MAX_BYTES=8*1024*1024;
function validSource(value){
 try{
  const u=new URL(String(value||''));
  if(u.protocol!=='https:'||u.hostname!==HOST||u.port||u.username||u.password||u.search||u.hash)return null;
  if(!u.pathname.startsWith(PREFIX)||!new RegExp('^[A-Za-z0-9_./-]+[.](jpe?g|png|webp|gif)$','i').test(u.pathname.slice(PREFIX.length))||u.pathname.includes('..'))return null;
  return u.href;
 }catch(_){return null}
}
module.exports=async function handler(req,res){
 res.setHeader('X-Content-Type-Options','nosniff');
 if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');return res.status(405).end()}
 const url=validSource(req.query?.src);if(!url)return res.status(400).end();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);
 try{
  const response=await fetch(url,{signal:controller.signal,redirect:'error'});
  const mime=String(response.headers.get('content-type')||'').split(';')[0].toLowerCase();
  if(!response.ok||!['image/jpeg','image/png','image/webp','image/gif'].includes(mime)||Number(response.headers.get('content-length')||0)>MAX_BYTES)throw Error('image_unavailable');
  const reader=response.body.getReader(),chunks=[];let size=0;
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();throw Error('image_too_large')}chunks.push(Buffer.from(value))}
  if(!size)throw Error('empty_image');
  res.setHeader('Content-Type',mime);res.setHeader('Cache-Control','public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400');
  res.setHeader('Content-Length',String(size));return res.status(200).end(req.method==='HEAD'?undefined:Buffer.concat(chunks));
 }catch(_){res.setHeader('Cache-Control','no-store');return res.status(503).end()}
 finally{clearTimeout(timer)}
};
module.exports.validSource=validSource;
