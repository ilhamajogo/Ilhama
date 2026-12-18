/* Construção reversível da entrada da Grande Ilhama, somente no rascunho. */
(function(root){'use strict';
const sid=(x,y)=>String(x).padStart(2,'0')+'/'+String(y).padStart(2,'0');
const rockId=id=>/^(?:mountain_|barewall_|exp_paredoes_rochosos_|exp_rochas_grandes_|boulder$)/.test(id);
const natural=id=>rockId(id)||['tree_medium','tree_large','palm','fern','bush','flowers','pebbles','berry_bush','soil_mound'].includes(id);
const variant=(x,y,n)=>((x*13+y*7)%n+n)%n;
const sides=[
'exp_paredoes_rochosos_21_lateral_a','exp_paredoes_rochosos_22_lateral_b',
'exp_paredoes_rochosos_23_lateral_c','exp_paredoes_rochosos_28_lateral_estreita'];
const masses=['exp_rochas_grandes_01_montanha_alta_a','exp_rochas_grandes_02_montanha_macica_a','exp_rochas_grandes_04_montanha_em_patamares_a','exp_rochas_grandes_06_macico_alto','exp_rochas_grandes_09_macico_de_pilares'];
const gate='exp_muralha_cidade_36_portao_aberto';
function prepare(Editor,base,model,anchor,art){
 if(base.island||!Number.isInteger(anchor?.x)||!Number.isInteger(anchor?.y)||anchor.y>=920||anchor.y<828||anchor.x<178||anchor.x>382)throw Error('Escolha o centro da entrada sul da passagem, ao norte do setor do porto.');
 const old=model.snapshot(),origin=model.origin,local={x:anchor.x-origin.x,y:anchor.y-origin.y};
 if(!model.valid(local.x,local.y)||!model.walkable(local.x,local.y))throw Error('Escolha um SQM caminhável no início da estrada existente.');
 const scratch=Editor.create(base,old),needed=new Set();
 for(let y=Math.floor((anchor.y-68)/40);y<=Math.floor(anchor.y/40);y++)for(let x=Math.floor((anchor.x-18)/40);x<=Math.floor((anchor.x+17)/40);x++)needed.add(sid(x,y));
 const expanded=[];
 while([...needed].some(id=>!scratch.sectors.includes(id))){
  let progress=false;for(const id of scratch.sectors){const [x,y]=id.split('/').map(Number);for(const [dx,dy,d] of [[0,-1,'north'],[0,1,'south'],[-1,0,'west'],[1,0,'east']]){
   const target=sid(x+dx,y+dy);if(needed.has(target)&&!scratch.sectors.includes(target)){expanded.push(scratch.expandSector(id,d,'forest'));progress=true;}
  }}if(!progress)throw Error('Os setores necessários não estão conectados. Expanda a região primeiro.');
 }
 const next=scratch.snapshot(),n=scratch.SECTOR,o=scratch.origin;
 const point=(dx,d)=>({x:anchor.x+dx-o.x,y:anchor.y-d-o.y});
 const key=p=>p.y*n+p.x;
 const tiles=new Map(),objects=[],corridor=new Set(),parapet=new Set();
 const set=(dx,d,t)=>{const p=point(dx,d);if(!scratch.valid(p.x,p.y))throw Error('A entrada excede os setores disponíveis.');tiles.set(key(p),t);};
 const add=(dx,d,id,extra={})=>{if(!art.objectCatalog[id]&&!['port_fence_e','port_fence_w'].includes(id))throw Error('Recurso ausente: '+id);const p=point(dx,d);objects.push({...p,id,rotation:0,flip:false,layer:0,z:0,ox:0,oy:0,...extra});};
 const fill=Object.keys(art.terrainCatalog).filter(id=>id.startsWith('exp_pisos_rochosos_'));if(fill.length!==8)throw Error('Biblioteca de pisos rochosos incompleta.');
 for(let d=0;d<18;d++){
  for(let dx=-2;dx<=1;dx++){set(dx,d,'cobble');corridor.add(key(point(dx,d)));}
  const outer=d===0||d===17?6:d===1||d===16?8:9;
  for(let dx=-outer;dx<=outer-1;dx++)if(dx<-2||dx>1){set(dx,d,fill[variant(dx,d,fill.length)]);corridor.add(key(point(dx,d)));}
  add(-3,d,sides[variant(0,d,sides.length)],{flip:true});add(2,d,sides[variant(1,d,sides.length)]);
  if(d%3===1){add(-6,d,masses[variant(-1,d,masses.length)],{flip:true});add(5,d,masses[variant(2,d,masses.length)]);}
 }
 // Bancos e rio; o piso contínuo da ponte usa a calçada original e guarda-corpos.
 for(let d=18;d<=30;d++)for(let dx=-3;dx<=2;dx++)set(dx,d,'cobble');
 for(let dx=-18;dx<=17;dx++){
  if(dx>=-3&&dx<=2)continue;
  const bend=Math.abs(dx)>11?1:0;
  for(let d=22+bend;d<=27+bend;d++)set(dx,d,'water');
  set(dx,21+bend,'sand');set(dx,28+bend,'sand');
 }
 for(let d=20;d<=29;d++){add(-3,d,'port_fence_w');add(2,d,'port_fence_e');parapet.add(key(point(-3,d)));parapet.add(key(point(2,d)));}
 // Portão de seis SQM no conjunto, com abertura central real do sprite aprovado.
 for(let d=31;d<=33;d++)for(let dx=-18;dx<=17;dx++)set(dx,d,dx>=-3&&dx<=2?'cobble':'rock');
 add(0,32,gate);
 const long='exp_muralha_cidade_02_muralha_reta_longa',pillarA='exp_muralha_cidade_37_pilar_com_bandeira_a',pillarB='exp_muralha_cidade_38_pilar_com_bandeira_b';
 add(-2,32,pillarA);add(3,32,pillarB);
 function wall(a,b){let x=a;while(x<=b){if(b-x>=2){add(x+1,32,long);x+=3;}else{add(x,32,pillarA);x++;}}}
 wall(-18,-3);wall(4,17);
 for(let d=34;d<=44;d++)for(let dx=-3;dx<=2;dx++)set(dx,d,'cobble');
 for(let d=45;d<=68;d++)for(let dx=-12;dx<=11;dx++)set(dx,d,'cobble');
 const buildingCells=new Set(objects.map(key)),existingDock=new Set(next.dock),removed=[];
 for(const i of tiles.keys())if(existingDock.has(i))throw Error('O plano intercepta um cais existente; escolha outro ponto.');
 next.objects=next.objects.filter(obj=>{
  const i=key(obj);if(!tiles.has(i)&&!buildingCells.has(i))return true;
  if(natural(obj.id)){removed.push(obj.id);return false;}
  throw Error('O plano encontra '+obj.id+' em '+(obj.x+o.x)+'/'+(obj.y+o.y)+'. Ajuste o ponto inicial para preservar esse objeto.');
 });
 for(const [i,t] of tiles)next.tiles[i]=t;
 for(const obj of objects)next.objects.push(obj);
 scratch.replace(next);
 const issues=scratch.checkMap();if(issues.length)throw Error('Acessos existentes: '+issues[0]);
 const begin=point(0,0),end=point(0,56);
 // Valida o eixo completo e a largura útil da ponte e da passagem.
 for(let d=0;d<=68;d++){const p=point(0,d);if(!scratch.walkable(p.x,p.y))throw Error('Eixo da entrada bloqueado na etapa '+d+'.');}
 for(let d=20;d<=29;d++)for(let dx=-2;dx<=1;dx++){const p=point(dx,d);if(!scratch.walkable(p.x,p.y))throw Error('Ponte bloqueada.');}
 if(!scratch.path(begin,end).length)throw Error('Não há rota entre a passagem e a praça.');
 return {snapshot:scratch.snapshot(),tiles:tiles.size,objects:objects.length,removed:removed.length,expanded,anchor:{...anchor},gate:{x:anchor.x,y:anchor.y-32},plaza:{x:anchor.x,y:anchor.y-56}};
}
const api={prepare};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaCityEntrance=api;
})(typeof window==='undefined'?globalThis:window);
