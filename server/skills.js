'use strict';
// Skill XP is persisted in the existing player.skills object. Legacy counters remain intact.
const threshold=level=>5*(level-1)*level;
const max=threshold(100);
const catalog=Object.freeze([
 {id:'cutting',name:'Lenhador',key:'cuttingXp',active:true,benefit:'Desbloqueia espécies de madeira.'},
 {id:'fishing',name:'Pescaria',key:'fishingXp',active:true,benefit:'Aumenta a chance de captura; novas espécies em preparo.'},
 {id:'mining',name:'Minerador',key:'miningXp',legacy:'mining',rate:4,active:true,benefit:'Treino ao recolher pedras e minerar rochas; minérios avançados em preparo.'},
 {id:'gathering',name:'Coleta',key:'gatheringXp',legacy:'gathering',rate:4,active:true,benefit:'Treino ao coletar recursos naturais.'},
 {id:'melee',name:'Mãos livres (Soco)',key:'meleeXp',legacy:'melee',rate:2,active:true,benefit:'Treino com socos ou ferramentas usadas em combate.'},
 {id:'sword',name:'Ataque com espada',key:'swordXp',active:true,benefit:'Treino com espadas; bônus de dano em preparo.'},
 {id:'ranged',name:'Ataque à distância',key:'rangedXp',legacy:'aim',rate:2,active:true,benefit:'Treino ao usar o arco.'},
 {id:'shield',name:'Defesa com escudo',key:'shieldXp',active:true,benefit:'Treino ao bloquear dano com escudo.'},
 {id:'crafting',name:'Fabricação',key:'craftingXp',active:true,benefit:'Treino ao fabricar itens.'},
 {id:'cooking',name:'Culinária',key:'cookingXp',active:true,benefit:'Treino ao preparar alimentos.'},
 {id:'building',name:'Construção',key:'buildingXp',legacy:'building',rate:12,active:true,benefit:'Treino ao construir estruturas.'},
 {id:'smithing',name:'Forja',key:'smithingXp',legacy:'smithing',rate:4,active:false,benefit:'Trabalho com metais.'},
 {id:'farming',name:'Agricultura',key:'farmingXp',active:false,benefit:'Cultivos e colheitas.'},
 {id:'taming',name:'Domesticação',key:'tamingXp',legacy:'taming',rate:4,active:false,benefit:'Cuidados com animais.'}
]);
const lookup=Object.fromEntries(catalog.map(d=>[d.id,d]));
function number(n){n=Number(n);return Number.isFinite(n)?Math.max(0,Math.min(max,Math.floor(n))):0;}
function total(p,d){const s=p.skills||{};return Object.hasOwn(s,d.key)?number(s[d.key]):number(number(s[d.legacy])*(d.rate||1));}
function progress(xp){xp=number(xp);let level=1;while(level<100&&xp>=threshold(level+1))level++;return {level,xp,progress:xp-threshold(level),needed:level===100?0:threshold(level+1)-threshold(level)};}
function status(p,id){const d=lookup[id];return d?progress(total(p,d)):null;}
function gain(p,id,n){const d=lookup[id];if(!d||!Number.isFinite(n)||n<=0)return status(p,id);p.skills??={};p.skills[d.key]=number(total(p,d)+Math.floor(n));return status(p,id);}
function snapshot(p){return catalog.map(({id,name,active,benefit})=>({id,name,active,benefit,...status(p,id)}));}
module.exports={catalog,threshold,status,gain,snapshot};
