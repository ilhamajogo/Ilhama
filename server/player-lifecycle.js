'use strict';const G=require('./world'),F=require('./focus'),M=require('./movement'),T=require('./tools');
function restoreEquipment(p){p.equipped=['axe','pickaxe','wood_sword','wood_bow'].includes(p.skills?.equippedTool)&&T.has(p,p.skills.equippedTool)?p.skills.equippedTool:null;require('./combat').clean(p);return p.equipped;}
function snapshotEquipment(p){return G.equipped(p);}
function respawn(w,p,spawn=G.SPAWN){G.cancelInteraction(w,p);F.stop(p);M.clear(p);Object.assign(p,spawn,{hp:100,hunger:60,route:[],target:null,pendingAction:null,nextMoveAt:0,moveMs:300});return p;}
module.exports={restoreEquipment,snapshotEquipment,respawn};