const {test}=require('node:test');
const assert=require('node:assert/strict');
const handler=require('../api/member-cart.js');
function response(){return {headers:{},statusCode:200,setHeader(k,v){this.headers[k]=v},status(n){this.statusCode=n;return this},json(x){this.body=x;return this}}}
function request(method='POST',body={action:'get'},headers={'content-type':'application/json','x-dbest-member-token':'member-session-token-123456'}){return {method,body,headers}}

test('account cart endpoint is preview-only and requires POST with a member session',async()=>{
 const prev=process.env.VERCEL_ENV;process.env.VERCEL_ENV='production';let res=response();await handler(request(),res);assert.equal(res.statusCode,404);
 process.env.VERCEL_ENV='preview';res=response();await handler(request('GET'),res);assert.equal(res.statusCode,404);
 res=response();await handler(request('POST',{action:'get'},{'content-type':'application/json'}),res);assert.equal(res.statusCode,401);
 if(prev===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=prev;
});

test('account cart proxy rejects unconfigured or non-Supabase endpoints',async()=>{
 const old={env:process.env.VERCEL_ENV,key:process.env.DBEST_PUBLIC_CATALOGUE_KEY,url:process.env.DBEST_MEMBER_CART_FUNCTION_URL};process.env.VERCEL_ENV='preview';process.env.DBEST_PUBLIC_CATALOGUE_KEY='public-test-key';process.env.DBEST_MEMBER_CART_FUNCTION_URL='https://example.com/functions/v1/ai-saathi-member-cart';
 const res=response();await handler(request(),res);assert.equal(res.statusCode,503);
 for(const [k,v] of Object.entries({VERCEL_ENV:old.env,DBEST_PUBLIC_CATALOGUE_KEY:old.key,DBEST_MEMBER_CART_FUNCTION_URL:old.url}))if(v===undefined)delete process.env[k];else process.env[k]=v;
});

test('account cart proxy forwards session and cart payload only to the configured isolated function',async()=>{
 const old={env:process.env.VERCEL_ENV,key:process.env.DBEST_PUBLIC_CATALOGUE_KEY,url:process.env.DBEST_MEMBER_CART_FUNCTION_URL,fetch:global.fetch};process.env.VERCEL_ENV='preview';process.env.DBEST_PUBLIC_CATALOGUE_KEY='public-test-key';process.env.DBEST_MEMBER_CART_FUNCTION_URL='https://qa.supabase.co/functions/v1/ai-saathi-member-cart';let captured;
 global.fetch=async(url,options)=>{captured={url:String(url),options};return {status:200,json:async()=>({ok:true,items:[]})}};
 const res=response();await handler(request('POST',{action:'get'}),res);assert.equal(res.statusCode,200);assert.match(captured.url,/qa\.supabase\.co\/functions\/v1\/ai-saathi-member-cart$/);assert.equal(captured.options.headers['x-dbest-member-token'],'member-session-token-123456');assert.equal(captured.options.headers.apikey,'public-test-key');
 global.fetch=old.fetch;for(const [k,v] of Object.entries({VERCEL_ENV:old.env,DBEST_PUBLIC_CATALOGUE_KEY:old.key,DBEST_MEMBER_CART_FUNCTION_URL:old.url}))if(v===undefined)delete process.env[k];else process.env[k]=v;
});
