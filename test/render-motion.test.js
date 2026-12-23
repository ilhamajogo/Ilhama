import test from 'node:test';
import assert from 'node:assert/strict';
import {motionBetween,motionAt} from '../server/map-preview.js';
import {recolorPixel} from '../server/community-art.js';
test('adjacent movement interpolates without changing authoritative positions',()=>{
 const a={area:'city',x:1,y:1},b={area:'city',x:2,y:1};const m=motionBetween(a,b,100);
 assert.deepEqual(motionAt(m,220),{x:1.5,y:1,moving:true});
 assert.deepEqual(motionAt(m,500),{x:2,y:1,moving:false});
 assert.equal(b.x,2);
});
test('teleport and map changes do not animate across the world',()=>{
 const a={area:'a',x:1,y:1},b={area:'b',x:500,y:100};
 assert.deepEqual(motionAt(motionBetween(a,b,100),100),{x:500,y:100,moving:false});
});
test('outfit recoloring preserves unrelated pixels and clamps masked pixels',()=>{
 const colors=[[200,140,100],[128,64,32],[50,100,50],[40,40,40]];
 assert.deepEqual(recolorPixel(128,128,128,0,0,0,colors),[128,128,128]);
 assert.deepEqual(recolorPixel(128,128,128,255,0,0,colors),[128,64,32]);
 assert.deepEqual(recolorPixel(255,255,255,255,255,0,colors),[255,255,199]);
});
