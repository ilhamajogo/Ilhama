'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),sharp=require('sharp'),W=require('../public/wood-gear');
const dirs=['S','SE','L','NE','N','NO','O','SO'],views=['down','downRight','right','upRight','up','upLeft','left','downLeft'];
test('64 new approved bow frames retain normalized body canvas and independent session',async()=>{
 const root=path.join(__dirname,'../public/assets/humanos-corrigidos');
 for(const body of ['humanoM','humanoF']){
 const dest=path.join(root,body),m=JSON.parse(fs.readFileSync(path.join(dest,'manifest.json')));assert.equal(m.frames,176);assert.equal(m.sessions.ataque_arco,4);assert.equal(m.bowGitBlob,body==='humanoF'?'5633a590dab704ace29439aa16eabae0e02e0bc3':'7d3ceae5fe5aa6bc7d530d9bba7ca7059802137f');if(body==='humanoF'){assert.equal(m.bowSource,'sprites/itens/file_00000000a4b8820ea55c13deae6327a5.png');assert.equal(m.bowSheetGitBlob,'5633a590dab704ace29439aa16eabae0e02e0bc3');}assert.equal(m.sessions.ataques,3);
 for(const dir of dirs)for(let i=0;i<4;i++){const im=sharp(path.join(dest,'ataque_arco',dir,'0'+i+'.webp')),a=await im.metadata();assert.equal(a.width,512);assert.equal(a.height,640);assert.ok(a.hasAlpha);}
 }
});
test('bow-only animation uses four ordered frames and never replaces sword poses',()=>{
 const root={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/idle-v1.js'),'utf8'),{window:root});const I=root.IlhamaIdleV1;
 assert.equal(I.activitySession('attack','wood_bow'),'ataque_arco');assert.equal(I.activitySession('attack','wood_sword'),'ataques');assert.equal(I.activitySession('attack',null),'ataques');assert.equal(I.activitySession('chop','wood_bow'),'uso_ferramentas');
 assert.deepEqual([0,195,390,585,780,900].map(t=>I.bowFrame(t,780)),[0,1,2,3,3,3]);
 for(const body of ['male','female'])for(const d of views)for(let i=0;i<4;i++){const p=W.bowPosePlan(body,d,'ataque_arco',i);assert.ok(p.anchor.every(v=>v>=0&&v<=1));assert.ok(p.grip.every(v=>v>=0&&v<=1));}
});

test('female bow source is the new approved transparent 32-frame sheet',async()=>{const crypto=require('node:crypto'),raw=fs.readFileSync(path.join(__dirname,'..','sprites/itens/file_00000000a4b8820ea55c13deae6327a5.png')),meta=await sharp(raw).metadata();assert.equal(crypto.createHash('sha1').update('blob '+raw.length).update(Buffer.from([0])).update(raw).digest('hex'),'5633a590dab704ace29439aa16eabae0e02e0bc3');assert.equal(meta.width,1037);assert.equal(meta.height,1517);assert.ok(meta.hasAlpha);});
