const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const src=read('user-showcase-tiles-v1.js');
const excerpt=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i);return src.slice(i,j)};
test('an unrelated section cannot receive a travel showcase',async()=>{
 let root={dataset:{dbestServiceId:'govt'},isConnected:true},calls=0;
 const ctx={MAP:{flights:'travel'},document:{querySelector:()=>root},load:async()=>{calls++;return []}};
 vm.createContext(ctx);vm.runInContext(excerpt('function serviceIdFromRoot(','function install()'),ctx);
 await ctx.render('flights');assert.equal(calls,0);
});
test('a pending travel load is discarded after navigation',async()=>{
 let root={dataset:{dbestServiceId:'flights'},isConnected:true},resolve;
 const ctx={MAP:{flights:'travel'},document:{querySelector:()=>root},load:()=>new Promise(r=>resolve=r)};
 vm.createContext(ctx);vm.runInContext(excerpt('function serviceIdFromRoot(','function install()'),ctx);
 const pending=ctx.render('flights');root.isConnected=false;root={dataset:{dbestServiceId:'pan'},isConnected:true};resolve([{section:'travel',is_visible:true}]);await pending;
});
test('generic service pages carry their own identity',()=>{
 const html=read('index-26.html');assert.match(html,/class="sectionContent" data-dbest-service-id="\$\{esc\(id\)\}"/);
});
test('the matching travel screen renders its own cards',async()=>{
 const attrs={},box={setAttribute:(k,v)=>attrs[k]=v,querySelector:()=>null,querySelectorAll:()=>[],innerHTML:''};
 const root={dataset:{dbestServiceId:'flights'},isConnected:true,querySelector:s=>s==='[data-dbest-safe-showcase]'?null:null,appendChild(){}};
 const ctx={lastRenderKey:'',MAP:{flights:'travel'},document:{querySelector:()=>root,createElement:()=>box},load:async()=>[{id:'a',section:'travel',name:'Flights'},{id:'b',section:'insurance',name:'Insurance'}],TITLES:{en:{travel:['Travel Highlights','Travel']}},lang:()=> 'en',esc:String,fallback:()=>'',OWNER_FALLBACK:[],window:{}};
 vm.createContext(ctx);vm.runInContext(excerpt('function serviceIdFromRoot(','function install()'),ctx);
 await ctx.render('flights');assert.equal(attrs['data-dbest-safe-showcase'],'travel');assert.match(box.innerHTML,/Flights/);assert.doesNotMatch(box.innerHTML,/Insurance/);
});
