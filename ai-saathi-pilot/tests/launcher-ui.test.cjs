const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'../styles.css'),'utf8');

test('isolated pilot exposes an accessible floating launcher and collapsed assistant panel',()=>{
 assert.match(html,/<div class="content-grid" id="assistantWorkspace" hidden>/);
 assert.match(html,/<button id="saathiLauncher" class="saathi-launcher"[^>]*aria-controls="assistantWorkspace"[^>]*aria-expanded="false"/);
 assert.match(html,/<button id="closeAssistant"[^>]*aria-label="Close AI Saathi"/);
});

test('launcher opens, closes and restores keyboard focus in the pilot',()=>{
 assert.match(app,/function setAssistantOpen\(open\)/);
 assert.match(app,/closeAssistant\.addEventListener\("click"/);
 assert.match(app,/event\.key==="Escape"/);
 assert.match(app,/launcher\.focus\(\)/);
});

test('floating control respects mobile safe areas and keyboard focus visibility',()=>{
 assert.match(css,/\.saathi-launcher\{position:fixed/);
 assert.match(css,/env\(safe-area-inset-bottom\)/);
 assert.match(css,/\.saathi-launcher:focus-visible/);
});
