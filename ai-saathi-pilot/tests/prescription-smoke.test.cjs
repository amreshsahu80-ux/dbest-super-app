const {test}=require('node:test');
const assert=require('node:assert/strict');
const handler=require('../api/prescription-smoke.js');
test('prescription checkout is blocked until a backend-reviewed customer/vendor/product approval exists',async()=>{
 const old={...process.env},original=global.fetch;
 process.env.VERCEL_ENV='preview';process.env.DBEST_PUBLIC_CATALOGUE_KEY='public-test-key';
 process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL='https://qa.supabase.co/functions/v1/ai-saathi-auth-context';
 process.env.DBEST_QA_ROLE_FIXTURE_TOKENS=JSON.stringify({customer:'qa-customer-session-token-20261130'});
 let captured;
 global.fetch=async(url,options)=>{captured={url:String(url),body:JSON.parse(options.body)};return{ok:false,status:409,json:async()=>({error:'prescription_review_required'})}};
 try{const res={setHeader(){},status(n){this.statusCode=n;return this},json(x){this.body=x;return this}};await handler({method:'GET'},res);assert.equal(res.statusCode,200);assert.equal(res.body.missingApprovalDenied,true);assert.equal(res.body.orderCreated,false);assert.match(captured.url,/marketplace-master-order-live$/);assert.equal(captured.body.groups[0].items[0].prescriptionReviewId,undefined);}
 finally{global.fetch=original;for(const k of Object.keys(process.env))if(!(k in old))delete process.env[k];Object.assign(process.env,old)}
});
