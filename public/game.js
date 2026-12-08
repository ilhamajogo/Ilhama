'use strict';
const $=id=>document.getElementById(id),socket=io(),canvas=$('game'),ctx=canvas.getContext('2d');const CELL=32,VIEW=15;canvas.width=canvas.height=CELL*VIEW;
let meta=null,self=null,world={players:[],resources:[],animals:[],buildings:[]},camera={x:12,y:25},token=localStorage.getItem('ilhama-token'),joining=false;
const colors={water:'#285970',sand:'#b9a36d',forest:'#526c43',rock:'#777d77'},skillNames={melee:'Corpo a corpo',aim:'Pontaria',mining:'Mineração',gathering:'Coleta',smithing:'Forja',building:'Construção',taming:'Domesticação'};
function join(name){if(joining)return;joining=true;socket.timeout(15000).emit('join',{name,token},(err,r)=>{joining=false;if(err||r?.error){$('loginError').textContent=r?.error||'Sem resposta do servidor.';if(!$('login').open)$('login').showModal();return;}meta=r;token=r.token;localStorage.setItem('ilhama-token',token);if($('login').open)$('login').close();render();});}
$('join').addEventListener('submit',e=>{e.preventDefault();join($('nickname').value);});socket.on('connect',()=>{$('connection').textContent='Online';if(token)join('');else if(!$('login').open)$('login').showModal();});socket.on('disconnect',()=>{$('connection').textContent='Reconectando…';joining=false;});socket.on('notice',msg=>$('notice').textContent=msg);socket.on('world',w=>{world=w;});socket.on('self',p=>{self=p;camera={x:Math.max(0,Math.min(40-VIEW,p.x-7)),y:Math.max(0,Math.min(40-VIEW,p.y-7))};panel();});
function sprite(x,y,s){let a=(x-camera.x)*CELL,b=(y-camera.y)*CELL;if(a<0||b<0||a>=canvas.width||b>=canvas.height)return;ctx.font='19px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(s,a+CELL/2,b+CELL/2);}
function render(now=performance.now()){
 if(!meta)return;
 const coast=window.IlhamaCoast,art=window.IlhamaArt;
 coast.draw(ctx,meta.tiles,camera,VIEW,CELL,now);
 const inView=(x,y)=>x>=camera.x-1&&y>=camera.y-1&&x<camera.x+VIEW+1&&y<camera.y+VIEW+2;
 const pos=o=>[(o.x-camera.x)*CELL,(o.y-camera.y)*CELL];
 coast.drawBoat(ctx,...pos(meta.boat),CELL);
 const objects=[];
 for(const r of world.resources){if(inView(r.x,r.y))objects.push({...r,kind:r.item,size:.87,depth:0});}
 for(const t of coast.trees())if(inView(t.x,t.y)&&!world.buildings.some(b=>b.x===t.x&&b.y===t.y)&&!(t.x===meta.boat.x&&t.y===meta.boat.y))objects.push({...t,kind:'tree',size:1.48,depth:1});
 for(const a of world.animals){if(inView(a.x,a.y))objects.push({...a,kind:a.species==='Caranguejo'?'crab':a.species==='Cervo'?'deer':a.species==='Javali'?'boar':'wolf',size:1,depth:2});}
 for(const b of world.buildings){if(inView(b.x,b.y))objects.push({...b,kind:b.kind==='campfire'?'campfire':'shelter',v:b.kind==='campfire'?Math.floor(now/170)%3:0,size:1.08,depth:1});}
 for(const p of world.players){if(inView(p.x,p.y))objects.push({...p,kind:'player',v:p.id===self?.id?0:1,size:1.08,depth:3});}
 objects.sort((a,b)=>a.y-b.y||a.depth-b.depth);
 for(const o of objects){
  const [x,y]=pos(o);
  if(o.kind==='tree'&&self&&Math.abs(o.x-self.x)<=1&&o.y>=self.y&&o.y-self.y<=1){ctx.save();ctx.globalAlpha=.58;art.draw(ctx,o.kind,x,y,CELL,o.v,o.size);ctx.restore();}
  else art.draw(ctx,o.kind,x,y,CELL,o.v||0,o.size);
 }
 for(const p of world.players){if(!inView(p.x,p.y))continue;const [x,y]=pos(p);ctx.font='bold 10px system-ui';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.lineWidth=2.6;ctx.strokeStyle='#18251d';ctx.strokeText(p.name.slice(0,12),x+CELL/2,y-1);ctx.fillStyle=p.id===self?.id?'#fff1be':'#e4eee9';ctx.fillText(p.name.slice(0,12),x+CELL/2,y-1);}
}
canvas.addEventListener('pointerup',e=>{if(!self||!socket.connected)return;const r=canvas.getBoundingClientRect(),px=e.clientX-r.left-canvas.clientLeft,py=e.clientY-r.top-canvas.clientTop;if(px<0||py<0||px>=canvas.clientWidth||py>=canvas.clientHeight)return;const x=Math.floor(px/canvas.clientWidth*VIEW)+camera.x,y=Math.floor(py/canvas.clientHeight*VIEW)+camera.y;socket.emit('target',{x,y});});
let lastPanel='';function panel(){if(!meta||!self)return;const p=self;$('name').textContent=p.name;$('level').textContent='Nível '+p.level+' / 20';$('hp').value=p.hp;$('hunger').value=p.hunger;$('hpText').textContent=p.hp+'%';$('hungerText').textContent=p.hunger+'%';$('xp').max=p.level*35;$('xp').value=p.level===20?p.level*35:p.xp;const signature=JSON.stringify([p.bag,p.skills,p.level]);if(signature===lastPanel)return;lastPanel=signature;$('skills').replaceChildren(...Object.entries(skillNames).map(([k,n])=>{const d=document.createElement('div');d.textContent=n+': '+(p.skills[k]||0);return d;}));const bag=Object.entries(p.bag).map(([id,n])=>{const b=document.createElement('button');b.textContent=(meta.items[id]||id)+' ×'+n;b.disabled=!['berry','cooked','bandage'].includes(id);b.onclick=()=>socket.emit('consume',id);return b;});$('bag').replaceChildren(...(bag.length?bag:[document.createTextNode('Vazia')]));$('recipes').replaceChildren(...Object.entries(meta.recipes).map(([id,r])=>{const b=document.createElement('button');b.textContent=r.name+' — '+Object.entries(r.cost).map(([k,n])=>n+' '+meta.items[k]).join(', ')+(r.level?' • Nv. '+r.level:'');b.disabled=p.level<(r.level||1)||Object.entries(r.cost).some(([k,n])=>(p.bag[k]||0)<n);b.onclick=()=>socket.emit('craft',id);return b;}));}

// Render independente dos ticks do servidor; limita trabalho a cerca de 24 fps.
let lastFrame=0;
function frame(now){if(meta&&now-lastFrame>=1000/24){lastFrame=now;render(now);}requestAnimationFrame(frame);}
requestAnimationFrame(frame);
