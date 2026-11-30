const {test}=require('node:test');
const assert=require('node:assert/strict');
const {customerOrderSummary}=require('../lib/order-tracking.mjs');
const qaSmoke=require('../api/qa-smoke.js');
const env={authUrl:'https://ezvstlorwizartnukwnk.supabase.co/functions/v1/ai-saathi-auth-context',ordersUrl:'https://ezvstlorwizartnukwnk.supabase.co/functions/v1/marketplace-member-orders'};

test('voice tracking returns only the authenticated customer order status fields',async()=>{
 let n=0;const request=async(_url)=>{n++;return n===1?{ok:true,status:200,json:async()=>({ok:true,role:'customer',capabilities:['order_tracking']})}:{ok:true,status:200,json:async()=>({ok:true,orders:[{id:'QA-ORDER-1234',status:'Out for Delivery',vendor_status:'Ready for Pickup',customer_mobile:'0000000001',delivery_address:'private',customer_token_hash:'secret',vendor:{name:'QA Vendor'},vaahak:{name:'QA Vaahak'},created_at:'2026-11-30T00:00:00Z'}]})}};
 const out=await customerOrderSummary('qa-customer-session-token','public',request,{...env});
 assert.equal(out.orderId,'QA-ORDER-1234');assert.equal(out.statusCode,'out_for_delivery');assert.equal(out.vendorName,'QA Vendor');assert.equal(out.vaahakName,'QA Vaahak');
 assert.equal('customer_mobile' in out,false);assert.equal('delivery_address' in out,false);assert.equal('customer_token_hash' in out,false);
});
test('order tracking denies non-customer sessions and refuses unsafe API origins',async()=>{
 const request=async()=>({ok:true,status:200,json:async()=>({ok:true,role:'partner'})});
 await assert.rejects(()=>customerOrderSummary('qa-customer-session-token','public',request,{...env}),/customer_role_required/);
 await assert.rejects(()=>customerOrderSummary('qa-customer-session-token','public',request,{authUrl:env.authUrl,ordersUrl:'https://attacker.example/functions/v1/marketplace-member-orders'}),/tracking_not_configured/);
});
test('consolidated preview smoke exercises the authenticated tracking endpoint path',async()=>{
 const old={...process.env},original=global.fetch;process.env.VERCEL_ENV='preview';process.env.DBEST_PUBLIC_CATALOGUE_KEY='public';process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL=env.authUrl;process.env.DBEST_MARKETPLACE_MEMBER_ORDERS_FUNCTION_URL=env.ordersUrl;process.env.DBEST_QA_ROLE_FIXTURE_TOKENS=JSON.stringify({customer:'qa-customer-session-token'});
 let n=0;global.fetch=async()=>{n++;return n===1?{ok:true,status:200,json:async()=>({ok:true,role:'customer',capabilities:['order_tracking']})}:{ok:true,status:200,json:async()=>({ok:true,orders:[{id:'QA-SAATHI-ORDER-1',status:'Out for Delivery',vendor_status:'Ready for Pickup',vendor:{name:'Saathi QA Electronics North'},created_at:'2026-11-30T00:00:00Z'}]})}};
 try{const out={setHeader(){},status(n){this.statusCode=n;return this},json(body){this.body=body;return this}};await qaSmoke({method:'GET',query:{check:'tracking'}},out);assert.equal(out.statusCode,200);assert.equal(out.body.result.orderId,'QA-SAATHI-ORDER-1');assert.equal(out.body.result.statusCode,'out_for_delivery');assert.equal(out.body.productionDataUsed,false);}
 finally{global.fetch=original;for(const k of Object.keys(process.env))if(!(k in old))delete process.env[k];Object.assign(process.env,old)}
});
