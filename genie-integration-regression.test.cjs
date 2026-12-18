const assert=require('node:assert/strict'),fs=require('node:fs');
const factory=require('./dbest-genie-navigation-v2.js');
const source=fs.readFileSync(__dirname+'/cab-selected-ui-v3.js','utf8');
const start=source.indexOf('function open(restore=false){'),end=source.indexOf('function bindSearchPage()',start);
assert(start>0&&end>start);
const openSource=source.slice(start,end);
async function test(){
 const els={},state={},document={createElement:()=>({style:{},setAttribute(){}})},win={location:{origin:'https://dbest4u.com',search:''},rideDraft:{}};
 let gps=0,search=0;
 const classes=()=>({add(){},contains(){return false},toggle(){}});
 function element(){return {value:'',classList:classes(),dispatchEvent(){},closest(){return null},querySelector(){return null},insertBefore(){}}}
 function screen(){for(const id of ['cab6P','cab6D','cab6At','cab6Schedule','cab6Go','cab6PickupNote','cab6EntryLocate'])els[id]=element();els.cab6Go.click=()=>search++}
 const selected=new Function('document','window','location','S','$','screen','bindSearchPage','pickupStatus','useGps','nearbyWatchdog','initSearchProvider','renderEntryMap','setTimeout','minLocal','maxLocal','let pickupGpsSeq=0;const q=()=>null,qa=()=>[];'+openSource+';return open;')(
 document,win,win.location,state,id=>els[id],screen,()=>{},()=>{},()=>gps++,()=>{},()=>Promise.resolve(),()=>{},fn=>setTimeout(fn,5),()=>'',()=>'');
 win.document={getElementById:id=>els[id],querySelector:()=>null};
 win.openService=id=>{assert.equal(id,'car');selected()};
 const nav=factory(win);
 await nav.open('/?openService=car&saathiPickup=Chakradharpur&saathiDrop=Ranchi');
 assert.equal(els.cab6P.value,'Chakradharpur');assert.equal(els.cab6D.value,'Ranchi');
 assert.equal(gps,0,'automatic GPS must not overwrite Genie pickup');
 await new Promise(r=>setTimeout(r,15));assert.equal(search,1,'search runs once');
 assert.equal(win.DBEST_GENIE_CAB_HANDOFF,undefined);
 await assert.rejects(()=>nav.open('https://example.org/'));
 console.log('PASS: real cab screen consumes in-page Genie handoff, preserves pickup, searches once and rejects external origins');
}
test().catch(e=>{console.error(e);process.exitCode=1});
