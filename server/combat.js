'use strict';const Tools=require('./tools');
// Tutorial game balance. Future equipment definitions remain inactive until implemented.
const equipment=Object.freeze({axe:Object.freeze({damage:3,skill:'melee'}),pickaxe:Object.freeze({damage:3,skill:'melee'}),wood_sword:Object.freeze({damage:5,skill:'sword'})});
function equipped(p){return Object.hasOwn(equipment,p.equipped)&&Tools.has(p,p.equipped)?p.equipped:null;}
function damage(p){return equipment[equipped(p)]?.damage||1;}
function skill(id){return equipment[id]?.skill||'melee';}
function allowed(id){return Object.hasOwn(equipment,id);}
module.exports={equipment,equipped,damage,allowed,skill};