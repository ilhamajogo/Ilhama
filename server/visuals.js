'use strict';
const V=require('../public/visuals');
function read(p,cat=V.catalog){const raw=p?.skills?.visuals;const owned=Array.isArray(raw?.owned)?[...new Set(raw.owned.filter(id=>typeof id==='string'&&id.length<=96))]:[];return {owned,equipped:V.active(owned,raw?.equipped,cat)};}
function selected(p,cat=V.catalog){return read(p,cat).equipped;}
function view(p,cat=V.catalog){const v=read(p,cat);return {equipped:v.equipped,collection:v.owned.filter(id=>V.entry(id,cat)).map(id=>{const d=V.entry(id,cat);return {id,name:d.name,slot:d.slot,icon:d.icon||null};})};}
function select(p,req,cat=V.catalog){if(!req||!V.slots.includes(req.slot)||!(req.id===null||typeof req.id==='string'))return {error:'Visual inválido.'};const v=read(p,cat);if(req.id!==null&&(!v.owned.includes(req.id)||V.entry(req.id,cat)?.slot!==req.slot))return {error:'Este visual não está disponível na sua coleção.'};v.equipped[req.slot]=req.id;p.skills??={};p.skills.visuals=v;return {ok:true,visuals:v.equipped};}
// Trusted server-side grant for future fulfillment; never exposed as a socket event.
function grant(p,id,cat=V.catalog){if(!V.entry(id,cat))return false;const v=read(p,cat);if(v.owned.includes(id))return false;v.owned.push(id);p.skills??={};p.skills.visuals=v;return true;}
module.exports={read,selected,view,select,grant};
