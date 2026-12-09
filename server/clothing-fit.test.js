'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../public/characters-v020');
test('female frontal tunic expands around waist to reduce shoulder gaps',()=>{assert.deepEqual(C.layerDestination('female','idle','down','shirt',0,0,96,128),[-5,-8,106,141]);});
test('female frontal trousers narrow symmetrically without changing foot height',()=>{assert.deepEqual(C.layerDestination('female','idle','down','pants',0,0,96,128),[3,0,90,128]);});
test('other pieces, models, directions, animations and fallback art stay unchanged',()=>{const original=[10,20,60,80];for(const body of ['male','female'])for(const action of Object.keys(C.counts))for(const dir of C.dirs)for(const slot of ['head','shirt','pants','gloves','boots']){if(body==='female'&&action==='idle'&&dir==='down'&&['shirt','pants'].includes(slot))continue;assert.deepEqual(C.layerDestination(body,action,dir,slot,...original),original);}assert.deepEqual(C.layerDestination('female','idle','down','shirt',...original,false),original);});
test('fit scales with the portrait and map dimensions',()=>{assert.deepEqual(C.layerDestination('female','idle','down','shirt',20,30,48,64),[18,26,53,70]);});
