/* Grande Ilhama: mapa global em setores. Primeiro setor exclusivamente de cenário. */
(function(root){'use strict';
const SECTOR=40,GRID=32,WORLD_SIZE=SECTOR*GRID;
const REGIONS=Object.freeze({porto:{name:'Porto de Entrada',sx:6,sy:23},vila:{name:'Vila Inicial',sx:7,sy:19},floresta:{name:'Floresta Central',sx:7,sy:11},campos:{name:'Campos do Lago',sx:15,sy:15},cordilheira:{name:'Cordilheira de Ilhama',sx:14,sy:4},mata:{name:'Mata Selvagem',sx:24,sy:7},costa:{name:'Costa Longa',sx:26,sy:19}});
const port=REGIONS.porto,origin={x:port.sx*SECTOR,y:port.sy*SECTOR},spawn={x:20,y:31},ship={x:24,y:31};
const valid=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<SECTOR&&y<SECTOR;
// Porto v2: waterfront plaza, a broad quay and separate mooring arms.
const coast=x=>24+Math.round(1.8*Math.sin((x-7)*.23)+1.4*Math.cos(x*.37));
const west=y=>3+Math.round(1.8*Math.sin(y*.24));
const east=y=>38-Math.max(0,Math.round((y-12)*.20));
const inRect=(x,y,x0,y0,x1,y1)=>x>=x0&&x<=x1&&y>=y0&&y<=y1;
const reserved=Object.freeze([
 {id:'armazem',x:10,y:12,w:6,h:5},
 {id:'forja',x:24,y:12,w:6,h:5},
 {id:'moinho',x:31,y:13,w:4,h:5},
 {id:'comercio',x:11,y:19,w:5,h:4},
 {id:'pescaria',x:29,y:22,w:5,h:3}
]);
function terrain(x,y){
 if(x<west(y)||x>east(y)||y>coast(x))return 'water';
 const road=20+Math.round(1.5*Math.sin(y*.18));
 if((inRect(x,y,10,16,29,23)&&!(x===10&&y===16)&&!(x===29&&y===16))||inRect(x,y,17,23,23,25))return 'cobble';
 if(Math.abs(x-road)<=1&&y<17)return 'dirt';
 if(reserved.some(r=>inRect(x,y,r.x,r.y,r.x+r.w-1,r.y+r.h-1)))return 'dirt';
 if(y>=coast(x)-2||x<=west(y)+2||x>=east(y)-1)return 'sand';
 if((x<8&&y<10)||(x>=33&&y>=5&&y<=10))return 'rock';
 return 'forest';
}
const tiles=Object.freeze(Array.from({length:SECTOR*SECTOR},(_,i)=>terrain(i%SECTOR,Math.floor(i/SECTOR))));
const dock=Object.freeze(Array.from({length:SECTOR*SECTOR},(_,i)=>({x:i%SECTOR,y:Math.floor(i/SECTOR)})).filter(({x,y})=>
 inRect(x,y,10,24,30,27)||inRect(x,y,17,28,22,33)||inRect(x,y,29,25,33,29)||inRect(x,y,12,28,14,29)));
const docks=new Set(dock.map(p=>p.y*SECTOR+p.x));
const rand=(x,y)=>{const r=Math.sin(x*127.1+y*311.7+19.19)*43758.5453;return r-Math.floor(r);};
const decorList=[];
const add=(x,y,id,w,h,solid=false,onDock=false)=>{if(!valid(x,y)||(!onDock&&docks.has(y*SECTOR+x))||decorList.some(o=>o.x===x&&o.y===y))return;decorList.push({x,y,id,w,h,solid});};
for(let y=0;y<SECTOR;y++)for(let x=0;x<SECTOR;x++){
 const t=tiles[y*SECTOR+x],r=rand(x,y);
 if(t==='forest'){
  if(r>.82&&(x<12||x>29||y<11)&&((x+y)%2===0))add(x,y,r>.94?'tree_large':'tree_medium',r>.94?1.8:1.35,r>.94?2.4:1.8,true);
  else if(r>.69)add(x,y,r>.84?'bush':r>.77?'fern':'flowers',.66,.57);
 }else if(t==='sand'&&x<10&&y<coast(x)&&r>.90&&x%2===0)add(x,y,'palm',1.3,2.1,true);
 else if(t==='sand'&&r>.82)add(x,y,r>.95?'starfish':'shell',.33,.28);
 else if(t==='rock'&&r>.48)add(x,y,'boulder',1.1,.95,true);
}
// Waterfront cargo and natural borders. Keep the central road and landing clear.
for(const [x,y,id,w,h] of [[11,23,'crate',.7,.72],[12,23,'barrel',.55,.75],[28,23,'crate',.7,.72],[29,23,'barrel',.55,.75],[8,20,'boulder',1.1,.95],[8,22,'palm',1.3,2.1],[32,20,'boulder',1.1,.95]])add(x,y,id,w,h,true);
// Cargo clusters placed on the timber itself, leaving a central walking lane.
for(const [x,y,id,w,h,solid] of [
 [11,25,'barrel',.55,.75,true],[12,25,'crate',.7,.72,true],[13,25,'crate',.7,.72,true],[11,26,'barrel',.55,.75,true],
 [15,24,'port_lantern',.55,1.45,true],[25,24,'port_lantern',.55,1.45,true],
 [27,26,'barrel',.55,.75,true],[28,26,'crate',.7,.72,true],[30,27,'barrel',.55,.75,true],
 [31,26,'crate',.7,.72,true],[32,27,'port_lantern',.55,1.45,true],
 [17,29,'port_rope',.65,.27,false],[22,30,'port_rope',.65,.27,false],[17,32,'port_lantern',.55,1.45,true],
 [14,28,'port_rope',.65,.27,false],[28,25,'port_rope',.65,.27,false]
])add(x,y,id,w,h,solid,true);
const decor=Object.freeze(decorList);
const solid=new Set(decor.filter(o=>o.solid).map(o=>o.y*SECTOR+o.x));
const at=(x,y)=>valid(x,y)?tiles[y*SECTOR+x]:'water';
function walkable(x,y){return valid(x,y)&&(docks.has(y*SECTOR+x)||!['water','rock'].includes(at(x,y)))&&!solid.has(y*SECTOR+x);}
const dirs=[[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]];
function canStep(a,b){const dx=b.x-a.x,dy=b.y-a.y;return walkable(a.x,a.y)&&walkable(b.x,b.y)&&Math.max(Math.abs(dx),Math.abs(dy))===1&&(!dx||!dy||(walkable(a.x+dx,a.y)&&walkable(a.x,a.y+dy)));}
function path(a,b){if(!walkable(a.x,a.y)||!walkable(b.x,b.y))return [];const key=p=>p.y*SECTOR+p.x,q=[a],prev=new Map([[key(a),null]]);for(let i=0;i<q.length;i++){const p=q[i];if(key(p)===key(b)){const out=[];for(let k=key(b);prev.get(k)!==null;k=prev.get(k))out.unshift({x:k%SECTOR,y:Math.floor(k/SECTOR)});return out;}for(const [dx,dy] of dirs){const n={x:p.x+dx,y:p.y+dy},k=key(n);if(!prev.has(k)&&canStep(p,n)){prev.set(k,key(p));q.push(n);}}}return [];}
const globalPosition=p=>({x:origin.x+p.x,y:origin.y+p.y});
const api={SECTOR,GRID,WORLD_SIZE,REGIONS,origin,spawn,ship,reserved,tiles,dock,decor,at,walkable,canStep,path,globalPosition};
if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaGrandeMap=api;
})(typeof window==='undefined'?globalThis:window);
