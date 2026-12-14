'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
test('male idle and first walking frame share the same source in all eight directions; female uses approved separate matrix',()=>{
 const urls=[],root={Image:class{set src(v){urls.push(v);this.naturalWidth=512;this.naturalHeight=640;this.onload()}},document:{createElement(){return {width:0,height:0,getContext(){return {drawImage(){},getImageData(x,y,w,h){const data=new Uint8Array(w*h*4);data[3]=255;data[((h-2)*w+1)*4+3]=255;return {data}}}}}}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/idle-v1.js'),'utf8'),{window:root});
 const api=root.IlhamaIdleV1,ref={};
 for(const [dir,code] of Object.entries({down:'S',downRight:'SE',right:'L',upRight:'NE',up:'N',upLeft:'NO',left:'O',downLeft:'SO'})){
  const first='/assets/humanos-corrigidos/humanoM/caminhada/'+code+'/00.webp';
  assert.equal(urls.filter(x=>x===first).length,1);
  assert.ok(urls.includes('/assets/humanos-corrigidos/humanoF/parado/'+code+'/00.webp'));
  const idle=api.frame('male',dir,ref,'parado',0),walk=api.frame('male',dir,ref,'caminhada',0);
  assert.ok(idle);assert.equal(idle,walk);
  assert.ok(api.frame('male',dir,ref,'caminhada',1));
 }
 assert.ok(!urls.some(x=>x.includes('humanoM/parado/')));
});
