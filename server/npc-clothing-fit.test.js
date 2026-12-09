'use strict';const test=require('node:test'),assert=require('node:assert/strict'),F=require('../public/npc-clothing-fit');
const im=()=>new Uint8ClampedArray(96*128*4),k=(x,y)=>(y*96+x)*4;
function rect(a,x0,y0,x1,y1,c){for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)a.set(c,k(x,y));}
function fixture(){const b=im(),m=im(),s=im();rect(b,30,38,59,82,[170,110,70,255]);rect(m,30,38,59,82,[255,0,0,255]);rect(s,36,40,55,82,[160,140,100,255]);return {b,m,s};}
test('profile back skin gets covered while forward hand and neck remain untouched',()=>{const {b,m,s}=fixture(),r=F.repair(b,m,s,'right');assert.equal(r[k(31,50)+3],255);assert.equal(r[k(31,70)+3],255);assert.equal(r[k(58,75)+3],0);assert.equal(r[k(40,38)+3],0);assert.equal(r[k(29,50)+3],0);assert.equal(s[k(31,50)+3],0);assert.deepEqual([...r.slice(k(40,50),k(40,50)+4)],[160,140,100,255]);});
test('mirrored profile and rear shoulder preserve existing texture',()=>{const {b,m,s}=fixture();assert.equal(F.repair(b,m,s,'left')[k(58,70)+3],255);assert.equal(F.repair(b,m,s,'up')[k(31,50)+3],255);assert.equal(F.repair(b,m,s,'up')[k(31,75)+3],0);});
test('hair, empty terrain and non-skin pixels never filled',()=>{const {b,m,s}=fixture();m.set([0,255,0,255],k(31,50));m.set([0,0,255,255],k(32,50));assert.equal(F.repair(b,m,s,'right')[k(31,50)+3],0);assert.equal(F.repair(b,m,s,'right')[k(32,50)+3],0);});
