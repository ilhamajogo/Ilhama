'use strict';
// Only the authoritative future fifth main mission may assign a vocation.
// No public selection endpoint until the city, sanctuary and quest exist.
const catalog=Object.freeze({warrior:'Guerreiro',archer:'Arqueiro',mage:'Mago',healer:'Curandeiro'});
function current(p){const id=p?.skills?.vocation;return typeof id==='string'&&Object.hasOwn(catalog,id)?id:null;}
function label(p){return catalog[current(p)]||'Sem vocação';}
const trainingRate=p=>current(p)?1:.25;
module.exports={catalog,current,label,trainingRate};
