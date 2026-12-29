const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {stripTypeScriptTypes}=require('node:module');
const crypto=require('node:crypto').webcrypto;
const src=stripTypeScriptTypes(fs.readFileSync(__dirname+'/../supabase/functions/owner-control-deployment/index.ts','utf8')).replace(/^import .*;\n/gm,'');
let handler, writes=[];
const sb={
 rpc:async(name)=>name==='validate_owner_session'?{data:'owner'}:name==='dbest_super_admin_authorize'?{data:'admin'}:name==='allocate_dbest_member_identity'?{data:{id:'M123',ref:'R123'}}:{data:null},
 from(table){
  let op='select',value=null;
  const q={select(){return q},eq(){return q},or(){return q},ilike(){return q},order(){return q},limit(){return q},
   insert(v){op='insert';value=v;return q},update(v){op='update';value=v;return q},upsert(v){op='upsert';value=v;return q},delete(){op='delete';return q},
   then(resolve){if(op!=='select')writes.push({table,op,value});resolve({data:[],error:null})}};
  return q;
 }
};
vm.runInNewContext(src,{Deno:{env:{get:()=> 'test'},serve:f=>handler=f},createClient:()=>sb,crypto,TextEncoder,Response,Request,console});
(async()=>{
 for(const role of ['owner','super'])for(const kind of ['member','vendor','vaahak','service_partner']){
  writes=[];
  const headers=role==='owner'?{'x-dbest-owner-token':'test'}:{'x-dbest-super-admin-token':'test'};
  const r=await handler(new Request('https://example.test',{method:'POST',headers,body:JSON.stringify({kind,name:'Test Person',email:'test@example.test',mobile:'9876543210'})}));
  const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));assert.equal(d.autoApproved,true);
  if(kind==='member')assert.equal(writes.find(w=>w.table==='onboarding_records').value.status,'Active');
  if(kind==='vendor'){const v=writes.find(w=>w.table==='marketplace_vendors_live').value;assert.equal(v.owner_approval,'Approved');assert.equal(v.active,true);assert.equal(v.agreement_status,'Owner Override Approved')}
  if(kind==='vaahak'){const v=writes.find(w=>w.table==='vaahak_partners_live').value;assert.equal(v.owner_approval,'Approved');assert.equal(v.available,true)}
  if(kind==='service_partner'){const v=writes.find(w=>w.table==='service_partner_profiles_live').value;assert.equal(v.approval_status,'Approved');assert.equal(v.active,true);assert.equal(v.availability_status,'Available')}
 }
 console.log('All eight role and onboarding combinations passed');
})().catch(e=>{console.error(e);process.exitCode=1});
