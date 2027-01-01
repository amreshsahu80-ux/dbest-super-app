const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=p=>fs.readFileSync(require('node:path').join(__dirname,'..',p),'utf8');
const selected=read('cab-selected-ui-v3.js'),planned=read('cab-planned-ui-v2.js');
test('Cab renders one trip selector with no Car Pool option',()=>{
 assert.equal((selected.match(/class="cab6TripType"/g)||[]).length,1);
 assert.match(selected,/data-trip="oneway">One Way/);
 assert.match(selected,/data-trip="roundtrip">2 Way/);
 assert.doesNotMatch(selected,/data-trip="carpool"/);
 assert.doesNotMatch(planned,/id='dbestTripType'|rt\.id='dbestTripType'/);
});
test('Booking reads the visible trip selector and night halt',()=>{
 const fn=planned.split('\n').find(l=>l.startsWith('function readPrefs()'));
 assert.ok(fn);
 const F={},values={cab6NightHalt:{checked:true}};
 let round=true;
 const ctx={F,$:id=>values[id],q:s=>s.includes('data-trip="roundtrip"')?(round?{}:null):null};
 vm.runInNewContext(fn+';readPrefs()',ctx);
 assert.equal(F.tripType,'roundtrip');assert.equal(F.nightHalt,true);
 round=false;values.cab6NightHalt.checked=false;
 vm.runInNewContext(fn+';readPrefs()',ctx);
 assert.equal(F.tripType,'oneway');assert.equal(F.nightHalt,false);
});
test('Tour Cab is featured and retains its booking handler',()=>{
 assert.match(selected,/quick\.insertAdjacentElement\('afterend',tour\)/);
 assert.match(selected,/tour\.classList\.add\('cab6TourFeatured'\)/);
 assert.match(selected,/tour\.onclick=openTourCab/);
 assert.match(selected,/DBEST_TOUR_CAB\.open/);
});

test('Destination input is the only entry prompt',()=>{
 assert.doesNotMatch(planned,/Where would you like to go\?/);
 assert.doesNotMatch(selected,/Enter Your Destination|Choose pickup, destination and ride preference\.|<b>Book a ride<\/b>/);
 assert.match(selected,/placeholder="Where are you going\?"/);
});

test('Tour Cab displays compact destination examples',()=>{
 assert.match(selected,/Goa · Kashmir · Munnar · Darjeeling/);
});
