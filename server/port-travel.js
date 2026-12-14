'use strict';
const Base=require('../public/grande-map'),Editor=require('../public/grande-editor'),G=require('./world'),Focus=require('./focus'),Loot=require('./loot'),Lifecycle=require('./player-lifecycle'),{steer}=require('./local-steering');
function create(snapshot=null,revision=0,previous=null){
 const map=Editor.create(Base,snapshot),issues=map.checkMap();
 if(issues.length)throw Error('Porto: '+issues[0]);
 const occupied=new Set(map.decor.filter(o=>!o.z).flatMap(o=>Base.footprint(o)).map(o=>G.key(o.x,o.y))),dry=new Set([...map.dock,...map.landing].map(o=>G.key(o.x,o.y)));
 // Boats occupy water, but their landing cells remain available for walking.
 const hull=new Set();for(const o of map.decor.filter(o=>['port_merchant_02','port_merchant_03','port_merchant_south','departure_ship'].includes(o.id))){const half=Math.max(1,Math.floor((o.w||3)/2));for(let x=o.x-half;x<=o.x+half;x++)for(let y=o.y-Math.max(1,Math.floor((o.h||3)/2));y<=o.y;y++)hull.add(G.key(x,y));}
 const water=(x,y)=>map.valid(x,y)&&map.tiles[y*map.SECTOR+x]==='water'&&!dry.has(G.key(x,y))&&!hull.has(G.key(x,y))&&!occupied.has(G.key(x,y));
 const world={resourceRegion:true,map,water,occupied,...G.mapNaturalResources(map.decor,previous?.world),animals:new Map(),buildings:previous?.world.buildings||new Map(),drops:previous?.world.drops||new Map(),loot:new Map(),npc:null,captain:null};
 function position(p){const v=p.skills?.portTravel;if(v?.location==='porto'&&map.walkable(v.x,v.y))return {x:v.x,y:v.y};return {...map.spawn};}
 function arrive(p){p.skills??={};const v=position(p);p.skills.portTravel={location:'porto',...v};return v;}
 function step(p,t,now=Date.now()){
  const from=position(p);
  if(!t||!Number.isInteger(t.x)||!Number.isInteger(t.y)||!map.canStep(from,t))return {error:'Caminho bloqueado.',position:from};
  if(now<(p.portNextMove||0))return {error:'Aguarde o passo.',position:from};
  const moveMs=from.x!==t.x&&from.y!==t.y?425:300;p.portNextMove=now+moveMs;p.portMoveMs=moveMs;
  p.skills.portTravel={location:'porto',x:t.x,y:t.y};return {ok:true,position:{x:t.x,y:t.y},moveMs};
 }
 function atPosition(p,fn){const x=p.x,y=p.y;Object.assign(p,position(p));try{return fn();}finally{p.x=x;p.y=y;}}
 function respawn(p){cancel(p);atPosition(p,()=>Lifecycle.respawn(world,p,map.spawn));p.skills.portTravel={location:'porto',...map.spawn};p.portNextMove=0;p.portMoveMs=300;return p;}
 function status(p,now=Date.now()){return atPosition(p,()=>Focus.status(world,p,now));}
 function cancel(p){p.portRoute=[];p.portIntent=null;Focus.stop(p);return G.cancelInteraction(world,p);}
 function select(p,t,now=Date.now()){if(!map.valid(t?.x,t?.y)||p.hp<=0)return {error:'Alvo inválido.'};cancel(p);return atPosition(p,()=>{const k=G.key(t.x,t.y),node=world.trees.get(k)||world.resources.get(k);if(node||world.animals.has(k)||Loot.at(world,t.x,t.y,now,t.lootId)||world.drops.has(k)||G.activeFire(world,t,now)||water(t.x,t.y)){if(node&&node.ready>now)return {error:'Recurso ainda em recuperação.'};if(!Focus.select(world,p,t,now))return {error:'Aproxime-se do recurso.'};const warning=Focus.selectionWarning(world,p,now);if(warning){Focus.stopApproach(p);return {error:warning};}const selected=Focus.status(world,p,now).selected;if(!selected?.inRange&&!p.approach)return {error:selected?.kind==='water'?'Não há margem acessível para este ponto de pesca.':'Não há caminho até o alvo.'};return {selected:true};}p.portRoute=map.path(position(p),t);return {walking:true};});}
 function confirm(p,now=Date.now()){if(p.pendingAction||p.hp<=0)return {error:'Aguarde a ação terminar.'};p.portIntent=null;p.portRoute=[];return atPosition(p,()=>{const warning=Focus.selectionWarning(world,p,now);if(warning){Focus.stopApproach(p);return {error:warning};}const t=Focus.next(world,p,now,true);if(t)return G.startInteraction(world,p,t,now);if(Focus.approach(world,p,now,true))return {walking:true};return {error:'Não há caminho até o alvo.'};});}
 function tick(p,now=Date.now(),random=Math.random){if(p.hp<=0)return null;if(p.pendingAction){const done=atPosition(p,()=>G.finishInteraction(world,p,now,random));if(done){if(done.effect?.kind!=='attack'||done.blocked||p.focusMode!=='auto')Focus.stop(p);return {...done,finished:true};}return null;}if(now<(p.portNextMove||0))return null;if(p.portIntent&&p.portIntent.until<=now)p.portIntent=null;const before=atPosition(p,()=>Focus.advance(world,p,now));if(before.state==='arrived'&&before.queued)return atPosition(p,()=>G.startInteraction(world,p,before.target,now));if(before.state==='blocked'){Focus.stop(p);return {error:'Caminho bloqueado.'};}const route=p.approach?p.route:p.portRoute;const t=p.portIntent?steer(position(p),p.portIntent.dir,(a,b)=>map.canStep(a,b)):route?.[0];if(!t){const next=atPosition(p,()=>Focus.next(world,p,now));if(next)return atPosition(p,()=>G.startInteraction(world,p,next,now));return before.state==='arrived'||before.state==='lost'?{changed:true}:null;}const result=step(p,t,now);if(result.ok){if(!p.portIntent)route.shift();return {changed:true};}if(!p.portIntent){Focus.stop(p);p.portRoute=[];return {error:'Caminho bloqueado.'};}return null;}
 function groundPlayers(ps){return [...ps].map(p=>({...p,...position(p)}));}
 function drop(p,req,now=Date.now()){return atPosition(p,()=>G.dropItem(world,p,req?.item,req?.quantity,now));}
 function place(p,req,ps,now=Date.now()){return atPosition(p,()=>G.placeItem(world,p,req?.item,req,groundPlayers(ps),now));}
 function edit(p,req,ps,now=Date.now()){return atPosition(p,()=>G.editBuilding(world,p,req,groundPlayers(ps),now));}
 function cook(p,req,now=Date.now()){return atPosition(p,()=>{const r=G.startCooking(world,p,{...req,repeat:true},now);if(r.action){Focus.stop(p);p.portIntent=null;p.portRoute=[];}return r;});}
 function view(now=Date.now()){G.expireDrops(world,now);G.expireFires(world,now);Loot.expire(world,now);return {...G.naturalResourceView(world,now),animals:[...world.animals.values()].filter(a=>a.ready<=now).map(a=>G.animalView(a,now)),loot:[...world.loot.values()].map(c=>Loot.visible(c,now)),drops:[...world.drops.values()].map(({id,x,y,item,quantity,expiresAt})=>({id,x,y,item,quantity,remainingMs:Math.max(0,expiresAt-now)})),buildings:[...world.buildings.values()].map(({id,x,y,kind,material,expiresAt,owner_id,rotation})=>({id,x,y,kind,material,ownerId:owner_id,rotation:rotation||0,remainingMs:Math.max(0,expiresAt-now)}))};}
 return {map,world,atPosition,respawn,drop,place,edit,cook,revision:Number(revision)||0,position,arrive,step,status,cancel,select,confirm,tick,view,snapshot:()=>map.snapshot()};
}
const arrived=p=>p?.skills?.portTravel?.location==='porto';
module.exports={create,arrived};
