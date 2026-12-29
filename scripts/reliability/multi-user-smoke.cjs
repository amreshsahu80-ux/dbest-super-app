// Isolated 50-user smoke test. Only loopback HTTP and simulated upstreams are used.
const http=require('node:http');
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const nativeFetch=globalThis.fetch;
process.env.GOOGLE_MAPS_SERVER_KEY='local-test-key';
let outage=false, upstreamCalls=0;
const reply=(data,status=200)=>({ok:status>=200&&status<300,status,json:async()=>data});
globalThis.fetch=async (url,options={})=>{
  const u=new URL(String(url));
  if(!['ydedmotbacnllkijzmvp.supabase.co','places.googleapis.com','overpass.kumi.systems','overpass-api.de'].includes(u.hostname))throw Error('Unexpected upstream');
  upstreamCalls++;
  await new Promise(resolve=>setTimeout(resolve,8));
  if(outage)return reply({error:'unavailable'},503);
  if(u.hostname==='places.googleapis.com')return reply({places:[{displayName:{text:'Test station'},location:{latitude:22.7,longitude:85.1}}]});
  if(u.hostname.startsWith('overpass'))return reply({elements:[{tags:{name:'Test market'},lat:22.7,lon:85.1}]});
  switch(u.pathname.split('/').pop()){
    case 'owner-control-live':return reply({ok:true,master:{modules:[{module_key:'cab',enabled:true}]},config:{serviceControl:{__visibilityV2:{sections:{}}}}});
    case 'dbest-public-master-catalogue':
    case 'dbest-nearby-vendor-catalogue-preview':
    case 'dbest-vendor-catalogue-offers':return reply({ok:true,items:[{sku:'TEST-SKU',price:42}]});
    case 'ai-saathi-auth-context':return reply({ok:true,role:'partner',partnerKind:'vaahak',capabilities:['jobs']});
    case 'owner-live-network':return reply({ok:true});
    default:throw Error('Unexpected upstream route');
  }
};
const handler=require('../../api/runtime-config.js');
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  req.query=Object.fromEntries(url.searchParams);
  let body='';for await(const chunk of req){body+=chunk;if(body.length>8192){res.writeHead(413);res.end();return;}}
  if(body)req.body=body;
  res.status=code=>{res.statusCode=code;return res};
  res.json=value=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value));return res};
  try{await handler(req,res)}catch{res.statusCode=500;res.end('{}')}
});
const token='a'.repeat(40);
const categories=['Grocery & FMCG','Restaurant','Medicines (OTC)','Electronics'];
const locations=[[22.7,85.1],[19.07,72.87],[28.61,77.21],[12.97,77.59],[51.5,-0.12]];
async function main(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  async function request(query,{method='GET',body,headers={}}={}){
    const r=await nativeFetch(base+'/api/runtime-config?'+new URLSearchParams(query),{
      method,headers:{...headers,...(body?{'content-type':'application/json'}:{})},
      ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)
    });
    const data=await r.json();assert.equal(r.status,200,query.mode+' returned '+r.status);return data;
  }
  const home=async()=>assert.equal((await request({mode:'home-config'})).ok,true);
  const nearby=async i=>{const [lat,lng]=locations[i%locations.length];let d=await request({mode:'nearby',lat:String(lat),lng:String(lng)});assert.ok(d.places.length);};
  const master=async i=>assert.ok((await request({mode:'marketplace-catalogue',kind:'master',category:categories[i%4],page:'0'})).items.length);
  const tasks=[
    ['home browsing',10,async i=>{await home();await master(i)}],
    ['marketplace offers',10,async i=>{const [lat,lng]=locations[i%locations.length];let d=await request({mode:'marketplace-catalogue'},{method:'POST',body:{kind:'offers',category:categories[i%4],lat,lng}});assert.ok(d.items.length);await master(i)}],
    ['cab destination search',10,async i=>{await home();await nearby(i)}],
    ['vendor catalogue',5,async i=>{let d=await request({mode:'vendor-catalogue',catalogueMode:'discover',category:categories[i%4],page:'0'},{headers:{authorization:'Bearer '+token}});assert.ok(d.items.length)}],
    ['Vaahak session',5,async()=>{let d=await request({mode:'saathi-session'},{method:'POST',headers:{'x-vaahak-token':token},body:{action:'context'}});assert.equal(d.role,'partner')}],
    ['service partner session',5,async()=>{let d=await request({mode:'saathi-session'},{method:'POST',headers:{'x-dbest-partner-token':token},body:{action:'context'}});assert.equal(d.role,'partner')}],
    ['owner validation',5,async()=>{let d=await request({mode:'owner-auth'},{method:'POST',headers:{'x-dbest-owner-token':token},body:{action:'validate'}});assert.equal(d.ok,true)}]
  ];
  const start=performance.now(), times=[], failures=[];
  await Promise.all(tasks.flatMap(([name,count,run])=>Array.from({length:count},(_,i)=>(async()=>{
    const t=performance.now();try{await run(i)}catch(e){failures.push({flow:name,error:e.message})}finally{times.push(performance.now()-t)}
  })())));
  times.sort((a,b)=>a-b);
  console.log(JSON.stringify({users:times.length,flows:tasks.map(([name,count])=>({name,count})),failures,elapsedMs:Math.round(performance.now()-start),p95Ms:Math.round(times[Math.ceil(times.length*.95)-1]),simulatedUpstreamCalls:upstreamCalls}));
  assert.equal(failures.length,0,'50-user smoke failures');
  outage=true;
  for(const query of [{mode:'home-config'},{mode:'marketplace-catalogue',kind:'master',category:'Restaurant'}]){
    const r=await nativeFetch(base+'/api/runtime-config?'+new URLSearchParams(query));assert.equal(r.status,503);assert.equal(r.headers.get('retry-after'),'3');
  }
  outage=false;await home();await master(0);
  for(const [query,status] of [[{mode:'nearby',lat:'91',lng:'0'},400],[{mode:'vendor-catalogue'},401],[{mode:'marketplace-catalogue',kind:'master',category:'invalid'},400]]){
    const r=await nativeFetch(base+'/api/runtime-config?'+new URLSearchParams(query));assert.equal(r.status,status);
  }
  console.log('Outage, recovery and invalid-request checks passed');
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));globalThis.fetch=nativeFetch});
