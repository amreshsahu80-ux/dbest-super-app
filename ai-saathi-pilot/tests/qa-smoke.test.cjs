const {test}=require('node:test');
const assert=require('node:assert/strict');
const smoke=require('../api/qa-smoke.js');

async function call({method='GET',env={},fetchImpl}={}){
 const old={VERCEL_ENV:process.env.VERCEL_ENV,DBEST_PUBLIC_CATALOGUE_KEY:process.env.DBEST_PUBLIC_CATALOGUE_KEY,DBEST_CATALOGUE_FUNCTION_URL:process.env.DBEST_CATALOGUE_FUNCTION_URL,DBEST_DELIVERY_RULES_FUNCTION_URL:process.env.DBEST_DELIVERY_RULES_FUNCTION_URL},oldFetch=global.fetch;
 Object.assign(process.env,env);if(fetchImpl)global.fetch=fetchImpl;
 let code=200,data;const res={setHeader(){},status(n){code=n;return this},json(d){data=d;return this}};
 try{await smoke({method},res);return {status:code,data}}
 finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v}global.fetch=oldFetch}
}
const env={VERCEL_ENV:'preview',DBEST_PUBLIC_CATALOGUE_KEY:'public-test-key',DBEST_CATALOGUE_FUNCTION_URL:'https://qa.supabase.co/functions/v1/marketplace-local-catalog-live',DBEST_DELIVERY_RULES_FUNCTION_URL:'https://qa.supabase.co/functions/v1/marketplace-delivery-rules'};

test('QA smoke compares synthetic offers and obtains delivery rules from Supabase',async()=>{
 let n=0;const fetchImpl=async url=>{n++;if(String(url).includes('marketplace-local-catalog-live'))return{ok:true,json:async()=>({ok:true,products:[{id:'qa-saathi-1',vendor_id:'qa-saathi-v1',name:'QA item',price:140,stock:3,active:true},{id:'qa-saathi-2',vendor_id:'qa-saathi-v2',name:'QA item',price:120,stock:4,active:true}],vendors:[{id:'qa-saathi-v1',name:'Vendor 1'},{id:'qa-saathi-v2',name:'Vendor 2'}]})};return{ok:true,json:async()=>({ok:true,totalDeliveryFee:25,rows:[{fee:10},{fee:15}],rules:{version:'test'}})}};
 const r=await call({env,fetchImpl});assert.equal(r.status,200);assert.equal(r.data.lowestPrice,120);assert.equal(r.data.deliveryQuote.total,25);assert.equal(r.data.orderWrites,false);assert.equal(r.data.productionDataUsed,false);assert.equal(n,2);
});

test('QA smoke is preview-only and refuses missing fixtures',async()=>{
 const wrong=await call({method:'POST',env});assert.equal(wrong.status,404);
 const noFixtures=await call({env,fetchImpl:async()=>({ok:true,json:async()=>({ok:true,products:[],vendors:[]})})});assert.equal(noFixtures.status,409);assert.equal(noFixtures.data.error,'synthetic_catalogue_fixtures_missing');
});

test('isolated multi-vendor checkout creates a pending-payment QA order and reads both vendor children',async()=>{
 const old={...process.env},original=global.fetch;process.env.VERCEL_ENV='preview';process.env.DBEST_PUBLIC_CATALOGUE_KEY='public-test-key';process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL=env.DBEST_CATALOGUE_FUNCTION_URL.replace('marketplace-local-catalog-live','ai-saathi-auth-context');process.env.DBEST_QA_ROLE_FIXTURE_TOKENS=JSON.stringify({customer:'qa-customer-session-token-20261130'});
 const calls=[];global.fetch=async(url,opts)=>{calls.push({url:String(url),body:JSON.parse(opts.body)});return calls.length===1?{ok:true,status:200,json:async()=>({ok:true,masterOrderId:'DBM-QA-12345',children:[{orderId:'MKO-A',vendorId:'qa-saathi-electronics-a'},{orderId:'MKO-B',vendorId:'qa-saathi-electronics-b'}],pricing:{total:240},paymentPending:true})}:{ok:true,status:200,json:async()=>({ok:true,children:[{vendor_id:'qa-saathi-electronics-a',status:'Payment Pending'},{vendor_id:'qa-saathi-electronics-b',status:'Payment Pending'}]})}};
 try{const out={setHeader(){},status(n){this.statusCode=n;return this},json(body){this.body=body;return this}};await smoke({method:'GET',query:{check:'order'}},out);assert.equal(out.statusCode,200);assert.equal(out.body.childOrderCount,2);assert.equal(out.body.vendorCount,2);assert.equal(out.body.paymentPending,true);assert.equal(out.body.actualPaymentCaptured,false);assert.equal(out.body.productionDataUsed,false);assert.equal(calls.length,2);assert.match(calls[0].url,/marketplace-master-order-live$/);assert.equal(calls[0].body.taxPercent,0);assert.match(calls[0].body.paymentMethod,/QA/);}
 finally{global.fetch=original;for(const k of Object.keys(process.env))if(!(k in old))delete process.env[k];Object.assign(process.env,old)}
});

test('multi-vendor order smoke remains unavailable outside preview and without authenticated fixture',async()=>{
 const old={...process.env},original=global.fetch;try{process.env.VERCEL_ENV='production';const prod={setHeader(){},status(n){this.statusCode=n;return this},json(body){this.body=body;return this}};await smoke({method:'GET',query:{check:'order'}},prod);assert.equal(prod.statusCode,404);process.env.VERCEL_ENV='preview';process.env.DBEST_PUBLIC_CATALOGUE_KEY='k';const missing={setHeader(){},status(n){this.statusCode=n;return this},json(body){this.body=body;return this}};await smoke({method:'GET',query:{check:'order'}},missing);assert.equal(missing.statusCode,503);assert.equal(missing.body.error,'qa_order_fixtures_not_configured');assert.equal(global.fetch,original)}finally{global.fetch=original;for(const k of Object.keys(process.env))if(!(k in old))delete process.env[k];Object.assign(process.env,old)}
});
