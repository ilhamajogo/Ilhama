'use strict';
const V=require('./vocations');
const threshold=level=>5*(level-1)*level,max=threshold(100);
const catalog=Object.freeze([
 {id:'sword',name:'Nível espada',key:'swordXp',active:true,benefit:'Treino com espadas.'},
 {id:'shield',name:'Nível escudo',key:'shieldXp',active:true,benefit:'Treino ao bloquear dano.'},
 {id:'ranged',name:'Nível distância',key:'rangedXp',legacy:'aim',rate:2,active:true,benefit:'Treino com arco.'},
 {id:'magic',name:'Nível magia',key:'magicXp',active:false,benefit:'Magias e consumo de mana em preparo.'},
 {id:'fishing',name:'Nível pescaria',key:'fishingXp',active:true,benefit:'Aumenta a chance de captura.'},
 {id:'gathering',name:'Nível coleta',key:'collectionXp',active:true,benefit:'Coleta natural, corte de árvores e requisitos de madeira.'},
 {id:'mining',name:'Nível mineração',key:'miningXp',legacy:'mining',rate:4,active:true,benefit:'Treino ao recolher pedras e minerar rochas.'}
]);
// Retain historical data and compatibility with older callers; only seven public skills.
const hidden=[
 {id:'melee',key:'meleeXp',legacy:'melee',rate:2},{id:'crafting',key:'craftingXp'},{id:'cooking',key:'cookingXp'},
 {id:'building',key:'buildingXp',legacy:'building',rate:12},{id:'smithing',key:'smithingXp',legacy:'smithing',rate:4},
 {id:'farming',key:'farmingXp'},{id:'taming',key:'tamingXp',legacy:'taming',rate:4}
];
const lookup=Object.fromEntries([...catalog,...hidden].map(d=>[d.id,d]));lookup.cutting=lookup.gathering;
const visible=new Set(catalog.map(d=>d.id));
function number(n){n=Number(n);return Number.isFinite(n)?Math.max(0,Math.min(max,Math.round(n*4)/4)):0;}
function total(p,d){const s=p.skills||{};if(Object.hasOwn(s,d.key))return number(s[d.key]);if(d.id==='gathering'){const old=Object.hasOwn(s,'gatheringXp')?number(s.gatheringXp):number(number(s.gathering)*4);return number(old+number(s.cuttingXp));}return number(number(s[d.legacy])*(d.rate||1));}
function progress(xp){xp=number(xp);let level=1;while(level<100&&xp>=threshold(level+1))level++;return {level,xp,progress:xp-threshold(level),needed:level===100?0:threshold(level+1)-threshold(level)};}
function status(p,id){const d=lookup[id];return d?progress(total(p,d)):null;}
function gain(p,id,n){const d=lookup[id];if(!d||!Number.isFinite(n)||n<=0||d.id==='magic'||d.id==='building')return status(p,id);p.skills??={};const rate=visible.has(d.id)?V.trainingRate(p):1;p.skills[d.key]=number(total(p,d)+Math.floor(n)*rate);return status(p,id);}
function snapshot(p){return catalog.map(({id,name,active,benefit})=>({id,name,active,benefit,...status(p,id)}));}
module.exports={catalog,threshold,status,gain,snapshot};
