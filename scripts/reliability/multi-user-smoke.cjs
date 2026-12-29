// Read-only public endpoint smoke. No accounts, orders, payments or dispatches are created.
const {performance}=require('node:perf_hooks');
const base=process.env.DBEST_SMOKE_BASE_URL||'https://dbest4u.com';
const journeys=[
 ['home','/','html'],['partner','/partner','html'],['vendor','/Vendor','html'],
 ['vaahak','/vaahak','html'],['service-onboarding','/ServicePartner','html'],
 ['service-dashboard','/ServicePartnerDashboard','html'],['owner','/owner','html'],
 ['super-admin','/SuperAdmin','html'],['home-config','/api/runtime-config?mode=home-config','config'],
 ['payment-config','/api/payu/config','json']
];
async function run([name,path,kind],user){
 const start=performance.now();
 try{
  const response=await fetch(new URL(path,base),{signal:AbortSignal.timeout(30000),cache:'no-store'});
  if(!response.ok)throw Error('HTTP '+response.status);
  if(kind==='html'){if(!/<html[\s>]/i.test(await response.text()))throw Error('Expected HTML')}
  else {const body=await response.json();if(kind==='config'&&(!body.ok||!body.master?.modules?.length||!body.config?.serviceControl?.__visibilityV2?.sections))throw Error('Invalid home configuration')}
  return {user,name,ok:true,ms:Math.round(performance.now()-start)};
 }catch(e){return {user,name,ok:false,error:e.message,ms:Math.round(performance.now()-start)}}
}
(async()=>{
 const results=await Promise.all(Array.from({length:50},(_,i)=>run(journeys[i%journeys.length],i+1)));
 const times=results.map(r=>r.ms).sort((a,b)=>a-b);
 console.log(JSON.stringify({users:50,concurrency:50,passed:results.filter(r=>r.ok).length,p95Ms:times[47],results},null,2));
 if(results.some(r=>!r.ok))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
