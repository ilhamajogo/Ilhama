'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),base=require('../public/grande-map'),Editor=require('../public/grande-editor'),art=require('../public/ilhama-expansao-catalogo'),plan=require('../public/city-entrance-plan');
test('entrada completa é reversível e preserva o porto publicado',()=>{
 const m=Editor.create(base);m.expandSector('06/23','north','forest');const before=m.snapshot();
 const r=plan.prepare(Editor,base,m,{x:260,y:911},art);
 assert.deepEqual(m.snapshot(),before);assert.ok(r.expanded.includes('06/21'));assert.ok(r.objects>70);
 m.replace(r.snapshot);const p=(x,y)=>({x:x-m.origin.x,y:y-m.origin.y});
 for(let y=843;y<=911;y++){const q=p(260,y);assert.ok(m.walkable(q.x,q.y),'eixo '+y);}
 const river=p(250,886);assert.equal(m.walkable(river.x,river.y),false);
 assert.deepEqual(m.checkMap(),[]);assert.ok(m.path(p(260,911),p(260,855)).length);
 for(let y=920;y<960;y++)for(let x=240;x<280;x++){const q=p(x,y);assert.equal(m.tiles[q.y*m.SECTOR+q.x],before.tiles[q.y*m.SECTOR+q.x]);}
 assert.ok(m.undo());assert.deepEqual(m.snapshot(),before);
});
test('não sobrescreve uma construção existente nem aplica plano inválido',()=>{
 const m=Editor.create(base);m.expandSector('06/23','north','forest');
 m.brush([{x:260-m.origin.x,y:887-m.origin.y}],'object:port_lantern');
 const before=m.snapshot();assert.throws(()=>plan.prepare(Editor,base,m,{x:260,y:911},art),/preservar/);assert.deepEqual(m.snapshot(),before);
});
