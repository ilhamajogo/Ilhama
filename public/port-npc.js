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
 return {mode,dir,radius,rest};}
function look(id){const r=roles[id];return {body:r.body,skin:r.skin,hairColor:r.hairColor};}
function gear(id){const r=roles[id];return {shirt:'cloth_shirt',pants:'cloth_pants',boots:'cloth_boots',npcPalette:{shirt:r.shirt,pants:r.pants,boots:[75,54,39]}};}
function direction(a,b){const dx=b.x-a.x,dy=b.y-a.y;return Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');}
function createRuntime(model,random=Math.random){let revision=-1,actors=[];
 function sync(now){if(revision===model.revision)return;revision=model.revision;actors=model.decor.filter(o=>roles[o.id]).map(o=>{const cfg=config(o.id,o.npcConfig),home={x:o.x,y:o.y};return {id:o.id,home,cfg,pos:{...home},dir:cfg.dir,phase:'rest',until:now+cfg.rest*1000+random()*1000,route:[],step:null};});}
 function inside(a,p){return Math.max(Math.abs(p.x-a.home.x),Math.abs(p.y-a.home.y))<=a.cfg.radius;}
 function routes(a,occupied){const start=a.pos,q=[start],prev=new Map([[start.x+','+start.y,null]]);for(let i=0;i<q.length;i++){const p=q[i];for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]){const t={x:p.x+dx,y:p.y+dy},k=t.x+','+t.y;if(prev.has(k)||!inside(a,t)||occupied(t)||!model.canStep(p,t))continue;prev.set(k,p);q.push(t);}}return {q,prev};}
 function plan(a,occupied){const {q,prev}=routes(a,occupied);if(q.length<2)return [];const target=a.cfg.mode==='work'&&(a.pos.x!==a.home.x||a.pos.y!==a.home.y)&&prev.has(a.home.x+','+a.home.y)?a.home:q[1+Math.min(q.length-2,Math.floor(random()*(q.length-1)))];const out=[];let t=target;while(t&&(t.x!==a.pos.x||t.y!==a.pos.y)){out.unshift(t);t=prev.get(t.x+','+t.y);}return out;}
 function tick(now){sync(now);for(const a of actors){if(!model.walkable(a.pos.x,a.pos.y))continue;const occupied=p=>actors.some(b=>b!==a&&((b.pos.x===p.x&&b.pos.y===p.y)||(b.step?.to.x===p.x&&b.step?.to.y===p.y)));
 if(a.step){if(now<a.step.end)continue;a.pos=a.step.to;a.step=null;}
 if(now<a.until)continue;
 if(a.cfg.mode==='idle'){a.phase='rest';a.until=now+1000;continue;}
 if(a.route.length){const next=a.route.shift();if(!inside(a,next)||!model.canStep(a.pos,next)||occupied(next)){a.route=[];a.phase='rest';a.until=now+600;continue;}a.dir=direction(a.pos,next);a.phase='walk';a.step={from:a.pos,to:next,start:now,end:now+360};continue;}
 if(a.phase==='walk'){a.phase=a.cfg.mode==='work'?'work':'rest';a.until=now+(a.phase==='work'?2400:a.cfg.rest*1000);continue;}
 if(a.phase==='work'){a.phase='rest';a.until=now+a.cfg.rest*1000;continue;}
 if(a.cfg.mode==='work'&&a.cfg.radius===0){a.phase='work';a.until=now+2400;continue;}
 a.route=plan(a,occupied);if(!a.route.length){a.phase=a.cfg.mode==='work'?'work':'rest';a.until=now+1800;}}
 return actors.filter(a=>model.walkable(a.pos.x,a.pos.y)).map(a=>{const f=a.step?Math.max(0,Math.min(1,(now-a.step.start)/(a.step.end-a.step.start))):0;return {id:a.id,x:a.step?a.step.from.x+(a.step.to.x-a.step.from.x)*f:a.pos.x,y:a.step?a.step.from.y+(a.step.to.y-a.step.from.y)*f:a.pos.y,dir:a.dir,phase:a.phase,walking:!!a.step,activity:roles[a.id].activity,npc:true};});}
 return {tick};}
function pose(o,now,reduced=false){if(o.walking)return {action:'walk',frame:Math.floor(now/115)%4};if(!reduced&&o.phase==='work'&&['collect','use'].includes(o.activity)){const frames=[0,1,2,2,1,0];return {action:o.activity,frame:frames[Math.floor(now/260)%frames.length]};}return {action:'idle',frame:reduced?0:Math.floor(now/650)%2};}
const api={roles,catalog,config,look,gear,createRuntime,pose};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaPortNPC=api;
})(typeof window==='undefined'?globalThis:window);
