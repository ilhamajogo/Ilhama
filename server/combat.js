'use strict';const Tools=require('./tools');
// Tutorial game balance. Future equipment definitions remain inactive until implemented.
const equipment=Object.freeze({axe:Object.freeze({damage:3}),pickaxe:Object.freeze({damage:3})});
function equipped(p){return Object.hasOwn(equipment,p.equipped)&&Tools.has(p,p.equipped)?p.equipped:null;}
function damage(p){return equipment[equipped(p)]?.damage||1;}
function allowed(id){return Object.hasOwn(equipment,id);}
module.exports={equipment,equipped,damage,allowed};