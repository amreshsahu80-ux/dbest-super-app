// Read-only browser checks. Emulation covers layouts and network conditions, not physical devices or regions.
const {chromium,devices}=require('playwright');
async function main(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    for(const profile of [
      {name:'desktop',options:{viewport:{width:1440,height:900},locale:'en-IN',timezoneId:'Asia/Kolkata'}},
      {name:'mobile',options:{...devices['Pixel 7'],locale:'en-IN',timezoneId:'Asia/Kolkata'},slow:true},
      {name:'alternate-locale',options:{viewport:{width:390,height:844},locale:'en-GB',timezoneId:'Europe/London'}}
    ]){
      const context=await browser.newContext(profile.options);
      try{
        const page=await context.newPage();
        if(profile.slow){
          const cdp=await context.newCDPSession(page);
          await cdp.send('Network.enable');
          await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:75000});
        }
        const errors=[];
        page.on('pageerror',()=>errors.push('uncaught page error'));
        const response=await page.goto('https://dbest4u.com/',{waitUntil:'domcontentloaded',timeout:30000});
        if(!response?.ok())throw Error('Home HTTP '+response?.status());
        await page.getByRole('heading',{name:'All Services',exact:true}).waitFor({state:'visible',timeout:30000});
        if(errors.length)throw Error(errors.length+' uncaught page errors');
        console.log(profile.name+' home rendered');
      }finally{await context.close();}
    }
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
