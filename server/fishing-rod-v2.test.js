'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),A=require('../public/attachments');
test('eight sprites retain existing hand pivot and exact tip for all rotations',()=>{
 const dirs=['down','downRight','right','upRight','up','upLeft','left','downLeft'];
 const cells=new Set();
 for(const dir of dirs)for(const angle of [-2,-.5,0,.7,2]){
  const old=A.plan('male','right','use',1,48,123,128,{main:'fishing_rod',rodAngle:angle})[0];
  const item=A.directionalRod(old,dir);assert.ok(item);cells.add(item.crop.join(','));
  assert.equal(item.x,old.x);assert.equal(item.y,old.y);assert.equal(item.behind,dir.startsWith('up'));
  const want=A.rodTip(old),got=A.rodTip(item);assert.ok(Math.abs(want.x-got.x)<1e-8&&Math.abs(want.y-got.y)<1e-8);
  assert.ok(item.grip.every((v,i)=>v>=0&&v<item.crop[i+2]));assert.ok(item.tip.every((v,i)=>v>=0&&v<item.crop[i+2]));
 }
 assert.equal(cells.size,8);
});
