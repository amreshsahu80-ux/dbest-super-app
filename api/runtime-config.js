const HOSTS=['https://overpass.kumi.systems/api/interpreter','https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter'];
const SAATHI_SUPABASE_URL='https://ydedmotbacnllkijzmvp.supabase.co';
const SAATHI_PUBLISHABLE_KEY=process.env.DBEST_SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_PUBLISHABLE_KEY||'sb_publishable_qWqQExdtL5ddWcK_yLCcNA__-ZUBtox';
const SAATHI_TOKEN_HEADERS=['x-dbest-member-token','x-vendor-token','x-vaahak-token','x-dbest-partner-token','x-dbest-owner-token'];
async function saathiSessionHandler(req,res){
 res.setHeader('Cache-Control','no-store, max-age=0');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','no-referrer');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'method_not_allowed'});}
 if(!String(req.headers?.['content-type']||'').toLowerCase().startsWith('application/json'))return res.status(415).json({error:'json_required'});
 try{
  const length=Number(req.headers?.['content-length']||0);
  if(!Number.isFinite(length)||length>1024)return res.status(413).json({error:'request_too_large'});
  const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
  if(!body||Array.isArray(body)||body.action!=='context'||Object.keys(body).some(k=>k!=='action'))return res.status(400).json({error:'invalid_request'});
  const provided=SAATHI_TOKEN_HEADERS.map(name=>[name,String(req.headers?.[name]||'').trim()]).filter(([,token])=>token.length>0);
  if(provided.length!==1||provided[0][1].length>500)return res.status(401).json({error:'one_authenticated_session_required'});
  const key=SAATHI_PUBLISHABLE_KEY;
  const upstream=await fetch(SAATHI_SUPABASE_URL+'/functions/v1/ai-saathi-auth-context',{
   method:'POST',
   headers:{'Content-Type':'application/json',apikey:key,Authorization:'Bearer '+key,[provided[0][0]]:provided[0][1]},
   body:JSON.stringify({action:'context'}),
   signal:AbortSignal.timeout(8000),
   cache:'no-store'
  });
  const data=await upstream.json().catch(()=>({}));
  if(!upstream.ok||data.ok!==true||!['customer','partner','owner'].includes(data.role)||!Array.isArray(data.capabilities)){
   const status=[401,403].includes(upstream.status)?upstream.status:503;
   return res.status(status).json({error:typeof data.error==='string'?data.error:'session_invalid'});
  }
  return res.status(200).json({ok:true,role:data.role,partnerKind:data.partnerKind||null,capabilities:data.capabilities,sessionExpiresAt:data.sessionExpiresAt||null});
 }catch(_){return res.status(503).json({error:'auth_context_unavailable'});}
}
async function nearbyHandler(req,res){
 res.setHeader('Cache-Control','public, s-maxage=120, stale-while-revalidate=300');
 const lat=Number(req.query.lat),lng=Number(req.query.lng);
 if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return res.status(400).json({error:'Invalid pickup coordinates'});
 const q='[out:json][timeout:9];(nwr(around:15000,'+lat+','+lng+')[name][amenity~"hospital|bus_station|marketplace|college|university|place_of_worship"];nwr(around:15000,'+lat+','+lng+')[name][railway=station];nwr(around:15000,'+lat+','+lng+')[name][tourism~"attraction|hotel|museum"];);out center 50;';
 const googleKey=String(process.env.GOOGLE_MAPS_SERVER_KEY||process.env.GOOGLE_MAPS_API_KEY||process.env.GOOGLE_MAPS_BROWSER_KEY||'').trim();
 const googleLookup=async()=>{
  if(!googleKey)throw Error('Google Places key missing');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6500);
  try{
   const url='https://maps.googleapis.com/maps/api/place/nearbysearch/json?location='+encodeURIComponent(lat+','+lng)+'&radius=12000&type=point_of_interest&key='+encodeURIComponent(googleKey);
   const response=await fetch(url,{signal:controller.signal});
   if(!response.ok)throw Error('Google HTTP '+response.status);
   const data=await response.json();
   if(data.status!=='OK')throw Error('Google Places '+String(data.status)+' '+String(data.error_message||''));
   const seen=new Set();
   const places=(data.results||[]).map(x=>({name:String(x.name||'').trim(),lat:Number(x.geometry?.location?.lat),lng:Number(x.geometry?.location?.lng)})).filter(x=>{const key=x.name.toLowerCase();if(!key||seen.has(key)||!Number.isFinite(x.lat)||!Number.isFinite(x.lng))return false;seen.add(key);return true}).slice(0,12);
   if(!places.length)throw Error('Google Places empty');
   return places;
  }finally{clearTimeout(timer)}
 };
 const queryHost=async host=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7200);
  try{
   const response=await fetch(host,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({data:q}),signal:controller.signal});
   if(!response.ok)throw Error('HTTP '+response.status);
   const data=await response.json();const seen=new Set();
   const places=(data.elements||[]).map(x=>({name:String(x.tags?.name||'').trim(),lat:Number(x.lat??x.center?.lat),lng:Number(x.lon??x.center?.lon)})).filter(x=>{const key=x.name.toLowerCase();if(!key||seen.has(key)||!Number.isFinite(x.lat)||!Number.isFinite(x.lng))return false;seen.add(key);return true}).slice(0,12);
   if(!places.length)throw Error('Empty response');
   return places;
  }finally{clearTimeout(timer)}
 };
 try{
  const places=await Promise.any([googleLookup(),...HOSTS.map(queryHost)]);
  return res.status(200).json({places,source:'openstreetmap'});
 }catch(e){
  console.error('DBest nearby: all providers failed',JSON.stringify((e.errors||[]).map(x=>String(x.message||x))));
  return res.status(503).json({places:[],error:'Nearby location providers unavailable'});
 }
}

module.exports = async function handler(req, res) {
  if (req.query && req.query.mode === 'saathi-session') return saathiSessionHandler(req,res);
  if (req.query && req.query.mode === 'nearby') return nearbyHandler(req,res);
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  const googleMapsApiKey = String(
    process.env.GOOGLE_MAPS_BROWSER_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();

  const payload = {
    googleMapsApiKey
  };

  res.status(200).send(
    'window.DBEST_RUNTIME_SECRETS = Object.freeze(' + JSON.stringify(payload) + ');'
  );
};
