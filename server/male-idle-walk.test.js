'use strict';const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
test('both bodies load only approved paths; both bodies use the separate approved neutral matrices',async()=>{
 const urls=[],root={Image:class{set src(v){urls.push(v);this.naturalWidth=512;this.naturalHeight=640;this.onload()}},document:{createElement(){return {width:0,height:0,getContext(){return {drawImage(){},getImageData(x,y,w,h){const data=new Uint8Array(w*h*4);data[3]=255;data[((h-2)*w+1)*4+3]=255;return {data}}}}}}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/idle-v1.js'),'utf8'),{window:root});
 const api=root.IlhamaIdleV1;await api.load();
 for(const [dir,code] of Object.entries({down:'S',downRight:'SE',right:'L',upRight:'NE',up:'N',upLeft:'NO',left:'O',downLeft:'SO'})){
 const first='/assets/humanos-corrigidos/humanoM/caminhada/'+code+'/00.webp?v=approved5';
 assert.equal(urls.filter(x=>x===first).length,1);
 assert.ok(urls.includes('/assets/humanos-corrigidos/humanoF/parado/'+code+'/00.webp?v=female-idle-1c3d6776dd49-size1'));
 assert.ok(urls.includes('/assets/humanos-corrigidos/humanoM/parado/'+code+'/00.webp?v=approved5'));assert.ok(api.frame('male',dir,null,'parado',0));assert.notEqual(api.frame('male',dir,null,'parado',0),api.frame('male',dir,null,'caminhada',0));assert.equal(api.frame('male',dir,null,'parado',3),api.frame('male',dir,null,'parado',0));
 for(let i=0;i<4;i++)assert.ok(urls.includes('/assets/humanos-corrigidos/humanoF/caminhada/'+code+'/'+String(i).padStart(2,'0')+'.webp?v=female-walk-0fefe39af44c-size1'));assert.ok(api.frame('female',dir,null,'parado',0));assert.ok(api.frame('female',dir,null,'caminhada',1));
 }
 assert.ok(urls.every(x=>x.startsWith('/assets/humanos-corrigidos/')));assert.equal(urls.filter(x=>x.includes('humanoM/parado/')).length,8);
});

test('movement ends in all directions without losing diagonal facing',()=>{const P=require('../public/motion');for(const [dx,dy] of [[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]]){const m=P.advancePlayer(P.advancePlayer(null,{x:10,y:10},0),{x:10+dx,y:10+dy},10);assert.equal(P.playerPosition(m,m.start+m.duration+1).walking,false);if(dx&&dy)assert.equal(m.diagonal,P.joystickDirection(dx,dy));}});

test('actual locomotion selector returns neutral frame zero at rest for every direction and every previous phase',()=>{const root={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/idle-v1.js'),'utf8'),{window:root});const I=root.IlhamaIdleV1,P=require('../public/motion');for(const [dx,dy] of [[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]]){const m=P.advancePlayer(P.advancePlayer(null,{x:10,y:10},0),{x:10+dx,y:10+dy},10),dir=m.diagonal||m.dir;for(const ms of [0,115,230,345,9999]){const running=I.locomotionPose(dir,true,ms);assert.equal(running.session,'caminhada');const resting=I.locomotionPose(dir,false,ms);assert.equal(resting.session,'parado');assert.equal(resting.index,0);assert.equal(resting.dir,dir);}const stopped=P.playerPosition(m,m.start+m.duration);assert.equal(stopped.walking,false);assert.equal(stopped.walkElapsed,0);assert.equal(I.locomotionPose(dir,stopped.walking,stopped.walkElapsed).session,'parado');}});
