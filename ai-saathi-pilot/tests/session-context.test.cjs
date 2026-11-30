const {test}=require('node:test');
const assert=require('node:assert/strict');
const route=require('../api/session-context.js');

function response(){return{statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.statusCode=n;return this},json(v){this.body=v;return this}}}
function request(headers={},body={action:'context'},method='POST'){return{method,headers:{'content-type':'application/json',...headers},body}}

test('role is taken from the authenticated backend, not from request JSON',async()=>{
 const old={...process.env},original=global.fetch;
 process.env.VERCEL_ENV='preview';process.env.DBEST_PUBLIC_CATALOGUE_KEY='qa-public-key';process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL='https://ezvstlorwizartnukwnk.supabase.co/functions/v1/ai-saathi-auth-context';
 let sent;
 global.fetch=async(url,opts)=>{sent={url,opts};return{ok:true,status:200,json:async()=>({ok:true,role:'partner',partnerKind:'vaahak',capabilities:['own_delivery_jobs'],sessionExpiresAt:'2099-01-01T00:00:00Z'})}};
 try{
  const res=response();await route(request({'x-vaahak-token':'qa-token'}, {action:'context',role:'owner'}),res);
  assert.equal(res.statusCode,400);
  const accepted=response();await route(request({'x-vaahak-token':'qa-token'}),accepted);
  assert.equal(accepted.statusCode,200);assert.equal(accepted.body.role,'partner');assert.equal(accepted.body.partnerKind,'vaahak');assert.deepEqual(accepted.body.capabilities,['own_delivery_jobs']);
  assert.equal(sent.opts.headers['x-vaahak-token'],'qa-token');assert.deepEqual(JSON.parse(sent.opts.body),{action:'context'});
 }finally{global.fetch=original;for(const k of Object.keys(process.env))if(!(k in old))delete process.env[k];Object.assign(process.env,old)}
});

test('session context denies missing, ambiguous, or invalid backend sessions',async()=>{
 const old={...process.env},original=global.fetch;process.env.VERCEL_ENV='preview';process.env.DBEST_PUBLIC_CATALOGUE_KEY='k';process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL='https://ezvstlorwizartnukwnk.supabase.co/functions/v1/ai-saathi-auth-context';
 try{
  const missing=response();await route(request(),missing);assert.equal(missing.statusCode,401);
  const ambiguous=response();await route(request({'x-dbest-member-token':'m','x-vendor-token':'v'}),ambiguous);assert.equal(ambiguous.statusCode,401);
  global.fetch=async()=>({ok:false,status:403,json:async()=>({error:'partner_not_eligible'})});
  const invalid=response();await route(request({'x-vendor-token':'inactive'}),invalid);assert.equal(invalid.statusCode,403);assert.equal(invalid.body.error,'partner_not_eligible');
 }finally{global.fetch=original;for(const k of Object.keys(process.env))if(!(k in old))delete process.env[k];Object.assign(process.env,old)}
});

test('session context is preview only and refuses unconfigured or unsafe backend URLs',async()=>{
 const old={...process.env},original=global.fetch;
 try{
  process.env.VERCEL_ENV='production';const prod=response();await route(request({'x-dbest-member-token':'x'}),prod);assert.equal(prod.statusCode,404);
  process.env.VERCEL_ENV='preview';process.env.DBEST_PUBLIC_CATALOGUE_KEY='k';process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL='http://localhost/functions/v1/ai-saathi-auth-context';
  const bad=response();await route(request({'x-dbest-member-token':'x'}),bad);assert.equal(bad.statusCode,503);
 }finally{global.fetch=original;for(const k of Object.keys(process.env))if(!(k in old))delete process.env[k];Object.assign(process.env,old)}
});
