'use strict';
const Base=require('../public/grande-map'),Editor=require('../public/grande-editor');
function create(snapshot=null,revision=0){
 const map=Editor.create(Base,snapshot),issues=map.checkMap();
 if(issues.length)throw Error('Porto: '+issues[0]);
 function position(p){const v=p.skills?.portTravel;if(v?.location==='porto'&&map.walkable(v.x,v.y))return {x:v.x,y:v.y};return {...map.spawn};}
 function arrive(p){p.skills??={};const v=position(p);p.skills.portTravel={location:'porto',...v};return v;}
 function step(p,t,now=Date.now()){
  const from=position(p);
  if(!t||!Number.isInteger(t.x)||!Number.isInteger(t.y)||!map.canStep(from,t))return {error:'Caminho bloqueado.',position:from};
  if(now<(p.portNextMove||0))return {error:'Aguarde o passo.',position:from};
  const moveMs=from.x!==t.x&&from.y!==t.y?425:300;p.portNextMove=now+moveMs;p.portMoveMs=moveMs;
  p.skills.portTravel={location:'porto',x:t.x,y:t.y};return {ok:true,position:{x:t.x,y:t.y},moveMs};
 }
 return {map,revision:Number(revision)||0,position,arrive,step,snapshot:()=>map.snapshot()};
}
const arrived=p=>p?.skills?.portTravel?.location==='porto';
module.exports={create,arrived};
