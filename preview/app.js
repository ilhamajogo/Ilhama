import {loadCommunityArt} from './modules/community-art.js';
import {cameraFor,routeTile,propAt,tileNoise,motionBetween,motionAt} from './modules/map-preview.js';
import {validateVisualCatalog,frameRect} from './modules/visual-catalog.js';
import {createPreview} from './modules/web-preview.js';
const $=id=>document.getElementById(id), layout=await fetch('./world-layout.json').then(r=>{if(!r.ok)throw Error('Mapa indisponível');return r.json()});
const visuals=validateVisualCatalog(await fetch('./visual-catalog.json').then(r=>r.json()));
const images=new Map();
await Promise.all([...visuals].map(async ([id,a])=>{try{const im=new Image();im.src=a.src;await im.decode();if(im.naturalWidth===a.frameWidth*a.frames&&im.naturalHeight===a.frameHeight*a.rows)images.set(id,im);}catch{}}));
const community=await loadCommunityArt().catch(e=>{console.error('Arte comunitária indisponível',e);return null;});
$('art-status').textContent=community?'Sprites OpenTibia ativas':'Gráficos de reserva';
if(community)for(const [id,im] of community.sheets)images.set(id,im);
const defaults=new Map(images);
let model=null,vocation='knight',tab='hunt',logical=0,timer=null,lastPosition=null,direction=0,selectedVisual='item-fireblade',zoom=1,showRoute=false,panelSignature='',selectedItem=null,motion=null,visualState=null,animationId=0,lastDraw=0;
function sprite(ctx,id,x,y,size,frame=0,dir=0,anchor=true){const a=visuals.get(id),im=images.get(id);if(!a||!im)return false;const r=frameRect(a,frame,dir);ctx.imageSmoothingEnabled=false;ctx.drawImage(im,r.sx,r.sy,r.sw,r.sh,x-(anchor?a.anchorX/32*size:0),y-(anchor?a.anchorY/32*size:0),size,size);return true;}
const names={knight:'Knight',paladin:'Paladin',sorcerer:'Sorcerer',druid:'Druid'},items={leaf:'Folha da floresta',stone:'Fragmento de pedra',potion:'Poção de teste'};
const serviceNames={temple:'Templo',bank:'Banco',depot:'Depot',merchant:'Comércio',forge:'Forja',training:'Treino',guild:'Guild',adventures:'Hunts'};
const create=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
function button(text,fn,cls=''){let b=create('button',text,cls);b.onclick=()=>{try{fn();render();}catch(e){$('log').prepend(create('p',e.message==='dispatch cooldown'?'Mensageiro em cooldown.':e.message));}};return b;}
const vocationDetails={knight:'Força e resistência',paladin:'Precisão e alcance',sorcerer:'Poder arcano',druid:'Natureza e cura'};
for(const [id,name] of Object.entries(names)){
 const b=button(undefined,()=>{vocation=id;for(const x of $('vocations').children){x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',String(x===b));}},'vocation '+id+(id===vocation?' selected':''));
 b.setAttribute('aria-pressed',String(id===vocation));
 const art=create('img');art.src='./assets/portrait-'+id+'.svg';art.alt='';art.setAttribute('aria-hidden','true');
 const copy=create('span',undefined,'vocation-copy');copy.append(create('strong',name),create('small',vocationDetails[id]));b.append(art,copy);$('vocations').append(b);
}

$('enter').onclick=()=>{model=createPreview(layout,{vocation,now:0});logical=0;$('setup').hidden=true;$('game').hidden=false;document.body.classList.add('playing');lastPosition=null;motion=null;visualState=null;direction=0;zoom=1;showRoute=false;panelSignature='';selectedItem=null;$('route-toggle').setAttribute('aria-pressed','false');render();cancelAnimationFrame(animationId);animationId=requestAnimationFrame(animate);timer=setInterval(()=>{if(document.hidden||!model)return;try{logical+=1000;model.tick(logical);render();}catch(e){clearInterval(timer);$('log').prepend(create('p','Prévia interrompida: '+e.message));}},1000);};
$('reset').onclick=()=>{clearInterval(timer);cancelAnimationFrame(animationId);visualState=null;model=null;tab='hunt';$('game').hidden=true;$('setup').hidden=false;document.body.classList.remove('playing');};
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{tab=b.dataset.tab;panelSignature='';render();};

$('zoom-out').onclick=()=>{zoom=Math.max(1,zoom-.5);render();};
$('zoom-in').onclick=()=>{zoom=Math.min(2,zoom+.5);render();};
$('route-toggle').onclick=()=>{showRoute=!showRoute;$('route-toggle').setAttribute('aria-pressed',String(showRoute));render();};
function animate(now){
 if(!model)return;
 if(!document.hidden&&visualState&&now-lastDraw>=50){draw(visualState,now);lastDraw=now;}
 animationId=requestAnimationFrame(animate);
}
function draw(s,now=performance.now()){
 const c=$('map'),ctx=c.getContext('2d'),a=s.adventure.hunt?layout.hunts.find(h=>h.id===s.adventure.hunt):layout.city;
 const p=s.adventure.position,target={...p,area:a.id};
 if(!motion||motion.to.x!==target.x||motion.to.y!==target.y||motion.to.area!==target.area){
  const prior=motion?.to;
  motion=motionBetween(prior,target,now);
  if(motion.duration){const dx=target.x-prior.x,dy=target.y-prior.y;direction=Math.abs(dx)>Math.abs(dy)?(dx>0?1:3):(dy>0?0:2);}
 }
 const visual=motionAt(motion,now),cam=cameraFor(a,visual,c.width,c.height,zoom),scale=cam.scale;
 const point=(x,y)=>[(x-cam.left)*scale,(y-cam.top)*scale];
 const fill=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
 ctx.clearRect(0,0,c.width,c.height);ctx.imageSmoothingEnabled=false;fill('#0b1010',0,0,c.width,c.height);
 const palettes={ilhama:['#565846','#60634b','#827d6d'],floresta:['#304f32','#37583a','#827355'],cavernas:['#36383b','#414244','#66615a'],ruinas:['#424a3a','#485340','#807b6a']};
 const colors=palettes[a.id];
 for(let y=cam.firstY;y<cam.lastY;y++)for(let x=cam.firstX;x<cam.lastX;x++){
  const [px,py]=point(x,y),n=tileNoise(x,y,a.origin[0]),road=routeTile(a,x,y);
  fill(colors[n%2],px,py,scale+.5,scale+.5);
  if(!road){sprite(ctx,'tile-'+a.id,px,py,scale+.5,n%2,0,false);}
  else{
   fill(colors[2],px,py,scale+.5,scale+.5);
   const texture=community?.roads.get(a.id);if(texture){ctx.drawImage(texture,(n%2)*32,0,32,32,px,py,scale+.5,scale+.5);continue;}
   if(!a.route||a.id==='ruinas'){ctx.strokeStyle='#3d3b3470';ctx.lineWidth=1;ctx.strokeRect(px+.5,py+.5,scale-1,scale-1);fill('#d3c4a322',px+2,py+2,scale*.55,2);}
   else{fill('#c6b18a22',px+scale*.12,py+scale*.25,scale*.18,2);fill('#302e2a44',px+scale*.7,py+scale*.65,3,3);}
  }
 }
 if(showRoute&&a.route){ctx.strokeStyle='#e3b965';ctx.lineWidth=2;ctx.setLineDash([5,6]);ctx.beginPath();a.route.forEach(([x,y],i)=>{const [px,py]=point(x+.5,y+.5);i?ctx.lineTo(px,py):ctx.moveTo(px,py);});ctx.stroke();ctx.setLineDash([]);}
 const objects=[];
 for(let y=cam.firstY;y<cam.lastY;y++)for(let x=cam.firstX;x<cam.lastX;x++){
  const kind=propAt(a,x,y);if(kind)objects.push({x:x+.5,y:y+.85,kind});
 }
 if(!a.route){for(const [id,[x,y]] of Object.entries(a.services))objects.push({x:x+.5,y:y-.5,kind:'building',id});}
 objects.push({x:visual.x-a.origin[0]+.5,y:visual.y-a.origin[1]+.5,kind:'player'});
 if(s.fight)objects.push({x:p.x-a.origin[0]+1.5,y:p.y-a.origin[1]+.5,kind:'monster'});
 objects.sort((a,b)=>a.y-b.y);
 for(const o of objects){
  const [x,y]=point(o.x,o.y),size=scale;
  if(o.kind==='player'||o.kind==='monster'){
   const id=o.kind==='player'?'outfit-'+s.vocation:'monster-'+({floresta:'mossling',cavernas:'stone-guard',ruinas:'sentinel'}[a.id]);
   const frame=o.kind==='player'?(visual.moving?Math.floor(now/110)%2:0):Math.floor(now/350)%2;
   ctx.fillStyle='#0005';ctx.beginPath();ctx.ellipse(x,y,size*.38,size*.15,0,0,Math.PI*2);ctx.fill();
   if(!sprite(ctx,id,x,y,size*1.3,frame,o.kind==='player'?direction:0)){fill('#deb97b',x-5,y-10,10,10);}
   if(o.kind==='monster'){fill('#171219',x-size*.43,y-size*1.2,size*.86,5);fill('#b94a47',x-size*.43,y-size*1.2,size*.86*s.fight.hp/s.fight.maxHp,5);}
   continue;
  }
  if(o.kind==='building'){
   const service=community?.services.get(o.id);
   if(service){const ratio=service.width/service.height,h=size*(o.id==='temple'?2.7:1.9),w=h*ratio;ctx.drawImage(service,x-w*.60,y-h,w,h);ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#111319';ctx.strokeText(serviceNames[o.id],x,y+13);ctx.fillStyle='#efd6a0';ctx.fillText(serviceNames[o.id],x,y+13);continue;}
   const w=size*2.7,h=size*2.2;fill('#13161999',x-w*.5+6,y-h*.1,w,h*.3);
   fill('#38332d',x-w*.5,y-h*.8,w,h*.8);fill('#6e6553',x-w*.47,y-h*.77,w*.94,h*.73);
   ctx.fillStyle='#513a31';ctx.beginPath();ctx.moveTo(x-w*.62,y-h*.72);ctx.lineTo(x,y-h*1.35);ctx.lineTo(x+w*.62,y-h*.72);ctx.closePath();ctx.fill();ctx.strokeStyle='#9a7853';ctx.lineWidth=2;ctx.stroke();
   fill('#27231f',x-w*.11,y-h*.42,w*.22,h*.42);fill('#c4a46b',x-w*.37,y-h*.53,w*.16,h*.15);fill('#c4a46b',x+w*.2,y-h*.53,w*.16,h*.15);
   ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#111319';ctx.strokeText(serviceNames[o.id],x,y+13);ctx.fillStyle='#efd6a0';ctx.fillText(serviceNames[o.id],x,y+13);continue;
  }
  const art=community?.decor.get(o.kind)||props.get(o.kind);
  if(art&&(art.width&&(!('complete' in art)||art.complete))){const d=o.kind==='tree'?1.8:1.1;ctx.drawImage(art,x-size*d*.62,y-size*d,size*d,size*d);}
 }
 const mm=$('minimap'),m=mm.getContext('2d'),sx=mm.width/a.size[0],sy=mm.height/a.size[1];
 m.fillStyle=colors[0];m.fillRect(0,0,mm.width,mm.height);
 m.fillStyle=colors[2];for(let y=0;y<a.size[1];y++)for(let x=0;x<a.size[0];x++)if(routeTile(a,x,y))m.fillRect(x*sx,y*sy,sx+.2,sy+.2);
 m.strokeStyle='#ead6a1';m.lineWidth=1;m.strokeRect(cam.left*sx,cam.top*sy,c.width/scale*sx,c.height/scale*sy);
 m.fillStyle='#ffe2a0';m.beginPath();m.arc((p.x-a.origin[0]+.5)*sx,(p.y-a.origin[1]+.5)*sy,2.8,0,Math.PI*2);m.fill();
 $('zoom-out').disabled=zoom===1;$('zoom-in').disabled=zoom===2;$('route-toggle').disabled=!a.route;
}
const props=new Map();
for(const id of ['tree','rock','grass','pillar','crystal']){const im=new Image();im.src='./assets/prop-'+id+'.svg';props.set(id,im);}
function itemRow(it){const row=create('div',undefined,'item-row'),im=images.get('item-'+it.item);if(im){const cv=create('canvas');cv.width=32;cv.height=32;sprite(cv.getContext('2d'),'item-'+it.item,0,0,32,0,0,false);row.append(cv);}row.append(create('span',(items[it.item]||it.item)+' × '+it.quantity));return row;}
function visualPanel(panel){panel.append(create('h2','Catálogo visual'),create('p','IDs fixos. Substituição apenas nesta sessão, sem alterar atributos. Use PNG próprio ou licenciado.'));const select=create('select');for(const [id,a] of visuals){const option=create('option',id);option.value=id;select.append(option);}select.value=selectedVisual;select.onchange=()=>{selectedVisual=select.value;panelSignature='';render();};panel.append(select);const a=visuals.get(selectedVisual),cv=create('canvas');cv.width=a.frameWidth*a.frames;cv.height=a.frameHeight*a.rows;cv.className='sheet';const im=images.get(a.id);if(im)cv.getContext('2d').drawImage(im,0,0);panel.append(cv,create('p','Folha: '+cv.width+' × '+cv.height+' px · '+a.frames+' quadro(s) × '+a.rows+' direção(ões)'));const input=create('input');input.type='file';input.accept='image/png';input.onchange=async()=>{const file=input.files?.[0];if(!file)return;if(file.type!=='image/png'||file.size>2*1024*1024){alert('Selecione um PNG de até 2 MB.');return;}const url=URL.createObjectURL(file);try{const replacement=new Image();replacement.src=url;await replacement.decode();if(replacement.naturalWidth!==a.frameWidth*a.frames||replacement.naturalHeight!==a.frameHeight*a.rows)throw Error('Dimensões incorretas.');images.set(a.id,replacement);panelSignature='';render();}catch(e){alert(e.message);}finally{URL.revokeObjectURL(url);}};panel.append(input,button('Restaurar original',async()=>{const im=defaults.get(a.id);if(im){images.set(a.id,im);panelSignature='';render();}}));}
function bagGrid(panel,s){const grid=create('div',undefined,'bag-grid');for(let i=0;i<s.inventory.bagSlots;i++){const it=s.inventory.bag[i],slot=create('button',undefined,'bag-slot');slot.type='button';if(!it){slot.disabled=true;slot.setAttribute('aria-label','Espaço vazio');}else{slot.setAttribute('aria-label',items[it.item]+' '+it.quantity);slot.classList.toggle('selected',selectedItem===it.id);const cv=create('canvas');cv.width=32;cv.height=32;sprite(cv.getContext('2d'),'item-'+it.item,0,0,32,0,0,false);slot.append(cv,create('span',String(it.quantity),'stack-count'));slot.onclick=()=>{selectedItem=it.id;panelSignature='';render();};}grid.append(slot);}panel.append(grid);const chosen=s.inventory.bag.find(x=>x.id===selectedItem);panel.append(create('p',chosen?(items[chosen.item]||chosen.item)+' · quantidade '+chosen.quantity:'Toque em um item para ver os detalhes.','item-detail'));}
function render(){
 if(!model)return;
 const s=model.snapshot(),hunting=s.adventure.phase==='hunting', city=s.adventure.phase==='city';
 $('avatar').src='./assets/portrait-'+s.vocation+'.svg';$('identity').textContent=names[s.vocation]+' · Nível '+s.level;$('gold').textContent=s.inventory.gold+' GP';
 $('bars').replaceChildren();for(const [label,value,max,txt,cls] of [['Vida',s.hp,100,s.hp+'/100','hp'],['Mana',s.mana,100,s.mana+'/100','mp'],['XP',s.xp%100,100,s.xp+' XP','xp'],['Stamina',s.stamina.remainingMs,43200000,Math.floor(s.stamina.remainingMs/3600000)+'h '+Math.floor(s.stamina.remainingMs/60000)%60+'m','stamina']]){let row=create('div',undefined,'bar'),p=create('progress');p.max=max;p.value=value;p.className=cls;p.setAttribute('aria-label',label);row.append(create('span',label),p,create('span',txt));$('bars').append(row);}
 $('place').textContent=hunting?layout.hunts.find(h=>h.id===s.adventure.hunt).name:'Cidade de Ilhama';$('phase').textContent=hunting?'Caçando automaticamente':city?'Área segura':'Aventura encerrada';
 $('encounter').textContent=s.fight?s.fight.name+' · HP '+s.fight.hp+'/'+s.fight.maxHp:hunting?'Percorrendo a rota…':city?'Selecione uma aventura para começar.':'Aventura encerrada. Reinicie a prévia.';
 visualState=s;draw(s);$('combat-status').hidden=!s.fight;$('combat-status').textContent=s.fight?'Combate automático ativo':'';for(const b of document.querySelectorAll('[data-tab]')){b.classList.toggle('selected',b.dataset.tab===tab);b.setAttribute('aria-pressed',String(b.dataset.tab===tab));}
 $('log').replaceChildren(...s.log.map(x=>create('p',x)));
 const signature=JSON.stringify([tab,s.adventure.phase,tab==='bag'?s.inventory:tab==='keys'?s.heal:tab==='stats'?s.analyzer:tab==='visual'?selectedVisual:null,tab==='bag'?selectedItem:null]);
 if(signature===panelSignature)return;panelSignature=signature;
 const panel=$('panel');panel.replaceChildren();
 if(tab==='hunt'){panel.append(create('h2','Aventuras'));if(hunting)panel.append(button('Encerrar hunt e retornar',()=>model.stop(logical),'primary'));else for(const h of layout.hunts){let row=create('div',undefined,'hunt'),desc=create('div');const icon=create('img');icon.src='./assets/hunt-'+h.id+'.svg';icon.alt='';icon.className='hunt-icon';desc.append(create('h3',h.name),create('small','Solo · aventura de teste'));row.append(icon);const b=button('Iniciar',()=>{model.start(h.id,logical);});b.disabled=!city;row.append(desc,b);panel.append(row);}}
 else if(tab==='bag'){panel.append(create('h2','Mochila · '+s.inventory.bag.length+'/'+s.inventory.bagSlots));bagGrid(panel,s);panel.append(create('p','Capacidade: '+s.inventory.weight+' / '+s.inventory.capacity+' unidades de peso'));panel.append(create('h3','Depot'));for(const it of s.inventory.depot)panel.append(itemRow(it));if(!s.inventory.depot.length)panel.append(create('p','Nenhum item no depot.'));if(hunting)panel.append(button('Despachar itens',()=>model.dispatch(logical)));if(city){panel.append(button('Comprar poção · 5 GP',()=>model.trade('buy',logical)),button('Vender material',()=>model.trade('sell',logical)));}}
 else if(tab==='visual'){visualPanel(panel);}
 else if(tab==='keys'){panel.append(create('h2','Hotkeys'),create('p','Cura automática: HP ≤ 70%, custa 20 mana. Valores de laboratório.'),button(s.heal?'Desativar cura':'Ativar cura',()=>model.toggleHeal()));}
 else{panel.append(create('h2','Analisador de Hunt'));const r=s.analyzer;if(!r)panel.append(create('p','Inicie uma hunt para ver os resultados.'));else{const grid=create('div',undefined,'metrics');for(const [k,v] of [['Duração',Math.floor(r.durationMs/1000)+' s'],['Abates',r.kills],['Experiência',r.xp],['XP/h',r.xpPerHour??'—'],['Loot estimado',r.estimatedLootValue+' GP'],['Lucro estimado',r.estimatedNet+' GP']]){let d=create('div',undefined,'metric');d.append(create('small',k),create('b',v));grid.append(d);}panel.append(grid,create('p','Taxas por hora aparecem após 60 segundos.'));}}
 $('log').replaceChildren(...s.log.map(x=>create('p',x)));
}
