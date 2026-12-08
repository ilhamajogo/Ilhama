'use strict';
const $=id=>document.getElementById(id),socket=io(),canvas=$('game'),ctx=canvas.getContext('2d');const P=window.IlhamaMotion,HD=window.IlhamaHD,CELL=64;HD.load().then(()=>{$('artState').textContent='Arte HD carregada';}).catch(e=>{console.error(e);$('artState').textContent='Arte HD indisponível · usando versão anterior';});let VIEW=13,TILT=.75;const motions=new Map();let drawnCamera=null,held=null,keyboard=null,lastStep=0,marker=null;const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let meta=null,self=null,world={players:[],resources:[],animals:[],buildings:[]},camera=null,token=localStorage.getItem('ilhama-token'),joining=false;
const colors={water:'#285970',sand:'#b9a36d',forest:'#526c43',rock:'#777d77'},skillNames={melee:'Corpo a corpo',aim:'Pontaria',mining:'Mineração',gathering:'Coleta',smithing:'Forja',building:'Construção',taming:'Domesticação'};
function join(name,appearance){if(joining)return;joining=true;socket.timeout(15000).emit('join',{name,token,appearance},(err,r)=>{joining=false;if(err||r?.error){$('loginError').textContent=r?.error||'Sem resposta do servidor.';if(!$('login').open)$('login').showModal();return;}meta=r;token=r.token;localStorage.setItem('ilhama-token',token);if($('login').open)$('login').close();render();});}
$('join').addEventListener('submit',e=>{e.preventDefault();join($('nickname').value,readLook('create'));});socket.on('connect',()=>{$('connection').textContent='Online';if(token)join('');else if(!$('login').open)$('login').showModal();});socket.on('disconnect',()=>{$('connection').textContent='Reconectando…';joining=false;held=null;keyboard=null;motions.clear();camera=null;drawnCamera=null;});socket.on('notice',msg=>$('notice').textContent=msg);socket.on('world',w=>{const now=performance.now(),ids=new Set();for(const p of w.players){ids.add(p.id);motions.set(p.id,P.advance(motions.get(p.id),p,now));}for(const id of motions.keys())if(!ids.has(id))motions.delete(id);world=w;});socket.on('self',p=>{self=p;panel();});
function resize(){canvas.width=CELL*VIEW;canvas.height=Math.round(CELL*VIEW*TILT);canvas.style.aspectRatio=canvas.width+' / '+canvas.height;ctx.imageSmoothingEnabled=false;camera=null;drawnCamera=null;$('zoomIn').disabled=VIEW<=11;$('zoomOut').disabled=VIEW>=17;$('viewMode').textContent=TILT===1?'Vista 2D':'Vista 2.5D';$('viewMode').setAttribute('aria-pressed',String(TILT!==1));}
resize();$('zoomIn').onclick=()=>{if(VIEW>11){VIEW-=2;resize();}};$('zoomOut').onclick=()=>{if(VIEW<17){VIEW+=2;resize();}};$('viewMode').onclick=()=>{TILT=TILT===1?.75:1;resize();};
function visual(p,now){const m=motions.get(p.id);if(!m)return {...p,dir:'down',walking:false};return {...p,...(reduced.matches?{...m.to,dir:m.dir,walking:false}:P.position(m,now))};}
function render(now=performance.now()){
 if(!meta||!self)return;
 const coast=window.IlhamaCoast,art=window.IlhamaArt,current=visual(self,now);
 const goal={x:P.clamp(current.x-(VIEW-1)/2,0,40-VIEW),y:P.clamp(current.y-(VIEW-1)/2,0,40-VIEW)};
 if(!camera||reduced.matches||Math.abs(goal.x-camera.x)+Math.abs(goal.y-camera.y)>3)camera=goal;else{camera.x+=(goal.x-camera.x)*.27;camera.y+=(goal.y-camera.y)*.27;}
 drawnCamera={...camera};
 const base={x:Math.min(Math.floor(camera.x),39-VIEW),y:Math.min(Math.floor(camera.y),39-VIEW)};
 ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingEnabled=false;ctx.fillStyle='#245c70';ctx.fillRect(0,0,canvas.width,canvas.height);
 if(HD.ready())HD.terrain(ctx,meta.tiles,camera,VIEW,CELL,TILT,now,reduced.matches);else{ctx.save();ctx.translate((base.x-camera.x)*CELL,(base.y-camera.y)*CELL*TILT);ctx.scale(1,TILT);coast.draw(ctx,meta.tiles,base,VIEW+1,CELL,now);ctx.restore();}
 const inView=(x,y)=>x>=camera.x-2&&y>=camera.y-2&&x<camera.x+VIEW+2&&y<camera.y+VIEW+3;
 const pos=o=>{const [x,y]=P.screen(o.x,o.y,camera,CELL,TILT);return [x,y+CELL*TILT-CELL];};
 if(marker&&now-marker.time<1000){const [x,y]=P.screen(marker.x,marker.y,camera,CELL,TILT);ctx.save();ctx.globalAlpha=1-(now-marker.time)/1000;ctx.strokeStyle='#f6e3a5';ctx.lineWidth=2;ctx.strokeRect(x+3,y+3,CELL-6,CELL*TILT-6);ctx.restore();}
 const objects=[];
 if(inView(meta.boat.x,meta.boat.y))objects.push({...meta.boat,kind:'boat',depth:1});
 for(const r of world.resources)if(inView(r.x,r.y))objects.push({...r,kind:r.item,size:.82,depth:0});
 const occupied=new Set([...world.resources,...world.animals,...world.buildings,meta.boat].map(o=>o.x+','+o.y));
 if(HD.ready()){for(const t of HD.decor(meta.tiles))if(inView(t.x,t.y)&&!occupied.has(t.x+','+t.y)&&Math.abs(t.x-20)+Math.abs(t.y-34)>1)objects.push({...t,kind:'decor',depth:1});}
 else for(const t of coast.trees())if(inView(t.x,t.y)&&!occupied.has(t.x+','+t.y))objects.push({...t,kind:'tree',size:1.8,depth:1});
 for(const a of world.animals)if(inView(a.x,a.y))objects.push({...a,kind:a.species==='Caranguejo'?'crab':a.species==='Cervo'?'deer':a.species==='Javali'?'boar':'wolf',size:1.05,depth:2});
 for(const b of world.buildings)if(inView(b.x,b.y))objects.push({...b,kind:b.kind==='campfire'?'campfire':'shelter',v:b.kind==='campfire'?Math.floor(now/170)%3:0,size:1.2,depth:1});
 const visible=world.players.map(p=>visual(p,now)).filter(p=>inView(p.x,p.y));
 for(const p of visible)objects.push({...p,kind:'player',depth:3});
 objects.sort((a,b)=>a.y-b.y||a.depth-b.depth);
 for(const o of objects){const [x,y]=pos(o);
  if(HD.ready()){
   const [gx,gy]=P.screen(o.x,o.y,camera,CELL,TILT);
   if(o.kind==='player'){HD.character(ctx,o.appearance,o.dir,o.walking?1+Math.floor(now/105)%4:0,gx+CELL/2,gy+CELL*TILT,CELL*.72,CELL*1.08);continue;}
   if(o.kind==='decor'){ctx.save();if(o.tree&&Math.abs(o.x-current.x)<1.25&&o.y>=current.y-.25&&o.y-current.y<2)ctx.globalAlpha=.48;HD.sprite(ctx,o.id,gx,gy,CELL,TILT,o.w,o.h);ctx.restore();continue;}
   const artMap={boat:['shipwreck',2.2,1.65],stick:['driftwood',.58,.45],stone:['pebbles',.48,.4],fiber:['coastal_plant',.58,.6],berry:['berry_bush',.58,.65],crab:['crab',.7,.57],deer:['deer',.95,1.04],boar:['boar',1,.82],wolf:['young_wolf',.95,.85],campfire:['campfire',.8,.87],shelter:['shelter',1.35,1.3]};
   const m=artMap[o.kind];if(m&&HD.sprite(ctx,m[0],gx,gy,CELL,TILT,m[1],m[2]))continue;
  }
  if(o.kind==='boat'){coast.drawBoat(ctx,x,y,CELL);continue;}
  if(o.kind==='player'){P.draw(ctx,x,y,CELL,o.dir,o.walking?1+Math.floor(now/130)%2:0,o.id!==self.id);continue;}
  if(o.kind==='tree'&&Math.abs(o.x-current.x)<1.2&&o.y>=current.y-.25&&o.y-current.y<2){ctx.save();ctx.globalAlpha=.54;art.draw(ctx,o.kind,x,y,CELL,o.v,o.size);ctx.restore();}
  else art.draw(ctx,o.kind,x,y,CELL,o.v||0,o.size);
 }
 for(const p of visible){const [x,y]=pos(p);ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.lineWidth=3;ctx.strokeStyle='#19241e';ctx.strokeText(p.name.slice(0,12),x+CELL/2,y-9);ctx.fillStyle=p.id===self.id?'#fff0bd':'#e4eee9';ctx.fillText(p.name.slice(0,12),x+CELL/2,y-9);}
}
canvas.addEventListener('pointerup',e=>{if(!self||!socket.connected||!drawnCamera)return;const r=canvas.getBoundingClientRect(),px=e.clientX-r.left-canvas.clientLeft,py=e.clientY-r.top-canvas.clientTop;if(px<0||py<0||px>=canvas.clientWidth||py>=canvas.clientHeight)return;const t=P.tile(px/canvas.clientWidth*canvas.width,py/canvas.clientHeight*canvas.height,drawnCamera,CELL,TILT);if(t.x<0||t.y<0||t.x>=40||t.y>=40)return;marker={...t,time:performance.now()};socket.emit('target',t);});
function step(dir,now=performance.now()){if(!dir||!self||!meta||$('lookDialog').open||!socket.connected||now-lastStep<300)return;lastStep=now;marker=null;socket.emit('step',dir);}
const keys={ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right'};
window.addEventListener('keydown',e=>{const dir=keys[e.key]||keys[e.key.toLowerCase()];if(!dir||$('login').open||$('lookDialog').open||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)||e.altKey||e.ctrlKey||e.metaKey)return;e.preventDefault();keyboard={key:e.key,dir};step(dir);});
window.addEventListener('keyup',e=>{if(keyboard?.key===e.key)keyboard=null;});
window.addEventListener('blur',()=>{keyboard=null;held=null;});
document.addEventListener('visibilitychange',()=>{if(document.hidden){keyboard=null;held=null;}});
for(const b of document.querySelectorAll('[data-dir]')){b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);held={id:e.pointerId,dir:b.dataset.dir};step(held.dir);});const end=e=>{if(held?.id===e.pointerId)held=null;};b.addEventListener('pointerup',end);b.addEventListener('pointercancel',end);b.addEventListener('lostpointercapture',end);b.addEventListener('click',e=>{if(e.detail===0)step(b.dataset.dir);});}
function readLook(prefix){return {body:$(prefix+'Body').value,skin:$(prefix+'Skin').value,hairColor:$(prefix+'Hair').value,hairStyle:'original'};}
function setLook(prefix,look){const a={...HD.defaults,...look};$(prefix+'Body').value=a.body;$(prefix+'Skin').value=a.skin;$(prefix+'Hair').value=a.hairColor;}
$('appearanceOpen').onclick=()=>{if(!self)return;held=keyboard=null;setLook('edit',self.appearance);$('lookError').textContent='';$('lookDialog').showModal();};
$('lookCancel').onclick=()=>$('lookDialog').close();
$('lookForm').onsubmit=e=>{e.preventDefault();if(!socket.connected)return $('lookError').textContent='Sem conexão.';$('lookSave').disabled=true;socket.timeout(10000).emit('appearance',readLook('edit'),(err,r)=>{$('lookSave').disabled=false;if(err||r?.error){$('lookError').textContent=r?.error||'Sem resposta.';return;}$('lookDialog').close();$('notice').textContent='Aparência salva.';});};
function lookPreview(now){if(!HD.ready())return;for(const prefix of ['create','edit']){if(!(prefix==='create'?$('login').open:$('lookDialog').open))continue;const c=$(prefix+'Preview'),g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.imageSmoothingEnabled=false;HD.character(g,readLook(prefix),'down',reduced.matches?0:1+Math.floor(now/150)%4,64,132,84,126);}}
let lastPanel='';function panel(){if(!meta||!self)return;const p=self;$('name').textContent=p.name;$('level').textContent='Nível '+p.level+' / 20';$('hp').value=p.hp;$('hunger').value=p.hunger;$('hpText').textContent=p.hp+'%';$('hungerText').textContent=p.hunger+'%';$('xp').max=p.level*35;$('xp').value=p.level===20?p.level*35:p.xp;const signature=JSON.stringify([p.bag,p.skills,p.level]);if(signature===lastPanel)return;lastPanel=signature;$('skills').replaceChildren(...Object.entries(skillNames).map(([k,n])=>{const d=document.createElement('div');d.textContent=n+': '+(p.skills[k]||0);return d;}));const bag=Object.entries(p.bag).map(([id,n])=>{const b=document.createElement('button');b.textContent=(meta.items[id]||id)+' ×'+n;b.disabled=!['berry','cooked','bandage'].includes(id);b.onclick=()=>socket.emit('consume',id);return b;});$('bag').replaceChildren(...(bag.length?bag:[document.createTextNode('Vazia')]));$('recipes').replaceChildren(...Object.entries(meta.recipes).map(([id,r])=>{const b=document.createElement('button');b.textContent=r.name+' — '+Object.entries(r.cost).map(([k,n])=>n+' '+meta.items[k]).join(', ')+(r.level?' • Nv. '+r.level:'');b.disabled=p.level<(r.level||1)||Object.entries(r.cost).some(([k,n])=>(p.bag[k]||0)<n);b.onclick=()=>socket.emit('craft',id);return b;}));}

// Render independente dos ticks do servidor; limita trabalho a cerca de 24 fps.
let lastFrame=0;
function frame(now){if(now-lastFrame>=1000/30){lastFrame=now;lookPreview(now);if(meta){step(held?.dir||keyboard?.dir,now);render(now);}}requestAnimationFrame(frame);}
requestAnimationFrame(frame);
