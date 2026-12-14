'use strict';const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
test('both bodies load only approved paths; idle male aliases walk zero, female uses approved neutral matrix',async()=>{
 const urls=[],root={Image:class{set src(v){urls.push(v);this.naturalWidth=512;this.naturalHeight=640;this.onload()}},document:{createElement(){return {width:0,height:0,getContext(){return {drawImage(){},getImageData(x,y,w,h){const data=new Uint8Array(w*h*4);data[3]=255;data[((h-2)*w+1)*4+3]=255;return {data}}}}}}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/idle-v1.js'),'utf8'),{window:root});
 const api=root.IlhamaIdleV1;await api.load();
 for(const [dir,code] of Object.entries({down:'S',downRight:'SE',right:'L',upRight:'NE',up:'N',upLeft:'NO',left:'O',downLeft:'SO'})){
 const first='/assets/humanos-corrigidos/humanoM/caminhada/'+code+'/00.webp?v=approved3';
 assert.equal(urls.filter(x=>x===first).length,1);
 assert.ok(urls.includes('/assets/humanos-corrigidos/humanoF/parado/'+code+'/00.webp?v=approved3'));
 assert.ok(api.frame('male',dir,null,'parado',0));assert.equal(api.frame('male',dir,null,'parado',0),api.frame('male',dir,null,'caminhada',0));
 assert.ok(api.frame('female',dir,null,'parado',0));assert.ok(api.frame('female',dir,null,'caminhada',1));
 }
 assert.ok(urls.every(x=>x.startsWith('/assets/humanos-corrigidos/')));assert.ok(!urls.some(x=>x.includes('humanoM/parado/')));
});
