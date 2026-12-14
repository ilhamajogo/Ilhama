'use strict';const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
test('both bodies use separate neutral poses in all eight directions, never a frozen stride',async()=>{
 const urls=[],root={Image:class{set src(v){urls.push(v);this.naturalWidth=512;this.naturalHeight=640;this.onload()}},document:{createElement(){return {width:0,height:0,getContext(){return {drawImage(){},getImageData(x,y,w,h){const data=new Uint8Array(w*h*4);data[3]=255;data[((h-2)*w+1)*4+3]=255;return {data}}}}}}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/idle-v1.js'),'utf8'),{window:root});
 const api=root.IlhamaIdleV1;await api.load();
 for(const body of ['male','female'])for(const [dir,code] of Object.entries({down:'S',downRight:'SE',right:'L',upRight:'NE',up:'N',upLeft:'NO',left:'O',downLeft:'SO'})){
 const prefix='/assets/humanos-corrigidos/'+(body==='male'?'humanoM':'humanoF')+'/';
 assert.equal(urls.filter(x=>x===prefix+'parado/'+code+'/00.webp?v=approved4').length,1);
 assert.equal(urls.filter(x=>x===prefix+'caminhada/'+code+'/00.webp?v=approved4').length,1);
 const idle=api.frame(body,dir,null,'parado',0),walk=api.frame(body,dir,null,'caminhada',0);
 assert.ok(idle&&walk);assert.notEqual(idle,walk);assert.equal(idle,api.frame(body,dir,null,'parado',3));
 }
 assert.ok(urls.every(x=>x.startsWith('/assets/humanos-corrigidos/')));
});
test('motion stops at target and retains diagonal facing',()=>{
 const P=require('../public/motion');for(const [dx,dy] of [[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]]){const m=P.advancePlayer(P.advancePlayer(null,{x:10,y:10},0),{x:10+dx,y:10+dy},10);assert.equal(P.playerPosition(m,m.start+m.duration+1).walking,false);if(dx&&dy)assert.equal(m.diagonal,P.joystickDirection(dx,dy));}
});
