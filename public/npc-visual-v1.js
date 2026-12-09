/* Ilhama NPC appearances: fixed identities using approved player atlases and fitted clothing. */
(function(root){'use strict';
const ids=['veteran','captain'];
const designs=Object.freeze({
 veteran:{id:'veteran',title:'Náufrago veterano',look:{body:'male',skin:'warm',hairColor:'gray'},equipment:{shirt:'cloth_shirt',pants:'cloth_pants',boots:'cloth_boots',npcPalette:{shirt:[.62,.77,.52],pants:[.86,.68,.43],boots:[.71,.57,.4]}}},
 captain:{id:'captain',title:'Capitão',look:{body:'male',skin:'medium',hairColor:'black'},equipment:{head:'cloth_head',shirt:'cloth_shirt',pants:'cloth_pants',boots:'cloth_boots',npcPalette:{head:[.76,.87,1.02],shirt:[.38,.62,.85],pants:[.46,.61,.72],boots:[.48,.49,.48]}}}
});
function pose(id,now=0,reduced=false,walking=false){const t=Math.max(0,Number(now)||0)+(id==='captain'?310:0);return walking?{action:'walk',frame:Math.floor(t/130)%4}:reduced?{action:'idle',frame:0}:{action:'idle',frame:Math.floor(t/740)%2};}
function draw(g,id,footX,footY,height,now=0,reduced=false,dir='down',walking=false,renderer=root.IlhamaHD){const d=designs[id];if(!d||!renderer||!(height>0))return false;const p=pose(id,now,reduced,walking);return renderer.character(g,d.look,dir,p.action==='walk'?p.frame+1:0,footX,footY,height*.6667,height,p,d.equipment);}
const api={ids,designs,pose,draw};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaNPCVisual=api;
})(typeof window==='undefined'?globalThis:window);
