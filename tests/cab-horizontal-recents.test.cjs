const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const js=fs.readFileSync('cab-selected-ui-v3.js','utf8');
const css=fs.readFileSync('cab-home-design-v1.css','utf8');
test('Cab saved places use a horizontal rail with selection and favorite controls',()=>{
  assert.doesNotThrow(()=>new Function(js));
  assert.match(js,/class="cab6RecentRail"/);
  assert.match(js,/data-recent=/);
  assert.match(js,/data-fav=/);
  assert.match(js,/qa\('\[data-recent\]'/);
  assert.match(js,/qa\('\[data-fav\]'/);
  assert.match(css,/\.cab6RecentRail\{[^}]*overflow-x:auto/);
});
test('Cab entry map has responsive extra space',()=>{
  assert.match(css,/\.cab6HomeMap\) \.cab6HomeMapCanvas\{[^}]*height:clamp\(205px,34dvh,340px\)/);
});
