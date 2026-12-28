const test=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const image=require('../lib/marketplace-image.js');
const imageUrl='https://ydedmotbacnllkijzmvp.supabase.co/storage/v1/object/public/dbest-catalogue-public/master/SKU-GROC-0008/photo.jpg';

test('API routes stay within the current Vercel function budget',()=>{
 const files=execFileSync('git',['ls-files','-z','api'],{encoding:'utf8'}).split('\0')
  .filter(p=>/\.(js|ts|mjs|cjs)$/.test(p)&&!p.endsWith('.d.ts'));
 const budget=Number(process.env.DBEST_VERCEL_FUNCTION_BUDGET||12);
 assert.ok(Number.isInteger(budget)&&budget>0,'Invalid function budget');
 assert.ok(files.length<=budget,`API route count ${files.length} exceeds budget ${budget}: ${files.join(', ')}`);
});
test('public catalogue image relay returns image bytes and rejects external sources',async()=>{
 const old=global.fetch;
 const headers={},res={statusCode:0,setHeader(k,v){headers[k]=v},status(n){this.statusCode=n;return this},end(body){this.body=body;return this}};
 try{
  global.fetch=async(url,opts)=>{assert.equal(url,imageUrl);assert.equal(opts.redirect,'error');return new Response(Uint8Array.from([255,216,255]),{headers:{'content-type':'image/jpeg'}})};
  await image({method:'GET',query:{src:imageUrl}},res);
  assert.equal(res.statusCode,200);assert.equal(headers['Content-Type'],'image/jpeg');assert.deepEqual([...res.body],[255,216,255]);
  await image({method:'GET',query:{src:'https://example.com/photo.jpg'}},res);assert.equal(res.statusCode,400);
 }finally{global.fetch=old}
});
