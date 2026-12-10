/* Ilhama: reusable animated residents, using the official character atlases. */
(function(root){'use strict';
const roles={
 npc_dockworker:{label:'Estivador',body:'male',skin:'warm',hairColor:'brown',shirt:[132,89,49],pants:[85,66,48],mode:'work',activity:'collect'},
 npc_sailor:{label:'Marinheiro',body:'male',skin:'medium',hairColor:'black',shirt:[55,100,139],pants:[84,73,57],mode:'work',activity:'collect'},
 npc_fisher:{label:'Pescador',body:'male',skin:'warm',hairColor:'gray',shirt:[100,118,82],pants:[89,69,48],mode:'work',activity:'use'},
 npc_carpenter:{label:'Carpinteiro naval',body:'male',skin:'brown',hairColor:'black',shirt:[133,101,65],pants:[77,69,52],mode:'work',activity:'use'},
 npc_guard:{label:'Vigia do cais',body:'male',skin:'light',hairColor:'brown',shirt:[53,79,125],pants:[57,65,85],mode:'patrol',activity:'idle'},
 npc_traveler:{label:'Viajante',body:'female',skin:'medium',hairColor:'brown',shirt:[136,80,68],pants:[80,71,52],mode:'patrol',activity:'idle'}
};
const dirs=['up','down','left','right'],modes=['idle','patrol','work'];
const catalog=Object.fromEntries(Object.entries(roles).map(([id,r])=>[id,{w:.89,h:1.185,solid:false,npc:true,label:r.label,category:'NPCs'}]));
function config(id,v={}){if(!roles[id])throw Error('NPC desconhecido.');if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Configuração de NPC inválida.');
 const mode=v.mode??roles[id].mode,dir=v.dir??'down',radius=v.radius??3,rest=v.rest??3;
 if(!modes.includes(mode)||!dirs.includes(dir)||!Number.isInteger(radius)||radius<0||radius>12||!Number.isInteger(rest)||rest<1||rest>20)throw Error('Rotina de NPC inválida.');
 const points=v.points??[];if(!Array.isArray(points)||points.length>12||points.some(p=>!p||!Number.isInteger(p.dx)||!Number.isInteger(p.dy)||Math.max(Math.abs(p.dx),Math.abs(p.dy))>radius||(!p.dx&&!p.dy)||!dirs.includes(p.dir??dir)))throw Error('Pontos da rotina inválidos ou fora do raio.');if(new Set(points.map(p=>p.dx+','+p.dy)).size!==points.length)throw Error('Pontos repetidos na rotina.');return {mode,dir,radius,rest,...(points.length?{points:points.map(p=>({dx:p.dx,dy:p.dy,dir:p.dir??dir}))}:{})};}
function look(id){const r=roles[id];return {body:r.body,skin:r.skin,hairColor:r.hairColor};}
function gear(id){const r=roles[id];return {shirt:'cloth_shirt',pants:'cloth_pants',boots:'cloth_boots',npcPalette:{shirt:r.shirt,pants:r.pants,boots:[75,54,39]}};}
function direction(a,b){const dx=b.x-a.x,dy=b.y-a.y;return Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');}
const same=(a,b)=>a.x===b.x&&a.y===b.y;
function boundedPaths(model,home,radius,start,occupied=()=>false){const q=[start],key=p=>p.x+','+p.y,prev=new Map([[key(start),null]]);for(let i=0;i<q.length;i++){const p=q[i];for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]){const t={x:p.x+dx,y:p.y+dy};if(prev.has(key(t))||Math.max(Math.abs(t.x-home.x),Math.abs(t.y-home.y))>radius||occupied(t)||!model.canStep(p,t))continue;prev.set(key(t),p);q.push(t);}}return {q,prev};}
function extractPath(start,target,prev){const key=p=>p.x+','+p.y;if(!prev.has(key(target)))return null;const out=[];let p=target;while(p&&!same(p,start)){out.unshift({x:p.x,y:p.y});p=prev.get(key(p));}return out;}
function checkPoints(model,home,cfg){if(!cfg.points?.length)return [];if(!model.walkable(home.x,home.y))return ['Posição inicial bloqueada.'];const {prev}=boundedPaths(model,home,cfg.radius,home);return cfg.points.flatMap((p,i)=>prev.has((home.x+p.dx)+','+(home.y+p.dy))?[]:['Ponto '+(i+1)+' inacessível dentro do raio.']);}
function createRuntime(model,random=Math.random){let revision=-1,actors=[];
 function sync(now){if(revision===model.revision)return;revision=model.revision;actors=model.decor.filter(o=>roles[o.id]).map(o=>{const cfg=config(o.id,o.npcConfig),home={x:o.x,y:o.y};return {id:o.id,home,cfg,pos:{...home},dir:cfg.dir,phase:'rest',until:now+cfg.rest*1000+random()*1000,route:[],step:null,pointIndex:0,target:null};});}
 function inside(a,p){return Math.max(Math.abs(p.x-a.home.x),Math.abs(p.y-a.home.y))<=a.cfg.radius;}
 function routes(a,occupied){return boundedPaths(model,a.home,a.cfg.radius,a.pos,occupied);}
 function plan(a,occupied){const {q,prev}=routes(a,occupied);if(q.length<2)return [];const target=a.cfg.mode==='work'&&(a.pos.x!==a.home.x||a.pos.y!==a.home.y)&&prev.has(a.home.x+','+a.home.y)?a.home:q[1+Math.min(q.length-2,Math.floor(random()*(q.length-1)))];const out=[];let t=target;while(t&&(t.x!==a.pos.x||t.y!==a.pos.y)){out.unshift(t);t=prev.get(t.x+','+t.y);}return out;}
 function tick(now){sync(now);for(const a of actors){if(!model.walkable(a.pos.x,a.pos.y))continue;const occupied=p=>actors.some(b=>b!==a&&((b.pos.x===p.x&&b.pos.y===p.y)||(b.step?.to.x===p.x&&b.step?.to.y===p.y)));
 if(a.step){if(now<a.step.end)continue;a.pos=a.step.to;a.step=null;}
 if(now<a.until)continue;
 if(a.cfg.mode==='idle'){a.phase='rest';a.until=now+1000;continue;}
 if(a.route.length){const next=a.route.shift();if(!inside(a,next)||!model.canStep(a.pos,next)||occupied(next)){a.route=[];a.phase='rest';a.until=now+600;continue;}a.dir=direction(a.pos,next);a.phase='walk';a.step={from:a.pos,to:next,start:now,end:now+360};continue;}
 if(a.cfg.points?.length){
  if(a.target&&same(a.pos,a.target)){const target=a.target;a.target=null;a.dir=target.dir||a.cfg.dir;a.phase=target.home?'rest':a.cfg.mode==='work'?'work':'rest';a.until=now+(a.phase==='work'?2400:a.cfg.rest*1000);a.pointIndex=(a.pointIndex+1)%(a.cfg.points.length+(a.cfg.mode==='work'?1:0));continue;}
  const p=a.cfg.points[a.pointIndex],target=p?{x:a.home.x+p.dx,y:a.home.y+p.dy,dir:p.dir}:{...a.home,dir:a.cfg.dir,home:true};const {prev}=routes(a,occupied);const route=extractPath(a.pos,target,prev);if(route===null){a.phase='rest';a.until=now+800;continue;}a.target=target;a.route=route;if(!route.length){a.until=now;continue;}a.phase='walk';continue;
 }
 if(a.phase==='walk'){a.phase=a.cfg.mode==='work'?'work':'rest';a.until=now+(a.phase==='work'?2400:a.cfg.rest*1000);continue;}
 if(a.phase==='work'){a.phase='rest';a.until=now+a.cfg.rest*1000;continue;}
 if(a.cfg.mode==='work'&&a.cfg.radius===0){a.phase='work';a.until=now+2400;continue;}
 a.route=plan(a,occupied);if(!a.route.length){a.phase=a.cfg.mode==='work'?'work':'rest';a.until=now+1800;}}
 return actors.filter(a=>model.walkable(a.pos.x,a.pos.y)).map(a=>{const f=a.step?Math.max(0,Math.min(1,(now-a.step.start)/(a.step.end-a.step.start))):0;return {id:a.id,x:a.step?a.step.from.x+(a.step.to.x-a.step.from.x)*f:a.pos.x,y:a.step?a.step.from.y+(a.step.to.y-a.step.from.y)*f:a.pos.y,dir:a.dir,phase:a.phase,walking:!!a.step,activity:roles[a.id].activity,npc:true};});}
 return {tick};}
function pose(o,now,reduced=false){if(o.walking)return {action:'walk',frame:Math.floor(now/115)%4};if(!reduced&&o.phase==='work'&&['collect','use'].includes(o.activity)){const frames=[0,1,2,2,1,0];return {action:o.activity,frame:frames[Math.floor(now/260)%frames.length]};}return {action:'idle',frame:reduced?0:Math.floor(now/650)%2};}
const api={roles,catalog,config,look,gear,createRuntime,pose,checkPoints};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaPortNPC=api;
})(typeof window==='undefined'?globalThis:window);
