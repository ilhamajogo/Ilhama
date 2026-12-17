/* Grande Ilhama: mapa global em setores. Primeiro setor exclusivamente de cenário. */
(function(root){'use strict';
const SECTOR=40,GRID=32,WORLD_SIZE=SECTOR*GRID;
const REGIONS=Object.freeze({naufragio:{name:'Ilha dos Náufragos',sx:5,sy:25},porto:{name:'Porto de Entrada',sx:6,sy:23},vila:{name:'Vila Inicial',sx:7,sy:19},floresta:{name:'Floresta Central',sx:7,sy:11},campos:{name:'Campos do Lago',sx:15,sy:15},cordilheira:{name:'Cordilheira de Ilhama',sx:14,sy:4},mata:{name:'Mata Selvagem',sx:24,sy:7},costa:{name:'Costa Longa',sx:26,sy:19}});
const port=REGIONS.porto,origin={x:port.sx*SECTOR,y:port.sy*SECTOR},spawn={x:18,y:30},ship={x:15,y:34,id:'port_merchant_south',w:5,h:5*762/480,solid:true};
const valid=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<SECTOR&&y<SECTOR;
// Porto v4: compact maritime arrival.
const coast=x=>24+Math.round(1.8*Math.sin((x-7)*.23)+1.4*Math.cos(x*.37));
const west=y=>3+Math.round(1.8*Math.sin(y*.24));
const east=y=>38-Math.max(0,Math.round((y-12)*.20));
const inRect=(x,y,x0,y0,x1,y1)=>x>=x0&&x<=x1&&y>=y0&&y<=y1;
const reserved=Object.freeze([{id:'recepcao',x:14,y:19,w:3,h:2},{id:'abrigo_pescadores',x:26,y:18,w:3,h:2},{id:'farol',x:9,y:23,w:1,h:1}]);
function terrain(x,y){
 if(x<west(y)||x>east(y)||y>coast(x))return 'water';
 const road=20+Math.round(1.5*Math.sin(y*.18));
 if(inRect(x,y,15,19,24,23)||inRect(x,y,18,23,22,25))return 'cobble';
 if(Math.abs(x-road)<=1&&y<20)return 'dirt';
 if(reserved.some(r=>inRect(x,y,r.x,r.y,r.x+r.w-1,r.y+r.h-1)))return 'dirt';
 if(y>=coast(x)-2||x<=west(y)+2||x>=east(y)-1)return 'sand';
 if((x<8&&y<10)||(x>=33&&y>=5&&y<=10))return 'rock';
 return 'forest';
}
const tiles=Object.freeze(Array.from({length:SECTOR*SECTOR},(_,i)=>terrain(i%SECTOR,Math.floor(i/SECTOR))));
const dock=Object.freeze(Array.from({length:SECTOR*SECTOR},(_,i)=>({x:i%SECTOR,y:Math.floor(i/SECTOR)})).filter(({x,y})=>
 inRect(x,y,15,24,24,26)||inRect(x,y,18,27,22,32)||inRect(x,y,23,26,28,27)||inRect(x,y,26,28,28,30)));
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
// Port scenery: cargo clusters along the edges, lights at access points and fishing equipment.
const portProps=[[15,20,"port_reception",2.6,2.61,true],[27,19,"port_shelter",2.4,2.13,true],[9,23,"port_beacon",1.65,2.32,true],[19,17,"port_sign",0.95,1.29,true],[16,23,"port_crates",0.85,1.04,true],[24,23,"port_barrels",0.97,0.99,true],[15,24,"port_lantern",0.96,1.55,true],[15,25,"port_barrels",0.97,0.99,true],[16,25,"port_crates",0.85,1.04,true],[17,25,"port_rope",0.65,0.49,false],[15,26,"port_sacks",0.92,0.79,true],[24,24,"port_lantern",0.96,1.55,true],[24,25,"port_crates",0.85,1.04,true],[18,29,"port_rope",0.65,0.49,false],[22,29,"port_lantern",0.96,1.55,true],[22,30,"port_bollard",0.59,0.49,true],[22,32,"port_barrels",0.97,0.99,true],[19,32,"port_net",1.25,1.04,true],[18,32,"port_bollard",0.59,0.49,true],[26,26,"port_crates",0.85,1.04,true],[28,26,"port_lantern",0.96,1.55,true],[28,27,"port_barrels",0.97,0.99,true],[28,29,"port_net",1.25,1.04,true],[26,30,"port_fishrack",1.5,1.23,true],[28,30,"port_sacks",0.92,0.79,true],[22,24,"port_lantern",0.96,1.55,true]];
for(const [x,y,id,w,h,solid] of portProps){if(!['water','rock'].includes(tiles[y*SECTOR+x])||docks.has(y*SECTOR+x)){const i=decorList.findIndex(o=>o.x===x&&o.y===y);if(i>=0)decorList.splice(i,1);add(x,y,id,w,h,solid,true);}}
const decor=Object.freeze(decorList);
const footprint=o=>{if(/^barewall_(?:05|06|3[6-9])$/.test(o.id)){const width=Number(o.id.slice(-2))>=36?3:2;return Array.from({length:width},(_,i)=>({x:o.x+i-Math.floor(width/2),y:o.y}));}if(/^mountain_(?:0[5-7]|4[0-3])$/.test(o.id)){const width=Number(o.id.slice(-2))>=40?3:2;return Array.from({length:width},(_,i)=>({x:o.x+i-Math.floor(width/2),y:o.y}));}if(o.id==='port_ilhama_monument'){const a=(o.rotation||0)*Math.PI/180;return [-2,-1,0,1,2].map(dx=>({x:o.x+Math.round(dx*Math.cos(a)),y:o.y+Math.round(dx*Math.sin(a))}));}return ['port_reception','port_shelter'].includes(o.id)?[-1,0,1].flatMap(dx=>[-1,0].map(dy=>({x:o.x+dx,y:o.y+dy}))):[{x:o.x,y:o.y}];};
const solid=new Set(decor.filter(o=>o.solid).flatMap(footprint).filter(p=>valid(p.x,p.y)).map(p=>p.y*SECTOR+p.x));
// The original drawing includes a small landing, aligned to the west side of the main quay.
const shipSurface=o=>{if(o.rotation||o.flip)return [];const offsets=o.id==='port_merchant_south'?[[1,-4],[2,-4],[1,-3],[2,-3]]:o.id==='port_merchant_03'?[[1,-1],[2,-1],[3,-1],[3,0]]:[];return offsets.map(([dx,dy])=>({x:o.x+dx,y:o.y+dy})).filter(p=>valid(p.x,p.y));};
const shipLanding=new Set(shipSurface(ship).map(p=>p.y*SECTOR+p.x));
// Fixed invisible collision at the gangway entrance, global (257,950) and (257,951).
const passageBlocked=(x,y)=>x===17&&(y===30||y===31);
const at=(x,y)=>valid(x,y)?tiles[y*SECTOR+x]:'water';
function walkable(x,y){return valid(x,y)&&!passageBlocked(x,y)&&(docks.has(y*SECTOR+x)||shipLanding.has(y*SECTOR+x)||!['water','rock'].includes(at(x,y)))&&!solid.has(y*SECTOR+x);}
const dirs=[[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]];
function canStep(a,b){const dx=b.x-a.x,dy=b.y-a.y;return walkable(a.x,a.y)&&walkable(b.x,b.y)&&Math.max(Math.abs(dx),Math.abs(dy))===1&&(!dx||!dy||(walkable(a.x+dx,a.y)&&walkable(a.x,a.y+dy)));}
function path(a,b){if(!walkable(a.x,a.y)||!walkable(b.x,b.y))return [];const key=p=>p.y*SECTOR+p.x,q=[a],prev=new Map([[key(a),null]]);for(let i=0;i<q.length;i++){const p=q[i];if(key(p)===key(b)){const out=[];for(let k=key(b);prev.get(k)!==null;k=prev.get(k))out.unshift({x:k%SECTOR,y:Math.floor(k/SECTOR)});return out;}for(const [dx,dy] of dirs){const n={x:p.x+dx,y:p.y+dy},k=key(n);if(!prev.has(k)&&canStep(p,n)){prev.set(k,key(p));q.push(n);}}}return [];}
const globalPosition=p=>({x:origin.x+p.x,y:origin.y+p.y});
const api={SECTOR,GRID,WORLD_SIZE,REGIONS,origin,spawn,ship,reserved,footprint,shipSurface,passageBlocked,tiles,dock,decor,at,walkable,canStep,path,globalPosition};
if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaGrandeMap=api;
})(typeof window==='undefined'?globalThis:window);
