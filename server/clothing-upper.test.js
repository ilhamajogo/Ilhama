'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),U=require('../public/clothing-upper');
function im(){return {w:192,h:128,p:new Uint8ClampedArray(192*128*4)};}
function set(a,j,x,y,col){a.p.set(col,(y*a.w+j*96+x)*4);}
function rect(a,j,l,t,r,b,col){for(let y=t;y<b;y++)for(let x=l;x<r;x++)set(a,j,x,y,col);}
function alpha(a,j,x,y){return a.p[(y*a.w+j*96+x)*4+3];}
const cloth=[133,98,68,255],skin=[255,0,0,255],hair=[0,255,0,255],body=[120,80,40,255];
test('hood repairs outer rim but preserves opening, skin and empty background',()=>{const g=im(),b=im(),m=im();rect(g,0,30,10,35,40,cloth);rect(g,0,60,10,65,40,cloth);rect(g,0,30,10,65,20,cloth);for(const [x,y,col] of [[29,32,hair],[35,32,hair],[65,32,skin],[65,34,hair]]){set(b,0,x,y,body);set(m,0,x,y,col);}const out=U.rimHood(g,b,m,0,'down',[30,10,65,40]);assert.equal(alpha(out,0,29,32),255);assert.equal(alpha(out,0,35,32),0);assert.equal(alpha(out,0,65,32),0);assert.equal(alpha(out,0,65,34),255);assert.equal(alpha(out,0,29,33),0);assert.equal(alpha(g,0,29,32),0);});
test('profile face and other frames remain intact',()=>{const g=im(),b=im(),m=im();rect(g,0,40,10,65,40,cloth);set(b,0,39,30,body);set(m,0,39,30,hair);assert.equal(alpha(U.rimHood(g,b,m,0,'left',[40,10,65,40]),0,39,30),0);assert.equal(alpha(U.rimHood(g,b,m,0,'up',[40,10,65,40]),1,39,30),0);});
test('canvas failure falls back safely',()=>{assert.equal(U.prepare('male','idle','down',2,null,null,null,null,()=>{throw Error('canvas');}),null);});
