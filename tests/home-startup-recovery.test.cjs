const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const html = fs.readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
const source = html.split('// BEGIN DBEST startup recovery')[1].split('// END DBEST startup recovery')[0];
function setup() {
  let pending = true, timer, observer, domReady, reloaded = false;
  const children = [];
  const document = {
    documentElement: {classList: {contains: () => pending}},
    body: {appendChild: el => children.push(el)},
    createElement: tag => ({tag, style: {setProperty() {}}, setAttribute() {}, append(...els) {this.children=els}, remove() {const n=children.indexOf(this); if(n>=0)children.splice(n,1)}}),
    addEventListener: (event, fn) => {domReady=fn}
  };
  const context = {document, navigator:{onLine:true}, location:{reload:()=>{reloaded=true}}, Date,
    MutationObserver: class {constructor(fn){observer=fn} observe(){} disconnect(){}},
    setTimeout: fn => {timer=fn; return 1}, clearTimeout: () => {}};
  vm.runInNewContext(source + '\ndbestInstallStartupRecovery();',context);
  return {children,document,fire:()=>timer(),ready:()=>{pending=false;observer()},reloaded:()=>reloaded,domReady:()=>domReady()};
}
test('stalled startup displays a retry without exposing services',()=>{const x=setup(); x.fire(); assert.equal(x.children[0].id,'dbestStartupRecovery'); x.children[0].children[2].onclick(); assert.equal(x.reloaded(),true); x.ready(); assert.equal(x.children.length,0)});
test('successful startup does not show recovery',()=>{const x=setup(); x.ready(); x.fire(); assert.equal(x.children.length,0)});
test('injection is before the rest of the shell',()=>{assert.ok(html.includes("html=html.replace('<head>', '<head><script>")); assert.match(html,/dbestInstallStartupRecovery\.toString\(\)/)});
