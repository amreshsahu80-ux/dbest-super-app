const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../cab-planned-ui-v2.js'),'utf8');
const header=src.slice(src.indexOf('function header(back)'),src.indexOf('function screen(body'));
const render=vm.runInNewContext('('+header.trim()+')');
test('planned Cab header keeps Back and Home actions and one icon each',()=>{
 const html=render('DBEST_CAB_SELECTED_UI.open()');
 assert.match(html,/role="navigation"/);
 assert.match(html,/onclick="DBEST_CAB_SELECTED_UI.open\(\)"/);
 assert.match(html,/onclick="backHome\(\)"/);
 assert.equal((html.match(/<svg /g)||[]).length,2);
 assert.match(html,/<span>Back<\/span>/);
 assert.match(html,/<span>Home<\/span>/);
});
test('planned Cab header overrides shared three-column and generated icons',()=>{
 assert.match(src,/\.cab6Page > \.cab6Top\.cab6PlannedNav\{[\s\S]*?grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)!important/);
 assert.match(src,/\.cab6PlannedNav > button:first-child\{justify-self:start!important/);
 assert.match(src,/\.cab6PlannedNav > button:last-child\{justify-self:end!important/);
 assert.match(src,/\.cab6PlannedNav > button::after\{content:none!important;display:none!important/);
 assert.match(src,/\$\{header\(back\)\}/);
});
