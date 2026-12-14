'use strict';const test=require('node:test'),assert=require('node:assert/strict'),G=require('./world'),Port=require('./port-travel'),Atlas=require('./global-world'),Survival=require('./survival');
const options={tiles:()=>G.tiles,walkable:(x,y)=>G.valid(x,y),water:()=>false};
test('one atlas contains both mapped sectors with non-overlapping global coordinates and local compatibility',()=>{
 const a=Atlas.create(),island=G.makeWorld(),port=Port.create();a.attach('naufragio',island,options);a.attach('porto',port.world,{tiles:()=>port.map.tiles,walkable:port.map.walkable,water:port.world.water});
 assert.equal(a.metadata().id,'ilhama');assert.equal(a.metadata().size,1280);assert.equal(a.metadata().regions.length,2);
 const i=a.global('naufragio',{x:18,y:30}),p=a.global('porto',{x:18,y:30});
 assert.deepEqual(p,{x:258,y:950});assert.notDeepEqual(i,p);assert.equal(a.regionAt(i.x,i.y),'naufragio');assert.equal(a.regionAt(p.x,p.y),'porto');
 assert.deepEqual(a.local('porto',p),{x:18,y:30});assert.equal(a.cell(p.x,p.y).walkable,true);
 island.drops.set('18,30',{id:'a',x:18,y:30});port.world.drops.set('18,30',{id:'b',x:18,y:30});
 assert.equal(a.entityAt('drops',i.x,i.y).id,'a');assert.equal(a.entityAt('drops',p.x,p.y).id,'b');island.drops.delete('18,30');assert.equal(a.entityAt('drops',i.x,i.y),undefined);assert.equal(port.world.drops.size,1);
 const next=Port.create(port.snapshot(),1,port);a.attach('porto',next.world,{tiles:()=>next.map.tiles,walkable:next.map.walkable,water:next.world.water});assert.equal(next.world.drops.get('18,30').id,'b');
});
test('survival and respawn apply to the port without resetting tutorial position or possessions',()=>{
 const port=Port.create(),p={id:'p',socket:'s',x:20,y:29,hp:5,hunger:0,bag:{wood:3},skills:{portTravel:{location:'porto',...port.map.spawn}},route:[]};
 assert.equal(Survival.tick(p).respawn,true);port.respawn(p);assert.equal(p.hp,100);assert.equal(p.hunger,60);assert.equal(p.x,20);assert.equal(p.y,29);assert.deepEqual(port.position(p),port.map.spawn);assert.equal(p.bag.wood,3);
});
test('both regions use the same crafting and inventory rules',()=>{const a=Atlas.create(),island=G.makeWorld(),port=Port.create();a.attach('naufragio',island,options);a.attach('porto',port.world,{tiles:()=>port.map.tiles,walkable:port.map.walkable,water:port.world.water});const p=()=>({id:'p',level:3,bag:{wood:3,fiber:3},skills:{},gear:{}});const i=p(),q=p();assert.equal(G.craft(a.world('naufragio'),i,'wood_sword'),G.craft(a.world('porto'),q,'wood_sword'));assert.deepEqual(i.bag,q.bag);assert.deepEqual(i.skills,q.skills);});
