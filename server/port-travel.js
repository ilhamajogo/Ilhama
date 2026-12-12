'use strict';
const Base=require('../public/grande-map'),Editor=require('../public/grande-editor'),G=require('./world'),Focus=require('./focus');
function create(snapshot=null,revision=0,previous=null){
 const map=Editor.create(Base,snapshot),issues=map.checkMap();
 if(issues.length)throw Error('Porto: '+issues[0]);
 const world={resourceRegion:true,map,...G.mapNaturalResources(map.decor,previous?.world),animals:new Map(),buildings:new Map(),drops:new Map(),loot:new Map(),npc:null,captain:null};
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
 function status(p,now=Date.now()){return atPosition(p,()=>Focus.status(world,p,now));}
 function cancel(p){p.portRoute=[];p.portIntent=null;Focus.stop(p);return G.cancelInteraction(world,p);}
 function select(p,t,now=Date.now()){if(!map.valid(t?.x,t?.y)||p.hp<=0)return {error:'Alvo inválido.'};cancel(p);return atPosition(p,()=>{const k=G.key(t.x,t.y),node=world.trees.get(k)||world.resources.get(k);if(node){if(node.ready>now)return {error:'Recurso ainda em recuperação.'};if(!Focus.select(world,p,t,now))return {error:'Aproxime-se do recurso.'};const warning=Focus.selectionWarning(world,p,now);if(warning){Focus.stopApproach(p);return {error:warning};}if(!status(p,now).selected?.inRange&&!p.approach)return {error:'Não há caminho até o alvo.'};return {selected:true};}p.portRoute=map.path(position(p),t);return {walking:true};});}
 function confirm(p,now=Date.now()){if(p.pendingAction||p.hp<=0)return {error:'Aguarde a ação terminar.'};p.portIntent=null;p.portRoute=[];return atPosition(p,()=>{const warning=Focus.selectionWarning(world,p,now);if(warning){Focus.stopApproach(p);return {error:warning};}const t=Focus.next(world,p,now,true);if(t)return G.startInteraction(world,p,t,now);if(Focus.approach(world,p,now,true))return {walking:true};return {error:'Não há caminho até o alvo.'};});}
 function tick(p,now=Date.now(),random=Math.random){if(p.hp<=0)return null;if(p.pendingAction){const done=atPosition(p,()=>G.finishInteraction(world,p,now,random));if(done){Focus.stop(p);return done;}return null;}if(now<(p.portNextMove||0))return null;if(p.portIntent&&p.portIntent.until<=now)p.portIntent=null;const before=atPosition(p,()=>Focus.advance(world,p,now));if(before.state==='arrived'&&before.queued)return atPosition(p,()=>G.startInteraction(world,p,before.target,now));if(before.state==='blocked'){Focus.stop(p);return {error:'Caminho bloqueado.'};}const route=p.approach?p.route:p.portRoute;const t=p.portIntent?G.stepTarget(position(p),p.portIntent.dir):route?.[0];if(!t)return before.state==='arrived'||before.state==='lost'?{changed:true}:null;const result=step(p,t,now);if(result.ok){if(!p.portIntent)route.shift();return {changed:true};}if(!p.portIntent){Focus.stop(p);p.portRoute=[];return {error:'Caminho bloqueado.'};}return null;}
 return {map,world,revision:Number(revision)||0,position,arrive,step,status,cancel,select,confirm,tick,view:now=>G.naturalResourceView(world,now),snapshot:()=>map.snapshot()};
}
const arrived=p=>p?.skills?.portTravel?.location==='porto';
module.exports={create,arrived};
