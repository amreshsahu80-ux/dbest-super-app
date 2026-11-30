const {test}=require('node:test');
const assert=require('node:assert/strict');
const handler=require('../api/qa-smoke.js');
function res(){return{headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.statusCode=n;return this},json(v){this.body=v;return this}}}
const keys=['customer','vendor','vaahak','partner','owner'];
function setup(){process.env.VERCEL_ENV='preview';process.env.DBEST_PUBLIC_CATALOGUE_KEY='public';process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL='https://ezvstlorwizartnukwnk.supabase.co/functions/v1/ai-saathi-auth-context';process.env.DBEST_QA_ROLE_FIXTURE_TOKENS=JSON.stringify(Object.fromEntries(keys.map(k=>[k,'qa-fixture-token-'+k+'-20261130'])))}

test('QA auth smoke confirms five backend-derived roles and rejects spoofed or cross-role tokens',async()=>{
 const old={...process.env},original=global.fetch;setup();
 global.fetch=async(_url,opts)=>{
  const h=opts.headers||{},body=JSON.parse(opts.body||'{}');
  if(body.role)return{ok:false,status:400,json:async()=>({error:'invalid_request'})};
  if(h['x-dbest-owner-token']==='qa-fixture-token-customer-20261130')return{ok:false,status:401,json:async()=>({error:'session_invalid'})};
  const matches=[['x-dbest-member-token','customer','catalogue_search'],['x-vendor-token','partner','own_vendor_orders'],['x-vaahak-token','partner','own_delivery_jobs'],['x-dbest-partner-token','partner','own_assigned_work'],['x-dbest-owner-token','owner','owner_overview']];
  const match=matches.find(x=>h[x[0]]);return{ok:!!match,status:match?200:401,json:async()=>match?({ok:true,role:match[1],capabilities:[match[2]]}):({error:'one_authenticated_session_required'})};
 };
 try{const out=res();await handler({method:'GET',query:{check:'auth'}},out);assert.equal(out.statusCode,200);assert.equal(out.body.mode,'isolated-preview-auth-read-only');assert.equal(out.body.results.length,7);assert.ok(out.body.results.every(x=>x.ok));assert.equal(out.body.productionDataUsed,false);}
 finally{global.fetch=original;for(const k of Object.keys(process.env))if(!(k in old))delete process.env[k];Object.assign(process.env,old)}
});

test('QA auth smoke is preview-only and requires all isolated fixtures',async()=>{
 const old={...process.env},original=global.fetch;
 try{process.env.VERCEL_ENV='production';const out=res();await handler({method:'GET',query:{check:'auth'}},out);assert.equal(out.statusCode,404);
  process.env.VERCEL_ENV='preview';process.env.DBEST_QA_ROLE_FIXTURE_TOKENS='{}';const missing=res();await handler({method:'GET',query:{check:'auth'}},missing);assert.equal(missing.statusCode,503);}
 finally{global.fetch=original;for(const k of Object.keys(process.env))if(!(k in old))delete process.env[k];Object.assign(process.env,old)}
});
