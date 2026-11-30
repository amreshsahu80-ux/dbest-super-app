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
