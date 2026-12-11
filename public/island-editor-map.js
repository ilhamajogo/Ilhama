/* Shared first-island editor rules. */
(function(root){'use strict';
const SECTOR=40,sector='naufragio',spawn={x:20,y:29},origin={x:0,y:0};
const specs=Object.freeze({
 tree_medium:{w:1.4,h:1.8,solid:true,label:'Pinheiro médio'},tree_large:{w:1.95,h:2.4,solid:true,label:'Pinheiro grande'},
 palm:{w:1.35,h:2.1,solid:true,label:'Coqueiro · fibra'},boulder:{w:1.15,h:.95,solid:true,label:'Rocha · mineração'},
 pebbles:{w:.56,h:.36,solid:false,label:'Pedras pequenas'},berry_bush:{w:1,h:.83,solid:true,label:'Arbusto de frutas'},soil_mound:{w:1.05,h:.45,solid:false,label:'Terra úmida · minhocas'},
 island_crab:{w:.7,h:.57,solid:false,label:'Caranguejo'},
 island_veteran:{w:.85,h:1.185,solid:true,label:'Náufrago veterano'},island_captain:{w:.85,h:1.185,solid:true,label:'Barqueiro'},
 island_wreck:{w:3.45,h:2.5875,solid:true,label:'Barco naufragado'},island_departure:{w:4.3,h:3.225,solid:true,label:'Barco do barqueiro'}
});
const terrain=['forest','dirt','sand','water','rock'],valid=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<SECTOR&&y<SECTOR;
const footprint=o=>o.id==='island_wreck'?[...[-1,0,1].map(dx=>({x:o.x+dx,y:o.y})),{x:o.x,y:o.y-1}]:o.id==='island_departure'?[...[-1,0,1].map(dx=>({x:o.x+dx,y:o.y})),{x:o.x,y:o.y+1}]:[o];
const near=o=>[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:o.x+dx,y:o.y+dy}));
function checks(s,walkable,path){
 const issues=[],objects=s.objects,one=id=>objects.filter(o=>o.id===id),at=(x,y)=>valid(x,y)?s.tiles[y*SECTOR+x]:'water',key=p=>p.x+','+p.y;
 const reachable=new Set(),q=[];if(walkable(spawn.x,spawn.y)){reachable.add(key(spawn));q.push(spawn);}for(let i=0;i<q.length;i++)for(const n of near(q[i]))if(walkable(n.x,n.y)&&!reachable.has(key(n))){reachable.add(key(n));q.push(n);}
 if(s.dock.length||s.hiddenFence.length||s.tiles.some(t=>!terrain.includes(t)))issues.push('Use os pisos naturais da Ilha do Naufrágio.');
 if(!walkable(spawn.x,spawn.y)||at(spawn.x,spawn.y)!=='sand')issues.push('Preserve a praia de despertar em X 20 · Y 29.');
 for(const id of ['island_wreck','island_departure','island_veteran','island_captain'])if(one(id).length!==1)issues.push('O mapa deve possuir exatamente um '+specs[id].label+'.');
 const occupied=new Set();for(const o of objects){if(!specs[o.id]){issues.push('Objeto não integrado ao tutorial: '+o.id);continue;}if(o.layer||o.z||o.ox||o.oy||o.rotation||o.flip)issues.push('Nesta ilha, posicione os objetos no SQM sem camadas ou rotação.');
  for(const p of footprint(o)){const k=key(p);if(!valid(p.x,p.y)||occupied.has(k))issues.push('Objetos sobrepostos ou fora do mapa em '+k+'.');occupied.add(k);}
  if(o.id!=='island_wreck'&&o.id!=='island_departure'&&['water','rock'].includes(at(o.x,o.y)))issues.push(specs[o.id].label+' precisa de chão livre.');
  if(o.id==='island_crab'&&at(o.x,o.y)!=='sand')issues.push('Caranguejo precisa de areia.');

 }
 const access=o=>reachable.has(key(o))||near(o).some(p=>reachable.has(key(p)));
 for(const [id,min] of [['island_veteran',1],['island_captain',1],['palm',1],['boulder',1],['pebbles',3],['berry_bush',1],['soil_mound',1],['island_crab',1]])if(one(id).filter(access).length<min)issues.push('Sem acesso suficiente a '+specs[id].label+' ('+min+').');
 if(!objects.some(o=>['tree_medium','tree_large'].includes(o.id)&&access(o)))issues.push('Preserve um pinheiro acessível para as missões.');
 if(!q.some(o=>near(o).some(p=>at(p.x,p.y)==='water'&&valid(p.x,p.y)&&!occupied.has(key(p)))))issues.push('Preserve acesso à água para a pescaria.');
 return [...new Set(issues)];
}
function current(snapshot){return snapshot?.sector===sector&&Array.isArray(snapshot.objects)?{...snapshot,objects:snapshot.objects.filter(o=>o?.id!=='island_deer')}:snapshot;}
function base(snapshot){snapshot=current(snapshot);if(!snapshot||snapshot.sector!==sector)throw Error('Mapa da ilha indisponível.');return {SECTOR,sector,island:true,origin,spawn,tiles:snapshot.tiles,dock:[],decor:snapshot.objects,ship:null,footprint,shipSurface:()=>[],globalPosition:p=>({...p}),allowed:Object.keys(specs),checkMap:checks};}
const api={SECTOR,sector,spawn,specs,terrain,base,checks,footprint,current};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaIslandEditorMap=api;
})(typeof window==='undefined'?globalThis:window);
