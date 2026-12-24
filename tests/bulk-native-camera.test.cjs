const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const java=fs.readFileSync('android-app/app/src/main/java/com/dbest4u/app/MainActivity.java','utf8');
const js=fs.readFileSync('marketplace-bulk-order-entry-v1.js','utf8');
test('native capture uses camera permission, private output and a trusted DBest page',()=>{
 for(const term of ['BULK_CAMERA_PERMISSION_REQUEST','MediaStore.ACTION_IMAGE_CAPTURE','MediaStore.EXTRA_OUTPUT','FileProvider.getUriForFile','trustedCameraPage()','DBestNativeCamera','permission_denied','BULK_CAMERA_RESULT'])assert.ok(java.includes(term),term);
 assert.match(java,/if \(!trustedCameraPage\(\) \|\| id == null/);
});
test('native camera chunks are assembled into a JPEG only for the pending request',()=>{
 const start=js.indexOf('let nativeCameraRequest=null;'),end=js.indexOf('function showNativeCameraError');
 const c={window:{},File,Uint8Array,Date,Math,atob,clearTimeout,setTimeout,say:()=>{},showNativeCameraError:()=>{}};
 vm.runInNewContext(js.slice(start,end)+';nativeCameraRequest={id:"test",onFile:f=>window.result=f,parts:[],length:0,timer:0}',c);
 c.window.DBEST_BULK_NATIVE_CAMERA_RESULT('wrong','eA==',true,'');assert.equal(c.window.result,undefined);
 c.window.DBEST_BULK_NATIVE_CAMERA_RESULT('test','/9j/',false,'');
 c.window.DBEST_BULK_NATIVE_CAMERA_RESULT('test','AQ==',true,'');
 assert.equal(c.window.result.type,'image/jpeg');assert.equal(c.window.result.size,4);
});
