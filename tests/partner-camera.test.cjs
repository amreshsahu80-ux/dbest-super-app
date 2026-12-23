const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const base='android-app/app/src/main/';
test('camera and document upload paths are available',()=>{
 const a=read(base+'java/com/dbest4u/app/MainActivity.java');
 for(const s of ['onShowFileChooser','acceptsImages','requestFileCamera','MediaStore.ACTION_IMAGE_CAPTURE',
  'MediaStore.EXTRA_OUTPUT','FileProvider.getUriForFile','openFilePicker','RESOURCE_VIDEO_CAPTURE',
  'isSecureDbest','FILE_CAMERA_PERMISSION_REQUEST'])assert.ok(a.includes(s),s);
});
test('camera output uses a private scoped provider',()=>{
 const m=read(base+'AndroidManifest.xml'),paths=read(base+'res/xml/camera_paths.xml');
 assert.match(m,/android.permission.CAMERA/);
 assert.match(m,/android:exported="false"[\s\S]*android:grantUriPermissions="true"/);
 assert.match(paths,/cache-path[^>]*path="camera\/"/);
 assert.doesNotMatch(paths,/root-path|path="\."/);
});
