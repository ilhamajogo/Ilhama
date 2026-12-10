/* Grande Ilhama: editor local de rascunhos, sem acesso de escrita ao servidor. */
(function(root){'use strict';
const VERSION=1,KEY='ilhama:grande:porto:draft:v1',terrain=['forest','dirt','sand','water','rock','cobble'];
const catalog=Object.freeze({tree_medium:{w:1.35,h:1.8,solid:true},tree_large:{w:1.8,h:2.4,solid:true},palm:{w:1.3,h:2.1,solid:true},fern:{w:.65,h:.6,solid:false},bush:{w:.75,h:.68,solid:false},flowers:{w:.55,h:.4,solid:false},boulder:{w:1.1,h:.95,solid:true},crate:{w:.7,h:.72,solid:true},barrel:{w:.55,h:.75,solid:true},shell:{w:.33,h:.28,solid:false},starfish:{w:.33,h:.28,solid:false},port_lantern:{w:0.96,h:1.55,solid:true},port_rope:{w:0.65,h:0.49,solid:false},port_reception:{w:2.6,h:2.61,solid:true},port_shelter:{w:2.4,h:2.13,solid:true},port_beacon:{w:1.65,h:2.32,solid:true},port_net:{w:1.25,h:1.04,solid:true},port_sign:{w:0.95,h:1.29,solid:true},port_crates:{w:0.85,h:1.04,solid:true},port_barrels:{w:0.97,h:0.99,solid:true},port_sacks:{w:0.92,h:0.79,solid:true},port_fishrack:{w:1.5,h:1.23,solid:true},port_bollard:{w:0.59,h:0.49,solid:true},departure_ship:{w:4.3,h:3.225,solid:true},port_merchant_02:{w:7.5,h:5,solid:true},port_merchant_03:{w:7.5,h:7.5*341/512,solid:true},port_merchant_south:{w:5,h:5*762/480,solid:true}});
const clone=v=>JSON.parse(JSON.stringify(v));
const angle=v=>((Math.round(v)%360)+360)%360;
const normalize=o=>({...o,flip:o.flip===true,rotation:angle(o.rotation??0)});
function create(base){
 const N=base.SECTOR,valid=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<N&&y<N;
 const k=(x,y)=>y*N+x;
 const baseline={version:VERSION,sector:'06/23',tiles:[...base.tiles],dock:base.dock.map(p=>k(p.x,p.y)),objects:[...base.decor.map(o=>({x:o.x,y:o.y,id:o.id})),{x:base.ship.x,y:base.ship.y,id:base.ship.id||'departure_ship'}].map(normalize)};
 const snapshot=()=>clone(state);
 let state=clone(baseline),undo=[],redo=[],revision=0,dockSet,objectMap,blocked,landingSet;
 function reindex(){dockSet=new Set(state.dock);objectMap=new Map(state.objects.map(o=>[k(o.x,o.y),o]));blocked=new Set(state.objects.filter(o=>catalog[o.id].solid).flatMap(o=>base.footprint?base.footprint(o):[o]).filter(p=>valid(p.x,p.y)).map(p=>k(p.x,p.y)));landingSet=new Set(state.objects.flatMap(o=>base.shipSurface?.(o)||[]).map(p=>k(p.x,p.y)));revision++;}
 function validate(raw){if(!raw||raw.version!==VERSION||raw.sector!==baseline.sector||!Array.isArray(raw.tiles)||raw.tiles.length!==N*N||raw.tiles.some(t=>!terrain.includes(t))||!Array.isArray(raw.dock)||raw.dock.length>N*N||raw.dock.some(i=>!Number.isInteger(i)||i<0||i>=N*N)||!Array.isArray(raw.objects)||raw.objects.length>N*N)throw Error('Arquivo de mapa inválido.');
 const seen=new Set();for(const o of raw.objects){if(!o||!valid(o.x,o.y)||!Object.hasOwn(catalog,o.id)||seen.has(k(o.x,o.y))||(o.flip!==undefined&&typeof o.flip!=='boolean')||(o.rotation!==undefined&&(!Number.isInteger(o.rotation)||o.rotation<0||o.rotation>360)))throw Error('Objeto inválido ou duplicado.');seen.add(k(o.x,o.y));}
 return {version:VERSION,sector:baseline.sector,tiles:[...raw.tiles],dock:[...new Set(raw.dock)],objects:raw.objects.map(o=>normalize({x:o.x,y:o.y,id:o.id,flip:o.flip,rotation:o.rotation}))};}
 function replace(next,record=true){const checked=validate(next);if(JSON.stringify(checked)===JSON.stringify(state))return false;if(record){undo.push(snapshot());if(undo.length>40)undo.shift();redo=[];}state=checked;reindex();return true;}
 function brush(points,tool,size=1){if(!Array.isArray(points)||![1,3,5,10].includes(size))return false;const next=snapshot(),docks=new Set(next.dock),objects=new Map(next.objects.map(o=>[k(o.x,o.y),o])),offset=Math.floor((size-1)/2);
 for(const p of points){if(!valid(p.x,p.y))continue;for(let j=0;j<size;j++)for(let i=0;i<size;i++){const x=p.x+i-offset,y=p.y+j-offset;if(!valid(x,y))continue;const key=k(x,y);if(tool.startsWith('terrain:')){const t=tool.slice(8);if(!terrain.includes(t))continue;next.tiles[key]=t;}else if(tool==='dock')docks.add(key);else if(tool==='remove-dock')docks.delete(key);else if(tool==='erase-object')objects.delete(key);else if(tool.startsWith('object:')){const id=tool.slice(7);if(Object.hasOwn(catalog,id))objects.set(key,normalize({x,y,id}));}}}
 next.dock=[...docks];next.objects=[...objects.values()];return replace(next);}
 function fitMerchant(){const next=snapshot(),target={x:15,y:34,id:'port_merchant_south',flip:false,rotation:0};const occupied=next.objects.find(o=>o.x===target.x&&o.y===target.y);if(occupied&&!['departure_ship','port_merchant_03','port_merchant_south'].includes(occupied.id))throw Error('Retire o objeto em X 255 · Y 954 antes de encaixar o navio.');
 next.objects=next.objects.filter(o=>o.id!=='port_merchant_south'&&!(o.id==='port_merchant_03'&&o.x===14&&o.y===31)&&!(o.id==='departure_ship'&&o.x===24&&o.y===31)&&!(o.x===target.x&&o.y===target.y));
 next.objects.push(target);const dock=new Set(next.dock);for(let y=24;y<=31;y++)for(const x of [18,19])dock.add(k(x,y));next.dock=[...dock];return replace(next);}
 function objectAt(p){if(!p||!valid(p.x,p.y))return null;const o=objectMap.get(k(p.x,p.y));return o?{...o,...catalog[o.id]}:null;}
 function changeObject(p,change){const old=objectAt(p);if(!old)return false;const next=snapshot(),i=next.objects.findIndex(o=>o.x===p.x&&o.y===p.y);next.objects[i]=normalize({...next.objects[i],...change});return replace(next);}
 function moveObject(from,to){if(!from||!to||!valid(to.x,to.y)||!objectAt(from))return false;if(from.x===to.x&&from.y===to.y)return false;if(objectAt(to))return false;return changeObject(from,{x:to.x,y:to.y});}
 function flipObject(p){const o=objectAt(p);return !!o&&changeObject(p,{flip:!o.flip});}
 function setRotation(p,value){return !!objectAt(p)&&Number.isFinite(value)&&changeObject(p,{rotation:angle(value)});}
 function rotateObject(p,delta=15){const o=objectAt(p);return !!o&&Number.isFinite(delta)&&setRotation(p,o.rotation+delta);}
 function walkable(x,y){if(!valid(x,y)||base.passageBlocked?.(x,y))return false;const key=k(x,y),o=objectMap.get(key);return (dockSet.has(key)||landingSet.has(key)||!['water','rock'].includes(state.tiles[key]))&&!blocked.has(key);}
 function canStep(a,b){const dx=b.x-a.x,dy=b.y-a.y;return walkable(a.x,a.y)&&walkable(b.x,b.y)&&Math.max(Math.abs(dx),Math.abs(dy))===1&&(!dx||!dy||(walkable(a.x+dx,a.y)&&walkable(a.x,a.y+dy)));}
 function path(a,b){if(!walkable(a.x,a.y)||!walkable(b.x,b.y))return [];const key=p=>k(p.x,p.y),q=[a],prev=new Map([[key(a),null]]);for(let i=0;i<q.length;i++){const p=q[i];if(key(p)===key(b)){const out=[];for(let z=key(b);prev.get(z)!==null;z=prev.get(z))out.unshift({x:z%N,y:Math.floor(z/N)});return out;}for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]){const n={x:p.x+dx,y:p.y+dy};if(!canStep(p,n)||prev.has(key(n)))continue;prev.set(key(n),key(p));q.push(n);}}return [];}
 function nearest(p){let best=null,dist=Infinity;for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(walkable(x,y)){const d=Math.abs(x-p.x)+Math.abs(y-p.y);if(d<dist){best={x,y};dist=d;}}return best;}
 function undoOne(){if(!undo.length)return false;redo.push(snapshot());state=undo.pop();reindex();return true;}
 function redoOne(){if(!redo.length)return false;undo.push(snapshot());state=redo.pop();reindex();return true;}
 function save(storage){storage.setItem(KEY,JSON.stringify(state));}
 function load(storage){const raw=storage.getItem(KEY);return raw?replace(JSON.parse(raw)):false;}
 reindex();
 return {SECTOR:N,origin:base.origin,spawn:base.spawn,globalPosition:base.globalPosition,valid,walkable,canStep,path,nearest,brush,fitMerchant,objectAt,moveObject,flipObject,rotateObject,setRotation,replace,snapshot,save,load,undo:undoOne,redo:redoOne,reset:()=>replace(baseline),get revision(){return revision},get tiles(){return state.tiles},get landing(){return [...landingSet].map(i=>({x:i%N,y:Math.floor(i/N)}))},get dock(){return state.dock.map(i=>({x:i%N,y:Math.floor(i/N)}))},get decor(){return state.objects.map(o=>({...o,...catalog[o.id]}))},get canUndo(){return undo.length>0},get canRedo(){return redo.length>0}};
}
const api={create,catalog,terrain,canRotateFlat:id=>Object.hasOwn(catalog,id)};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaMapEditor=api;
})(typeof window==='undefined'?globalThis:window);
