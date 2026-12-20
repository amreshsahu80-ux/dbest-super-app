const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync('ride-live-ui-finalizer.js','utf8');
const fn=src.slice(src.indexOf('function terminalKind('),src.indexOf('function terminalCard('));
const terminalKind=vm.runInNewContext('('+fn+')');
test('recognizes completed and cancelled rides without an assigned driver',()=>{
 for(const x of ['Completed','Ride Completed',' completed '])assert.equal(terminalKind(x),'Completed');
 for(const x of ['Cancelled','Ride Canceled'])assert.equal(terminalKind(x),'Cancelled');
 assert.equal(terminalKind('Expired'),'Expired');
 for(const x of ['Open','Accepted','Trip Started',''])assert.equal(terminalKind(x),'');
});
test('terminal state is latched and late polling cannot replace it with search',()=>{
 assert.match(src,/next===currentTx&&terminalStatus/);
 assert.match(src,/tx!==currentTx\|\|terminalStatus/);
 assert.match(src,/terminalStatus=kind;lastStatus=kind;stop\(\)/);
 assert.match(src,/if\(terminalStatus\)return;hideLegacy\(\)/);
});
