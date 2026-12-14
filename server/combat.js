'use strict';const Tools=require('./tools');
const equipment=Object.freeze({axe:Object.freeze({damage:3,skill:'melee'}),pickaxe:Object.freeze({damage:3,skill:'melee'}),wood_sword:Object.freeze({damage:5,skill:'sword'}),wood_bow:Object.freeze({damage:5,skill:'ranged'})});
function equipped(p){return Object.hasOwn(equipment,p.equipped)&&Tools.has(p,p.equipped)?p.equipped:null;}
function damage(p){return equipment[equipped(p)]?.damage||1;}
function skill(id){return equipment[id]?.skill||'melee';}
function allowed(id){return Object.hasOwn(equipment,id);}
function ammo(p){return p.skills?.equippedAmmo==='wood_arrow'&&p.bag?.wood_arrow>0?'wood_arrow':null;}
function shield(p){return equipped(p)!=='wood_bow'&&p.skills?.equippedShield==='wood_shield'&&p.bag?.wood_shield>0?'wood_shield':null;}
function range(p){return equipped(p)==='wood_bow'?4:1;}
function canAttack(p){return equipped(p)!=='wood_bow'||!!ammo(p);}
function clean(p){p.skills??={};if(!ammo(p))delete p.skills.equippedAmmo;if(!shield(p))delete p.skills.equippedShield;}
function equip(p,id,items){p.skills??={};clean(p);
 if(id===null){p.equipped=null;return 'Mãos livres.';}
 if(id==='fishing_rod')return 'A vara é usada automaticamente na pescaria.';
 if(id==='wood_arrow'){if(!(p.bag?.wood_arrow>0))return 'Flechas indisponíveis.';if(ammo(p)){delete p.skills.equippedAmmo;return 'Munição guardada.';}p.skills.equippedAmmo=id;delete p.skills.equippedShield;return 'Flechas equipadas na munição.';}
 if(id==='wood_shield'){if(!(p.bag?.wood_shield>0))return 'Escudo indisponível.';if(equipped(p)==='wood_bow')return 'Guarde o arco para equipar o escudo.';if(shield(p)){delete p.skills.equippedShield;return 'Escudo guardado.';}p.skills.equippedShield=id;return 'Escudo equipado na mão esquerda.';}
 if(!allowed(id)||!Tools.has(p,id))return 'Item indisponível.';
 p.equipped=p.equipped===id?null:id;if(p.equipped==='wood_bow')delete p.skills.equippedShield;return p.equipped?items[id]+' equipado.':'Item guardado.';
}
module.exports={equipment,equipped,damage,allowed,skill,ammo,shield,range,canAttack,clean,equip};
