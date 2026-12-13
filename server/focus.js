'use strict';
const G=require('./world'),Tools=require('./tools'),Loot=require('./loot');
const missingToolMessages=Object.freeze({fishing_rod:'Você não possui vara de pesca.',axe:'Você não possui machado.',pickaxe:'Você não possui picareta.'});
function requiredTool(kind,target){return kind==='tree'?'axe':kind==='resource'?G.resourceTool(target):kind==='water'?'fishing_rod':null;}
function missingTool(p,tool){return tool&&!Tools.has(p,tool)?missingToolMessages[tool]||'Você não possui a ferramenta necessária.':null;}
function selectionWarning(w,p,now=Date.now()){const a=current(w,p,now);if(!a)return null;const tool=requiredTool(p.focus.kind,a);return missingTool(p,tool)||(p.focus.kind==='water'&&!G.bait(p)?'Você não possui minhocas para pescar.':null);}
function resolve(w,focus,now){if(!focus)return null;const {kind,id,x,y}=focus,k=G.key(x,y);if(kind==='loot')return Loot.at(w,x,y,now,id);if(kind==='npc')return [w.npc,w.captain].find(n=>n?.id===id)||null;if(kind==='departure')return G.departureBoatAt(x,y)?{x,y}:null;if(kind==='animal')return [...w.animals.values()].find(a=>a.id===id&&a.ready<=now)||null;if(kind==='tree'){const t=w.trees.get(id);return t&&t.ready<=now?t:null;}if(kind==='resource'){const r=w.resources.get(k);return r&&r.item===id&&r.ready<=now?r:null;}if(kind==='drop'){const d=w.drops.get(k);return d&&d.id===id&&d.expiresAt>now?d:null;}if(kind==='fire'){const b=G.activeFire(w,{x,y},now);return b?.id===id?b:null;}if(kind==='water')return G.regionWater(w,x,y)?{x,y}:null;if(kind==='boat')return G.boatAt(x,y)?{x,y}:null;return null;}
function setMode(p,value){if(value!=='manual'&&value!=='auto')return false;p.focusMode=value;if(value==='manual')p.autoArmed=false;return true;}
function clear(p){if(p.approach)p.route=[];p.approach=null;p.focus=null;p.autoArmed=false;}
function stop(p){clear(p);p.route=[];p.target=null;}
function stopApproach(p){if(p.approach)p.route=[];p.approach=null;}
function routeCost(start,route){let last=start,cost=0;for(const t of route){cost+=G.moveDuration(last,t);last=t;}return cost;}
function routeTo(w,p,a){if(G.dist(p,a)<=1)return [];return [[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>(w.resourceRegion?w.map.path(p,{x:a.x+dx,y:a.y+dy}):G.path(w,p,{x:a.x+dx,y:a.y+dy}))).filter(r=>r.length).sort((a,b)=>routeCost(p,a)-routeCost(p,b))[0]||[];}
// Find the fastest reachable bank with an unobstructed cast to the selected water tile.
function fishingRoute(w,p,t){
 const candidates=[];
 for(let dy=-G.FISH_RANGE;dy<=G.FISH_RANGE;dy++)for(let dx=-G.FISH_RANGE;dx<=G.FISH_RANGE;dx++){
  const q={x:t.x+dx,y:t.y+dy};
  if(!G.regionValid(w,q.x,q.y)||!G.fishingReach(w,q,t))continue;
  const x=Math.abs(q.x-p.x),y=Math.abs(q.y-p.y),diagonal=Math.min(x,y);
  candidates.push({q,lower:diagonal*425+(Math.max(x,y)-diagonal)*300});
 }
 candidates.sort((a,b)=>a.lower-b.lower);
 let best=[],cost=Infinity;
 for(const {q,lower} of candidates){
  if(lower>=cost)break;
  const r=w.resourceRegion?w.map.path(p,q):G.path(w,p,q);
  if(!r.length)continue;
  const c=routeCost(p,r);if(c<cost){best=r;cost=c;}
 }
 return best;
}
function inRange(w,p,a){return p.focus?.kind==='water'?G.fishingReach(w,p,a):G.dist(p,a)<=1;}
function approach(w,p,now=Date.now(),queued=false){const a=current(w,p,now);if(!a)return false;if(inRange(w,p,a)){stopApproach(p);return true;}const route=p.focus.kind==='water'?fishingRoute(w,p,a):routeTo(w,p,a);if(!route.length){stopApproach(p);return false;}p.target=null;p.route=route;p.approach={x:a.x,y:a.y,queued:!!queued};return true;}
function advance(w,p,now=Date.now()){if(!p.approach)return {state:'idle'};const a=current(w,p,now);if(!a)return {state:'lost'};const queued=p.approach.queued;if(inRange(w,p,a)){stopApproach(p);return {state:'arrived',target:{x:a.x,y:a.y,...(p.focus?.kind==='loot'?{lootId:a.id}:{})},queued};}if(a.x!==p.approach.x||a.y!==p.approach.y||!p.route.length){if(!approach(w,p,now,queued))return {state:'blocked'};}return {state:'walking'};}
function select(w,p,t,now=Date.now()){if(!G.regionValid(w,t?.x,t?.y)||(G.dist(p,t)>16&&!G.regionWater(w,t.x,t.y)))return false;const {x,y}=t,k=G.key(x,y),a=w.animals.get(k),tree=w.trees.get(k),r=w.resources.get(k),d=w.drops.get(k),b=G.activeFire(w,t,now);const npc=G.npcAt(w,x,y);const loot=Loot.at(w,x,y,now,t.lootId);if(t.lootId&&!loot)return false;const focus=t.lootId&&loot?{kind:'loot',id:loot.id}:npc?{kind:'npc',id:npc.id}:!w.resourceRegion&&G.departureBoatAt(x,y)?{kind:'departure',id:k}:d&&d.expiresAt>now?{kind:'drop',id:d.id}:b?{kind:'fire',id:b.id}:r&&r.ready<=now?{kind:'resource',id:r.item}:a&&a.ready<=now?{kind:'animal',id:a.id}:loot&&Object.keys(loot.contents).length?{kind:'loot',id:loot.id}:tree&&tree.ready<=now?{kind:'tree',id:k}:G.regionWater(w,x,y)?{kind:'water',id:k}:!w.resourceRegion&&G.boatAt(x,y)?{kind:'boat',id:k}:null;if(!focus)return false;stop(p);p.focus={...focus,x,y};if(focus.kind!=='water'||!selectionWarning(w,p,now))approach(w,p,now,focus.kind==='loot'||focus.kind==='water');return true;}
function current(w,p,now=Date.now()){const a=resolve(w,p.focus,now);if(!a||(G.dist(p,a)>16&&!(p.focus.kind==='npc'&&p.focus.questRoute===true)&&p.focus.kind!=='water')){clear(p);return null;}return a;}
function next(w,p,now=Date.now(),manual=false){const a=current(w,p,now);if(!a||p.pendingAction||p.hp<=0)return null;const animal=p.focus.kind==='animal';if(manual&&animal&&p.focusMode==='auto')p.autoArmed=true;if(!inRange(w,p,a)){if(!manual&&p.autoArmed&&animal&&!p.approach)approach(w,p,now,true);return null;}if(!manual&&(!p.autoArmed||p.focusMode!=='auto'||!animal))return null;return {x:a.x,y:a.y,...(p.focus?.kind==='loot'?{lootId:a.id}:{})};}
function status(w,p,now=Date.now()){const a=current(w,p,now),mode=p.focusMode==='auto'?'auto':'manual';if(!a)return {mode,selected:null};const kind=p.focus.kind,tree=kind==='tree',animal=kind==='animal',resource=kind==='resource';const spec=tree?G.treeType(a):null;const name=kind==='npc'?a.name:animal?a.species:tree?spec.name:resource?(a.name||G.items[a.item]):kind==='loot'?'Loot · '+a.species:kind==='drop'?G.items[a.item]+' ×'+a.quantity:kind==='fire'?'Fogueira':kind==='water'?'Ponto de pesca':kind==='departure'?'Barco do capitão':'Barco destruído';const label=kind==='npc'?'Conversar':animal?'Atacar':resource&&a.item==='rock'?'Minerar':tree||resource&&['fiber','berry'].includes(a.item)?'Cortar':resource&&a.item==='worm'?'Cavar':resource?'Coletar':kind==='loot'?'Abrir loot':kind==='drop'?'Recolher':kind==='fire'?'Assar':kind==='water'?'Pescar':kind==='departure'?'Consultar passagem':'Inspecionar';return {mode,selected:{...p.focus,x:a.x,y:a.y,name,label,inRange:inRange(w,p,a),approaching:!!p.approach,queued:!!p.approach?.queued,autoActive:animal&&mode==='auto'&&!!p.autoArmed,hp:a.hp,max:a.max,behavior:animal?G.animalView(a,now).behavior:null,level:tree?spec.level:null,harvest:tree?G.treeHarvest(spec):resource?G.resourceHarvest(p,a):null,requiredTool:requiredTool(kind,a),seconds:tree?spec.seconds:resource?G.resourceSeconds(a)||null:kind==='water'?12:null}};}
function navigateQuest(w,p,id,now=Date.now()){if(!Number.isInteger(id)||p.hp<=0||p.pendingAction)return {error:'Termine a atividade atual antes de seguir para o NPC.'};const q=G.tutorialView(p).journal.find(v=>v.id===id);if(!q||!['available','active','ready'].includes(q.status))return {error:'Esta missão não está aberta.'};const npc=id===4&&q.status!=='available'?w.captain:w.npc;if(!npc)return {error:'NPC indisponível.'};stop(p);p.focus={kind:'npc',id:npc.id,x:npc.x,y:npc.y,questRoute:true};if(G.dist(p,npc)<=1)return {target:{x:npc.x,y:npc.y}};if(!approach(w,p,now,true)){stop(p);return {error:'Não há caminho até o NPC.'};}return {walking:true,name:npc.name};}
module.exports={missingTool,selectionWarning,requiredTool,navigateQuest,stop,setMode,clear,select,next,status,approach,advance,stopApproach};
