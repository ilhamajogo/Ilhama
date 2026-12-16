'use strict';
const B=require('./bag-capacity');
const catalog=Object.assign(Object.create(null),{"cloth_head":{"slot":"head","name":"Capuz de tecido","cost":{"fiber":4},"xp":12},"cloth_shirt":{"slot":"shirt","name":"Camisa de tecido","cost":{"fiber":5},"xp":15},"cloth_pants":{"slot":"pants","name":"Calça de tecido","cost":{"fiber":6},"xp":18},"cloth_boots":{"slot":"boots","name":"Botas de tecido","cost":{"fiber":4},"xp":12},"cloth_bag":{"slot":"back","name":"Bolsa de tecido","cost":{"fiber":8},"xp":24,"capacity":B.tiers.cloth_bag}});
const slots=Object.freeze(['head','shirt','pants','boots','back']);
function readRows(rows){const gear={};for(const row of rows||[]){const d=Object.hasOwn(catalog,row.item_id)?catalog[row.item_id]:null;if(d&&row.slot_type==='equipment'&&row.quantity===1)gear[d.slot]=row.item_id;}return gear;}
function snapshot(p){const out={};for(const slot of slots){const id=p.gear?.[slot];if(typeof id==='string'&&Object.hasOwn(catalog,id)&&catalog[id].slot===slot)out[slot]=id;}return out;}
function wear(p,id){if(typeof id!=='string'||!Object.hasOwn(catalog,id))return 'Roupa inválida.';const d=catalog[id],gear=snapshot(p);if(gear[d.slot])return 'Retire a peça atual primeiro.';if(!Number.isInteger(p.bag?.[id])||p.bag[id]<1)return 'Peça indisponível na bolsa.';if(--p.bag[id]===0)delete p.bag[id];gear[d.slot]=id;p.gear=gear;return d.name+' equipada.';}
function remove(p,slot){if(!slots.includes(slot))return 'Slot inválido.';const gear=snapshot(p),id=gear[slot];if(!id)return 'Slot vazio.';const next=B.simulate(p.bag,{}, {[id]:1});if(!next||B.used(next)>(slot==='back'?B.base:Math.max(B.capacity(p),B.used(p.bag))))return 'Sem espaço para guardar este equipamento.';p.bag[id]=(p.bag[id]||0)+1;delete gear[slot];p.gear=gear;return catalog[id].name+' guardada na bolsa.';}
// Retired item is discarded on login; normal inventory save also removes old rows.
function cleanRetired(p){if(p.bag)delete p.bag.cloth_gloves;if(p.gear)delete p.gear.gloves;return p;}
const helmetId=id=>typeof id==='string'&&/^[a-z][a-z0-9_]{0,42}_head$/.test(id);
function registerHelmet(id,name){if(!helmetId(id)||typeof name!=='string'||!name.trim()||name.trim().length>80)throw Error('Código deve terminar em _head; nome obrigatório.');if(Object.hasOwn(catalog,id))return catalog[id];return catalog[id]=Object.freeze({slot:'head',name:name.trim(),draft:true});}
module.exports={catalog,slots,readRows,snapshot,wear,remove,cleanRetired,registerHelmet,helmetId};
