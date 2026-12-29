const fs = require('node:fs');
const vm = require('node:vm');
const { stripTypeScriptTypes } = require('node:module');
const assert = require('node:assert/strict');
const source = fs.readFileSync(__dirname + '/../supabase/functions/owner-control-deployment/index.ts', 'utf8').replace(/^import .*;\n/gm, '');
let handler;
const sb = { rpc: async (name, args) => {
  if (name === 'validate_owner_session') return { data: args.p_token === 'owner-valid' ? 'owner' : null };
  if (name === 'dbest_super_admin_authorize') return { data: args.p_token_hash === require('node:crypto').createHash('sha256').update('super-valid').digest('hex') ? 'admin-id' : null };
  throw Error('Unexpected database call');
}};
const context = { Deno: { env: { get: () => 'test' }, serve: f => { handler = f; } }, createClient: () => sb, crypto: require('node:crypto').webcrypto, TextEncoder, Response, Request, console };
vm.runInNewContext(stripTypeScriptTypes(source), context);
async function request(headers, kind) {
  const r = await handler(new Request('https://example.test', {method:'POST', headers, body:JSON.stringify({kind})}));
  return [r.status, await r.json()];
}
(async () => {
  assert.equal((await request({}, 'member'))[0], 401);
  assert.equal((await request({'x-dbest-super-admin-token':'invalid'}, 'member'))[0], 401);
  assert.equal((await request({'x-dbest-owner-token':'owner-valid'}, 'member'))[1].error, 'name_required');
  assert.equal((await request({'x-dbest-super-admin-token':'super-valid'}, 'member'))[1].error, 'name_required');
  assert.equal((await request({'x-dbest-super-admin-token':'super-valid'}, 'super_admin'))[1].error, 'invalid_deployment_type');
  console.log('Authorization checks passed');
})().catch(e => { console.error(e); process.exitCode = 1; });
