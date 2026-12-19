const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=fs.readFileSync(__dirname+'/dbest-ai-saathi-live.js','utf8');
const start=src.indexOf('  function cleanRidePlace('),end=src.indexOf('  function parseMarketItems(',start);
assert(start>=0&&end>start);
const {routeFrom,cleanRidePlace}=new Function(src.slice(start,end)+';return {routeFrom,cleanRidePlace}')();
for(const [request,pickup,drop] of [
 ['book a cab from Chakradharpur To sonua Now','Chakradharpur','sonua'],
 ['Book a cab from New Town to Sonua right now please','New Town','Sonua'],
 ['Book a taxi from Chakradharpur to Ranchi tomorrow at 9 AM','Chakradharpur','Ranchi'],
 ['Book a ride from Sonua to New Town at 10:30 PM','Sonua','New Town'],
 ['Chakradharpur to Sonua immediately','Chakradharpur','Sonua'],
 ['Chakradharpur se Sonua tak','Chakradharpur','Sonua'],
 ['Book a cab from Chakradharpur to Sonua.','Chakradharpur','Sonua']
]) assert.deepEqual(routeFrom(request),{pickup,drop},request);
assert.equal(cleanRidePlace('Sonua Now'),'Sonua');
assert.equal(cleanRidePlace('New Town'),'New Town');
assert.equal(routeFrom('Book a cab to Sonua'),null);
console.log('PASS: Genie route extraction, timing suffixes and missing pickup');
