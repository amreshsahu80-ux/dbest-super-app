const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {validSource}=require('../api/marketplace-image.js');
const base='https://ydedmotbacnllkijzmvp.supabase.co/storage/v1/object/public/dbest-catalogue-public/';
test('only public catalogue images on the DBest project are accepted',()=>{
 assert.equal(validSource(base+'master/SKU-GROC-0008/photo.jpg'),base+'master/SKU-GROC-0008/photo.jpg');
 for(const u of ['https://example.com/a.jpg',base+'../private.jpg',base+'a.svg',base+'a.jpg?redirect=1',base.replace('https:','http:')+'a.jpg'])assert.equal(validSource(u),null);
});
test('marketplace keeps seller selection compact and searches the server catalogue',()=>{
 const h=fs.readFileSync('index-26.html','utf8');
 assert.match(h,/dbestMarketplaceAttachImage/);
 assert.match(h,/dbestSellerPicker/);
 assert.match(h,/dbestCatalogueRequest\('master',\{category,page,q:term\}\)/);
 assert.match(h,/commerceLocation\.source==='delivery_address'&&commerceLocation\.proof/);
});
test('nearby offers page related records',()=>{
 const s=fs.readFileSync('supabase/functions/dbest-nearby-vendor-catalogue-preview/index.ts','utf8');
 assert.match(s,/readBatches\(ids/);assert.match(s,/\.range\(from,from\+499\)/);
});
