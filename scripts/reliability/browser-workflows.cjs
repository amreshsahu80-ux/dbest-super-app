// Read-only browser navigation. Five workers execute 50 journeys without submitting transactions.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const BASE=(process.env.DBEST_SMOKE_BASE_URL||'https://dbest4u.com').replace(/\/$/,'');
const ORIGIN=new URL(BASE).hostname;
const scenarios=[['car',''],['store','DBEST Marketplace'],['insurance','Insurance'],['flights','Flights'],['mf','Mutual'],['join','Join N Earn'],['govt',''],['loans',''],['rail',''],['repair','']];
(async()=>{
 const b=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.DBEST_BROWSER_PROXY?{proxy:{server:process.env.DBEST_BROWSER_PROXY}}:{})});
 let results=[];
 try{
 const ctx=await b.newContext({viewport:{width:390,height:844},locale:'en-IN',timezoneId:'Asia/Kolkata',serviceWorkers:'block'});
 await ctx.route('**/*',r=>{const q=r.request(),u=new URL(q.url());if(q.method()!=='GET'||u.hostname!==ORIGIN||['image','media','font'].includes(q.resourceType()))return r.abort();return r.continue()});
 const pages=await Promise.all(Array.from({length:5},()=>ctx.newPage()));
 await Promise.all(pages.map(async(p,worker)=>{
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const response=await p.goto(BASE+'/',{waitUntil:'domcontentloaded',timeout:60000});
  await p.waitForFunction(()=>window.DBEST_HOME_CONFIG_READY&&window.DBEST_ACTIVE_CAB_VERSION==='SELECTED_REALMAP_V16_FINAL'&&typeof openService==='function',null,{timeout:60000});
  for(let i=worker;i<50;i+=5){
   const [id,expected]=scenarios[i%scenarios.length];
   try{
    await p.evaluate(id=>{backHome();openService(id)},id);
    if(id==='join'){
      await p.waitForURL('**/membership-choose.html*',{timeout:15000});
      assert.match(await p.locator('body').innerText(),/Membership comparison/i);
      results.push({user:i+1,id,pass:true,title:'Membership comparison',errors:errors.splice(0)});
      await p.goto(BASE+'/',{waitUntil:'domcontentloaded',timeout:60000});
      await p.waitForFunction(()=>window.DBEST_HOME_CONFIG_READY&&window.DBEST_ACTIVE_CAB_VERSION==='SELECTED_REALMAP_V16_FINAL'&&typeof openService==='function',null,{timeout:60000});
      continue;
    }
    await p.locator(id==='car'?'.cab6Page':'.sectionOverlay').first().waitFor({state:'visible',timeout:10000});
    const title=id==='car'?'Cab booking':await p.locator('.sectionOverlay .sectionTitle').first().innerText();
    assert.ok(title,'missing section title');
    if(expected)assert.ok(title.toLowerCase().includes(expected.toLowerCase()),'unexpected title '+title);
    results.push({user:i+1,id,pass:true,title,errors:errors.splice(0)});
   }catch(e){results.push({user:i+1,id,pass:false,error:e.message.slice(0,180),errors:errors.splice(0)})}
  }
 }));
 await ctx.close();
 }finally{await b.close()}
 console.log(JSON.stringify({journeys:results.length,workers:5,passed:results.filter(r=>r.pass).length,results:results.sort((a,b)=>a.user-b.user)},null,2));
 if(results.length!==50||results.some(r=>!r.pass||r.errors.length))process.exitCode=1;
})().catch(e=>{console.error(e.message);process.exitCode=1});
