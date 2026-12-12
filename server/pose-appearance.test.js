'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),A=require('../public/pose-appearance');
test('all eight directions map to existing official hair views',()=>{assert.deepEqual(A.directions.map(A.sourceDirection),['down','left','left','up','up','up','right','right']);assert.equal(A.styles.length,5);assert.equal(A.colors.length,3);assert.equal(A.tones.length,6);});
test('head anchor ignores isolated transparent and opaque noise',()=>{const w=192,h=256,p=new Uint8ClampedArray(w*h*4);p[3]=255;for(let y=24;y<67;y++)for(let x=70;x<121;x++)p[(y*w+x)*4+3]=255;for(let y=70;y<246;y++)for(let x=50;x<141;x++)p[(y*w+x)*4+3]=255;assert.deepEqual(A.headAnchor(p,w,h),{cx:95,top:24,span:51});assert.equal(A.headAnchor(new Uint8ClampedArray(w*h*4),w,h),null);});
test('appearance normalization preserves every selectable combination',()=>{for(const body of ['male','female'])for(const hairStyle of ['bald',...A.styles])for(const hairColor of A.colors)for(const skin of A.tones){const look={body,hairStyle,hairColor,skin};assert.deepEqual(A.normalize(look),look);}});

test('only the official equipped cloth hood selects the head overlay',()=>{assert.equal(A.headItem({head:'cloth_head'}),'cloth_head');assert.equal(A.headItem({head:'unknown'}),null);assert.equal(A.headItem({}),null);});
