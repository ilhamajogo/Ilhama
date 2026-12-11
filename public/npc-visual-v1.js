/* Ilhama NPC appearances: fixed identities using approved player atlases and fitted clothing. */
(function(root){'use strict';
const ids=['veteran','captain'];
const designs=Object.freeze({
 veteran:{id:'veteran',title:'Náufrago veterano',look:{body:'male',skin:'warm',hairColor:'gray'},equipment:{shirt:'cloth_shirt',pants:'cloth_pants',boots:'cloth_boots',npcPalette:{shirt:[.62,.77,.52],pants:[.86,.68,.43],boots:[.71,.57,.4]}}},
 captain:{id:'captain',title:'Capitão',look:{body:'male',skin:'medium',hairColor:'black'},equipment:{head:'cloth_head',shirt:'cloth_shirt',pants:'cloth_pants',boots:'cloth_boots',npcPalette:{head:[.76,.87,1.02],shirt:[.38,.62,.85],pants:[.46,.61,.72],boots:[.48,.49,.48]}}}
});
function pose(id,now=0,reduced=false,walking=false){const t=Math.max(0,Number(now)||0)+(id==='captain'?310:0);return walking?{action:'walk',frame:Math.floor(t/130)%4}:reduced?{action:'idle',frame:0}:{action:'idle',frame:Math.floor(t/740)%2};}
const W=80,H=112,dirs={down:0,up:1,right:2,left:3};let original=null,pending=null;
function load(){if(pending)return pending;if(typeof Image==='undefined')return Promise.resolve(false);pending=new Promise(resolve=>{const im=new Image();im.onload=()=>{if(im.naturalWidth===W*4&&im.naturalHeight===H*3){original=im;resolve(true);}else resolve(false);};im.onerror=()=>resolve(false);im.src='/assets/npcs/veteran-original.webp?v=1';});return pending;}
function originalFrame(dir='down',now=0,reduced=false,walking=false,near=false){const t=Math.max(0,Number(now)||0);const row=reduced&&!walking?0:walking?(Math.floor(t/170)%2?2:0):near&&t%8500<1400?1:0;return [(dirs[dir]??0)*W,row*H,W,H];}
function draw(g,id,footX,footY,height,now=0,reduced=false,dir='down',walking=false,renderer=root.IlhamaHD,options={}){const d=designs[id];if(!d||!(height>0))return false;if(id==='veteran'&&original&&renderer===root.IlhamaHD){const frame=originalFrame(dir,now,reduced,walking,options.near),w=height*W/H;g.save();g.imageSmoothingEnabled=height<H;g.imageSmoothingQuality='high';g.drawImage(original,...frame,Math.round(footX-w/2),Math.round(footY-height*(H-2)/H),Math.max(1,Math.round(w)),Math.max(1,Math.round(height)));g.restore();return true;}if(!renderer)return false;const p=pose(id,now,reduced,walking);return renderer.character(g,d.look,dir,p.action==='walk'?p.frame+1:0,footX,footY,height*.6667,height,p,d.equipment);}
const api={ids,designs,pose,draw,load,originalFrame};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaNPCVisual=api;
})(typeof window==='undefined'?globalThis:window);
