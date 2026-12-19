const assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(__dirname+'/dbest-ai-saathi-live.js','utf8');
function part(a,b){const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i);return src.slice(i,j)}
const code=part('  function detectLanguageCode(','  function addMessage(')+part('  function explicitTask(','  function vehicleFrom(')+part('  function cleanRidePlace(','  function parseMarketItems(')+part('  function isCab(','  function partnerHomeUrl(');
const f=new Function(code+';return {detectLanguageCode,explicitTask,routeFrom,isCab,cabCurrentReply}')();
for(const [q,drop,lang] of [
 ['Sonua ke liye abhi gaadi book karein','Sonua','hi'],
 ['Sonua jaane ke liye abhi gaadi book karo','Sonua','hi'],
 ['सोनुआ के लिए अभी गाड़ी बुक करें','सोनुआ','hi'],
 ['Book me a cab to Sonua now','Sonua','en']
]){
 assert(f.isCab(q),q);assert(f.explicitTask(q),q);
 assert.deepEqual(f.routeFrom(q),{pickup:'',drop,currentPickup:true},q);
 assert.equal(f.detectLanguageCode(q,'en'),lang,q);
 assert(f.cabCurrentReply(drop,q).includes(drop));
}
assert.deepEqual(f.routeFrom('Chakradharpur se Sonua tak gaadi book karo'),{pickup:'Chakradharpur',drop:'Sonua'});
assert(!f.isCab('gaadi ka insurance kya hai'));
console.log('PASS: Hindi, Hinglish and English cab intents, language and pickup');
