'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{floorLayout}=require('../public/grande-port-art');
const layout=(rows,covered)=>floorLayout(rows.join('').split('').map(c=>({s:'cobble',g:'forest',w:'water',r:'rock'}[c])),rows.length,covered);
const at=(cells,x,y)=>cells.find(p=>p.x===x&&p.y===y);
test('isolated stone floor has four rounded outer corners',()=>{const a=layout(['ggg','gsg','ggg']);assert.equal(a.length,1);assert.ok(Object.values(a[0].round).every(Boolean));assert.equal(a[0].under,'forest');});
test('connected paving has no seams and no rounded internal corners',()=>{const a=layout(['ssg','ssg','ggg']);const p=at(a,0,0);assert.equal(p.border.e,false);assert.equal(p.border.s,false);assert.equal(p.round.se,false);});
test('L-shaped paths automatically round inner junctions and trim adjoining borders',()=>{const a=layout(['sgg','ssg','ggg']);assert.deepEqual(at(a,1,0).patches,['sw']);assert.equal(at(a,0,0).trim.e[1],true);assert.equal(at(a,1,1).trim.n[0],true);});
test('diagonally touching tiles stay independent, no extension over water or dock',()=>{const a=layout(['sgg','gsg','ggg']);assert.equal(a.length,2);assert.ok(a.every(p=>!p.patches));assert.equal(at(layout(['swg','ssg','ggg']),1,0),undefined);assert.equal(at(layout(['sgg','ssg','ggg'],new Set(['1,0'])),1,0),undefined);});
test('visual topology is derived without rewriting terrain data',()=>{const tiles=['forest','cobble','forest','cobble','cobble','forest','forest','forest','forest'],original=[...tiles];floorLayout(tiles,3);assert.deepEqual(tiles,original);});
