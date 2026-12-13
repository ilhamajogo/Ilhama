'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),G=require('./world'),F=require('./focus'),Port=require('./port-travel');
function scenario(w,start,limit){
 for(let y=0;y<limit;y++)for(let x=0;x<limit;x++){
  const t={x,y};if(!G.regionWater(w,x,y)||G.fishingReach(w,start,t)||G.dist(start,t)<6)continue;
  const p={...start,id:'test',hp:100,bag:{fishing_rod:1,worm:2},route:[]};
  if(F.select(w,p,t,100)&&p.approach?.queued&&p.route.length)return {p,t};
 }throw Error('No reachable fishing shore');
}
test('distant water queues a dry route and fishing begins only at a valid bank',()=>{
 const w=G.makeWorld(),{p,t}=scenario(w,G.SPAWN,G.SIZE);
 assert.equal(F.next(w,p,100,true),null);
 assert.equal(F.advance(w,p,100).state,'walking');
 assert.ok(p.route.every(q=>G.walkable(w,q.x,q.y)));
 while(p.route.length&&!G.fishingReach(w,p,t))Object.assign(p,p.route.shift());
 assert.ok(G.fishingReach(w,p,t));const a=F.advance(w,p,100);
 assert.equal(a.state,'arrived');assert.equal(a.queued,true);assert.deepEqual(a.target,t);
 assert.equal(G.startInteraction(w,p,a.target,100).action.kind,'fish');
});
test('missing fishing tools never start an automatic walk',()=>{
 const w=G.makeWorld(),{p,t}=scenario(w,G.SPAWN,G.SIZE);F.stop(p);p.bag={};delete p.tools;
 assert.ok(F.select(w,p,t,100));assert.equal(p.route.length,0);assert.ok(F.selectionWarning(w,p,100));
});
test('manual cancellation clears queued fishing',()=>{
 const w=G.makeWorld(),{p}=scenario(w,G.SPAWN,G.SIZE);F.stop(p);assert.equal(p.route.length,0);assert.equal(F.advance(w,p,100).state,'idle');
});
test('port uses the same dry bank approach without changing island coordinates',()=>{
 const port=Port.create(),start=port.map.spawn,{t}=scenario(port.world,start,port.map.SECTOR);
 const p={id:'port',x:20,y:29,hp:100,skills:{portTravel:{location:'porto',...start}},bag:{fishing_rod:1,worm:2},route:[]};
 assert.ok(port.select(p,t,100).selected);assert.ok(p.approach.queued);let now=100;
 for(let i=0;i<300&&!p.pendingAction;i++){port.tick(p,now);now+=500;}
 assert.equal(p.pendingAction?.kind,'fish');assert.equal(p.x,20);assert.equal(p.y,29);
 assert.ok(G.fishingReach(port.world,port.position(p),t));
});
