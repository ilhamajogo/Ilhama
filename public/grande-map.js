/* Grande Ilhama: mapa global em setores. Primeiro setor exclusivamente de cenário. */
(function(root){'use strict';
const SECTOR=40,GRID=32,WORLD_SIZE=SECTOR*GRID;
const REGIONS=Object.freeze({porto:{name:'Porto de Entrada',sx:6,sy:23},vila:{name:'Vila Inicial',sx:7,sy:19},floresta:{name:'Floresta Central',sx:7,sy:11},campos:{name:'Campos do Lago',sx:15,sy:15},cordilheira:{name:'Cordilheira de Ilhama',sx:14,sy:4},mata:{name:'Mata Selvagem',sx:24,sy:7},costa:{name:'Costa Longa',sx:26,sy:19}});
const port=REGIONS.porto,origin={x:port.sx*SECTOR,y:port.sy*SECTOR},spawn={x:20,y:31},ship={x:25,y:32};
const valid=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<SECTOR&&y<SECTOR;
const coast=x=>25+Math.round(2*Math.sin((x-7)*.21)+1.3*Math.cos(x*.39));
function terrain(x,y){
 if(x<3+Math.round(Math.sin(y*.21)*2)||y>coast(x))return 'water';
 if(y>=coast(x)-3||x<6+Math.round(Math.sin(y*.21)*2))return 'sand';
 const road=20+Math.round(2*Math.sin(y*.19));
 if((Math.abs(x-road)<=1&&y<23)||(x>=15&&x<=25&&y>=18&&y<=22)||(x>=18&&x<=22&&y>=23&&y<=coast(x)-4))return 'dirt';
 if((x<10&&y<7)||(x>33&&y>10&&y<17))return 'rock';
 return 'forest';
}
const tiles=Object.freeze(Array.from({length:SECTOR*SECTOR},(_,i)=>terrain(i%SECTOR,Math.floor(i/SECTOR))));
const dock=Object.freeze(Array.from({length:12*5},(_,i)=>({x:18+i%5,y:22+Math.floor(i/5)})).filter(p=>p.y>=coast(p.x)-1));
const docks=new Set(dock.map(p=>p.y*SECTOR+p.x));
const decor=Object.freeze(Array.from({length:SECTOR*SECTOR},(_,i)=>{const x=i%SECTOR,y=Math.floor(i/SECTOR),t=tiles[i],r=((x*97+y*61+x*y*13)%101)/101;
 if(t==='forest'&&(x<13||x>27||y<13)&&r>.83&&!((x===30&&y===11)||(x===38&&y===19)))return {x,y,id:r>.94?'tree_large':'tree_medium',w:r>.94?1.8:1.35,h:r>.94?2.4:1.8,solid:true};
 if(t==='forest'&&r>.73&&(x<13||x>27))return {x,y,id:'fern',w:.65,h:.6};
 if(t==='sand'&&(x<14||x>27)&&y<coast(x)-1&&r>.87)return {x,y,id:'palm',w:1.3,h:2.1,solid:true};
 return null;}).filter(Boolean));
const solid=new Set(decor.filter(o=>o.solid).map(o=>o.y*SECTOR+o.x));
const at=(x,y)=>valid(x,y)?tiles[y*SECTOR+x]:'water';
function walkable(x,y){return valid(x,y)&&(docks.has(y*SECTOR+x)||!['water','rock'].includes(at(x,y)))&&!solid.has(y*SECTOR+x);}
const dirs=[[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]];
function canStep(a,b){const dx=b.x-a.x,dy=b.y-a.y;return walkable(a.x,a.y)&&walkable(b.x,b.y)&&Math.max(Math.abs(dx),Math.abs(dy))===1&&(!dx||!dy||(walkable(a.x+dx,a.y)&&walkable(a.x,a.y+dy)));}
function path(a,b){if(!walkable(a.x,a.y)||!walkable(b.x,b.y))return [];const key=p=>p.y*SECTOR+p.x,q=[a],prev=new Map([[key(a),null]]);for(let i=0;i<q.length;i++){const p=q[i];if(key(p)===key(b)){const out=[];for(let k=key(b);prev.get(k)!==null;k=prev.get(k))out.unshift({x:k%SECTOR,y:Math.floor(k/SECTOR)});return out;}for(const [dx,dy] of dirs){const n={x:p.x+dx,y:p.y+dy},k=key(n);if(!prev.has(k)&&canStep(p,n)){prev.set(k,key(p));q.push(n);}}}return [];}
const globalPosition=p=>({x:origin.x+p.x,y:origin.y+p.y});
const api={SECTOR,GRID,WORLD_SIZE,REGIONS,origin,spawn,ship,tiles,dock,decor,at,walkable,canStep,path,globalPosition};
if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaGrandeMap=api;
})(typeof window==='undefined'?globalThis:window);
