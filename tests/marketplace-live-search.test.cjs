const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
test('search hooks and live endpoint remain connected',()=>{
 const ui=read('marketplace-live-search-v1.js'),edge=read('supabase/functions/marketplace-local-catalog-live/index.ts'),index=read('index-26.html');
 new vm.Script(ui);
 assert.match(index,/DBEST_MARKETPLACE_SEARCH\.open\(searchQuery\)/);
 assert.match(index,/DBEST_MARKETPLACE_SEARCH\?\.onInput\(input\)/);
 assert.match(edge,/action==='public_search'/);
 assert.match(edge,/eq\('active',true\)\.gt\('stock',0\)/);
 assert.match(edge,/eq\('owner_approval','Approved'\)/);
 assert.match(edge,/in\('agreement_status',\['Fully Signed','Owner Override Approved'\]\)/);
});
test('search tokens match product words and availability remains explicit',()=>{
 const edge=read('supabase/functions/marketplace-local-catalog-live/index.ts');
 const re=edge.match(/raw\.match\((.*?)\)/)[1];
 const pattern=vm.runInNewContext(re);
 assert.deepEqual(Array.from('Mutton Handi'.match(pattern)),['Mutton','Handi']);
 assert.match(edge,/check_location/);assert.match(edge,/outside_area/);
});
