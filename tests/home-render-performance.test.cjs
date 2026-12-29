const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const home=read('index-26.html');
test('home tiles render one lightweight image without video or overlapping media labels',()=>{
 const code=home.slice(home.indexOf('function renderTile(s){'),home.indexOf('let serviceSearchFrame=0;'));
 const ctx={URL,services:[['join']],serviceMedia:()=>({posters:['https://images.unsplash.com/photo-test?w=1200&q=82'],videos:['https://example.test/a.mp4']}),serviceTag:()=> 'Membership'};
 vm.createContext(ctx);vm.runInContext(code+';this.tile=renderTile',ctx);
 const html=ctx.tile(['join','Join N Earn','',null,'Membership & earnings',[]]);
 assert.match(html,/w=560/);assert.match(html,/loading="eager"/);assert.match(html,/Membership &amp; earnings/);
 assert.doesNotMatch(html,/<video|tileCurrent|tileHd|tileSeq/);
});
test('home search and navigation remain available',()=>{
 assert.match(home,/function searchServiceTiles\(/);assert.match(home,/onclick="openService/);
 assert.match(read('index.html'),/searchServiceTiles/);
});
test('unchanged owner configuration does not rebuild the home grid',()=>{
 assert.match(home,/if\(signature===dbestLastOwnerConfigSignature&&window\.DBEST_HOME_CONFIG_READY\)/);
 assert.match(home,/dbestLastOwnerConfigSignature=signature/);
});
test('home descriptions have readable contrast',()=>{
 assert.match(home,/#services #grid .tileBody small\{color:#536176!important/);
});
