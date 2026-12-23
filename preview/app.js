import {loadPack} from './modules/otsp-renderer.js';
import {townCell} from './modules/town-visual.js';
import {cameraFor,routeTile,propAt,tileNoise,motionBetween,motionAt} from './modules/map-preview.js';
import {createPreview} from './modules/web-preview.js';
const $=id=>document.getElementById(id), names={knight:'Knight',paladin:'Paladin',sorcerer:'Sorcerer',druid:'Druid'},details={knight:'Força e resistência',paladin:'Precisão e alcance',sorcerer:'Poder arcano',druid:'Natureza e cura'},items={leaf:'Folha da floresta',stone:'Fragmento de pedra',potion:'Poção de teste'},serviceNames={temple:'Templo',bank:'Banco',depot:'Depot',merchant:'Comércio',forge:'Forja',training:'Treino',guild:'Guild',adventures:'Hunts'};
const create=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
let model=null,vocation='knight',tab='hunt',logical=0,timer,animation,zoom=1,showRoute=false,motion=null,visualState=null,direction=2,lastDraw=0,signature='',selectedItem=null;
let pack,layout;
function button(text,fn,cls=''){const b=create('button',text,cls);b.onclick=()=>{try{fn();render(true)}catch(e){$('log').textContent=e.message;}};return b;}
for(const [id,name] of Object.entries(names)){
 const b=button(undefined,()=>{vocation=id;for(const el of $('vocations').children){el.classList.toggle('selected',el===b);el.setAttribute('aria-pressed',String(el===b));}},'vocation '+id+(id===vocation?' selected':''));
 b.setAttribute('aria-pressed',String(id===vocation));const art=create('canvas',undefined,'vocation-sprite');art.width=96;art.height=96;art.dataset.outfit=id;art.setAttribute('aria-hidden','true');const copy=create('span',undefined,'vocation-copy');copy.append(create('strong',name),create('small',details[id]));b.append(art,copy);$('vocations').append(b);
}
try{
 [pack,layout]=await Promise.all([loadPack(),fetch('./world-layout.json').then(r=>{if(!r.ok)throw Error('Mapa indisponível');return r.json()})]);
 $('art-status').textContent='DAT + SPR · '+pack.count+' sprites';
 $('enter').disabled=false;
}catch(e){$('art-status').textContent='Falha ao carregar recursos gráficos. Atualize a página.';console.error(e);throw e;}
const vi=pack.visualIds, pick=(a,n)=>a[n%a.length];
function icon(canvas,category,id){const f=pack.frame(category,id,2,0);if(!f)return;const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);ctx.imageSmoothingEnabled=false;const s=Math.min(canvas.width/f.width,canvas.height/f.height);ctx.drawImage(f,(canvas.width-f.width*s)/2,(canvas.height-f.height*s)/2,f.width*s,f.height*s);}
for(const art of document.querySelectorAll('[data-outfit]'))icon(art,'outfit',vi.outfits[art.dataset.outfit]);
icon($('heal-icon'),'item',vi.items.potion);
function openPanel(t){tab=t;signature='';$('drawer').hidden=false;render(true);}
function closePanel(){$('drawer').hidden=true;signature='';for(const b of document.querySelectorAll('[data-tab]'))b.classList.remove('selected');}
$('close-panel').onclick=closePanel;
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{if(!$('drawer').hidden&&tab===b.dataset.tab)closePanel();else openPanel(b.dataset.tab);};
$('mini-toggle').onclick=()=>$('minimap').hidden=!$('minimap').hidden;
$('zoom-in').onclick=()=>{zoom=Math.min(2,zoom+.5);};$('zoom-out').onclick=()=>{zoom=Math.max(1,zoom-.5);};
$('route-toggle').onclick=()=>{showRoute=!showRoute;$('route-toggle').setAttribute('aria-pressed',String(showRoute));};
$('quick-heal').onclick=()=>{if(model){model.toggleHeal();render(true);}};
$('quick-stats').onclick=()=>openPanel('stats');
$('quick-stop').onclick=()=>{if(model){model.stop(logical);render(true);}};
function reset(){clearInterval(timer);cancelAnimationFrame(animation);model=null;visualState=null;motion=null;closePanel();$('game').hidden=true;$('setup').hidden=false;document.body.classList.remove('playing');}
$('enter').onclick=()=>{model=createPreview(layout,{vocation,now:0});logical=0;motion=null;direction=2;zoom=1;showRoute=false;selectedItem=null;signature='';$('setup').hidden=true;$('game').hidden=false;document.body.classList.add('playing');closePanel();render(true);animation=requestAnimationFrame(animate);timer=setInterval(()=>{if(document.hidden||!model)return;try{logical+=1000;model.tick(logical);render();}catch(e){clearInterval(timer);$('log').textContent='Prévia interrompida: '+e.message;}},1000);};
function animate(now){if(!model)return;if(!document.hidden&&visualState&&now-lastDraw>=50){draw(visualState,now);lastDraw=now;}animation=requestAnimationFrame(animate);}
function label(ctx,txt,x,y,color,size){ctx.font='bold '+Math.max(11,Math.round(size*.32))+'px system-ui';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#111';ctx.strokeText(txt,x,y);ctx.fillStyle=color;ctx.fillText(txt,x,y);}
function draw(s,now=performance.now()){
 const c=$('map'),rect=c.getBoundingClientRect();if(!rect.width||!rect.height)return;
 const w=Math.max(280,Math.round(rect.width)),h=Math.max(240,Math.round(rect.height));if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
 const ctx=c.getContext('2d'),a=s.adventure.hunt?layout.hunts.find(h=>h.id===s.adventure.hunt):layout.city,p=s.adventure.position,target={...p,area:a.id};
 if(!motion||motion.to.x!==target.x||motion.to.y!==target.y||motion.to.area!==target.area){
  const prior=motion?.to;motion=motionBetween(prior,target,now);
  if(motion.duration){const dx=target.x-prior.x,dy=target.y-prior.y;direction=Math.abs(dx)>Math.abs(dy)?(dx>0?1:3):(dy>0?2:0);}
 }
 const pos=motionAt(motion,now),size=Math.max(24,Math.round(w/11))*zoom;
 const left=Math.max(0,Math.min(a.size[0]-w/size,pos.x-a.origin[0]+.5-w/size/2)),top=Math.max(0,Math.min(a.size[1]-h/size,pos.y-a.origin[1]+.5-h/size/2));
 const point=(x,y)=>[Math.round((x-left)*size),Math.round((y-top)*size)];
 ctx.fillStyle='#151b19';ctx.fillRect(0,0,w,h);ctx.imageSmoothingEnabled=false;
 const objects=[],minX=Math.max(0,Math.floor(left)-2),maxX=Math.min(a.size[0],Math.ceil(left+w/size)+2),minY=Math.max(0,Math.floor(top)-2),maxY=Math.min(a.size[1],Math.ceil(top+h/size)+2);
 for(let y=minY;y<maxY;y++)for(let x=minX;x<maxX;x++){
  const [sx,sy]=point(x,y),n=tileNoise(x,y,a.origin[0]),room=townCell(a,x,y),road=routeTile(a,x,y);
  pack.draw(ctx,'item',room?.floor??(road?vi.road[a.id]:pick(vi.ground[a.id],n)),sx,sy,size);
  if(room){for(const id of room.objects)objects.push({x,y,id,cat:'item'});}
  else{const kind=propAt(a,x,y);if(kind&&vi.decor[kind])objects.push({x,y,id:pick(vi.decor[kind],n),cat:'item'});}
 }
 if(showRoute&&a.route){ctx.strokeStyle='#e9bd74';ctx.lineWidth=2;ctx.setLineDash([4,5]);ctx.beginPath();a.route.forEach(([x,y],i)=>{const [sx,sy]=point(x+.5,y+.5);i?ctx.lineTo(sx,sy):ctx.moveTo(sx,sy)});ctx.stroke();ctx.setLineDash([]);}
 objects.push({x:pos.x-a.origin[0],y:pos.y-a.origin[1],id:vi.outfits[s.vocation],cat:'outfit',dir:direction,phase:pos.moving?1+Math.floor(now/100)%2:0,name:names[s.vocation],hp:s.hp/100,player:true});
 if(s.fight)objects.push({x:p.x-a.origin[0]+1,y:p.y-a.origin[1],id:vi.monsters[a.id],cat:'outfit',dir:3,phase:Math.floor(now/240),name:s.fight.name,hp:s.fight.hp/s.fight.maxHp});
 objects.sort((a,b)=>a.y-b.y||a.x-b.x);
 const labels=[];
 for(const o of objects){const [x,y]=point(o.x,o.y);pack.draw(ctx,o.cat,o.id,x,y,size,o.dir||0,o.phase||0);
  if(o.name)labels.push({x:x+size/2,y:y-8,o});
 }
 for(const {x,y,o} of labels){label(ctx,o.name,x,y,o.player?'#9fe48c':'#f3cb92',size);ctx.fillStyle='#17171b';ctx.fillRect(x-size*.42,y+3,size*.84,5);ctx.fillStyle=o.player?'#75c05b':'#bd5752';ctx.fillRect(x-size*.42,y+3,size*.84*o.hp,4);}
 if(!a.route)for(const [id,[x,y]] of Object.entries(a.services)){const [sx,sy]=point(x+.5,y+2);if(sx>=0&&sx<w&&sy>=0&&sy<h)label(ctx,serviceNames[id],sx,sy,'#f0d6a0',size*.8);}
 const mm=$('minimap');if(!mm.hidden){const m=mm.getContext('2d'),sx=112/a.size[0],sy=112/a.size[1];m.fillStyle='#384535';m.fillRect(0,0,112,112);m.fillStyle='#938776';for(let y=0;y<a.size[1];y++)for(let x=0;x<a.size[0];x++)if(routeTile(a,x,y)||townCell(a,x,y))m.fillRect(x*sx,y*sy,sx+.2,sy+.2);m.fillStyle='#ffe0a0';m.fillRect((p.x-a.origin[0])*sx,(p.y-a.origin[1])*sy,4,4);}
 $('zoom-out').disabled=zoom===1;$('zoom-in').disabled=zoom===2;$('route-toggle').disabled=!a.route;
}
function itemIcon(it){const c=create('canvas');c.width=32;c.height=32;icon(c,'item',vi.items[it.item]??vi.items.stone);return c;}
function bagGrid(panel,s){const grid=create('div',undefined,'bag-grid');for(let i=0;i<s.inventory.bagSlots;i++){const it=s.inventory.bag[i],slot=create('button',undefined,'bag-slot');if(it){slot.append(itemIcon(it),create('span',String(it.quantity),'stack-count'));slot.setAttribute('aria-label',(items[it.item]??it.item)+' '+it.quantity);slot.classList.toggle('selected',selectedItem===it.id);slot.onclick=()=>{selectedItem=it.id;render(true);};}else{slot.disabled=true;slot.setAttribute('aria-label','Espaço vazio');}grid.append(slot);}panel.append(grid);const it=s.inventory.bag.find(x=>x.id===selectedItem);panel.append(create('p',it?(items[it.item]??it.item)+' · '+it.quantity:'Toque em um item para ver detalhes.'));}
function browser(panel){
 panel.append(create('h2','Catálogo DAT / SPR'),create('p',pack.count+' sprites · '+pack.defs.size+' definições. Pacote OpenTibia licenciado. IDs apenas visuais.'));
 const controls=create('div',undefined,'sprite-browser'),category=create('select'),id=create('input'),phase=create('input'),dir=create('select'),preview=create('canvas',undefined,'sprite-example'),info=create('p');
 for(const [k,n] of [['item','Item / cenário'],['outfit','Outfit / criatura'],['effect','Efeito'],['missile','Projétil']]){const o=create('option',n);o.value=k;category.append(o);}
 id.type='number';id.min=100;id.value=155;id.setAttribute('aria-label','ID visual');phase.type='number';phase.min=0;phase.value=0;phase.setAttribute('aria-label','Quadro');
 for(const [i,n] of ['Norte','Leste','Sul','Oeste'].entries()){const o=create('option',n);o.value=i;dir.append(o);}dir.value='2';dir.setAttribute('aria-label','Direção');
 preview.width=128;preview.height=128;
 function update(){const d=pack.defs.get(category.value+':'+Number(id.value));preview.getContext('2d').clearRect(0,0,128,128);if(!d){info.textContent='ID indisponível';return;}const f=pack.frame(category.value,d.id,Number(dir.value),Math.max(0,Number(phase.value)||0));const sc=Math.min(128/f.width,128/f.height),ctx=preview.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(f,(128-f.width*sc)/2,(128-f.height*sc)/2,f.width*sc,f.height*sc);info.textContent=d.w*32+' × '+d.h*32+' px · '+d.layers+' camada(s) · '+d.phases+' quadro(s)';}
 category.onchange=()=>{id.min=category.value==='item'?100:1;id.max=pack.max[['item','outfit','effect','missile'].indexOf(category.value)];id.value=id.min;update();};id.oninput=phase.oninput=dir.onchange=update;controls.append(category,id,dir,phase);panel.append(controls,preview,info);update();
}
function render(force=false){
 if(!model)return;const s=model.snapshot(),hunting=s.adventure.phase==='hunting',city=s.adventure.phase==='city';visualState=s;
 icon($('avatar'),'outfit',vi.outfits[s.vocation]);$('identity').textContent=names[s.vocation]+' · Nível '+s.level;$('gold').textContent=s.inventory.gold+' GP';
 $('bars').replaceChildren();for(const [label,v,max,txt,cls] of [['HP',s.hp,100,s.hp+'/100','hp'],['MP',s.mana,100,s.mana+'/100','mp'],['XP',s.xp%100,100,s.xp+' XP','xp'],['Stamina',s.stamina.remainingMs,43200000,Math.floor(s.stamina.remainingMs/3600000)+'h '+Math.floor(s.stamina.remainingMs/60000)%60+'m','stamina']]){const row=create('div',undefined,'bar'),p=create('progress');p.max=max;p.value=v;p.className=cls;p.setAttribute('aria-label',label);row.append(create('span',label),p,create('span',txt));$('bars').append(row);}
 $('place').textContent=hunting?layout.hunts.find(h=>h.id===s.adventure.hunt).name:'Cidade de Ilhama';$('phase').textContent=hunting?'Caçando automaticamente':city?'Área segura':'Aventura encerrada';$('encounter').textContent=s.fight?s.fight.name:hunting?'Percorrendo a rota…':city?'Selecione Caçar para iniciar.':'Aventura encerrada';$('combat-status').hidden=true;$('quick-stop').hidden=!hunting;$('quick-heal').setAttribute('aria-pressed',String(s.heal));$('log').textContent=s.log[0]??'';
 if($('drawer').hidden)return;
 for(const b of document.querySelectorAll('[data-tab]'))b.classList.toggle('selected',b.dataset.tab===tab||(b.dataset.tab==='more'&&['stats','visual'].includes(tab)));
 const key=JSON.stringify([tab,s.adventure.phase,tab==='bag'?s.inventory:tab==='keys'?s.heal:tab==='stats'?s.analyzer:null,selectedItem]);if(!force&&key===signature)return;signature=key;
 const panel=$('panel');panel.replaceChildren();
 if(tab==='hunt'){panel.append(create('h2','Aventuras'));if(hunting)panel.append(button('Encerrar hunt e retornar',()=>{model.stop(logical);closePanel();},'primary'));else for(const h of layout.hunts){const row=create('div',undefined,'hunt'),desc=create('div'),image=create('canvas',undefined,'hunt-icon');image.width=64;image.height=64;image.setAttribute('aria-hidden','true');icon(image,'outfit',vi.monsters[h.id]);desc.append(create('h3',h.name),create('small','Solo · aventura de teste'));const b=button('Iniciar',()=>{model.start(h.id,logical);closePanel();});b.disabled=!city;row.append(image,desc,b);panel.append(row);}}
 else if(tab==='bag'){panel.append(create('h2','Mochila'));bagGrid(panel,s);panel.append(create('p','Capacidade '+s.inventory.weight+' / '+s.inventory.capacity),create('h3','Depot'));for(const it of s.inventory.depot){const row=create('div',undefined,'item-row');row.append(itemIcon(it),create('span',(items[it.item]??it.item)+' × '+it.quantity));panel.append(row);}if(hunting)panel.append(button('Despachar itens',()=>model.dispatch(logical)));if(city)panel.append(button('Comprar poção · 5 GP',()=>model.trade('buy',logical)),button('Vender material',()=>model.trade('sell',logical)));}
 else if(tab==='keys')panel.append(create('h2','Hotkeys'),create('p','Cura automática quando HP ≤ 70%. Custo de laboratório: 20 mana.'),button(s.heal?'Desativar cura':'Ativar cura',()=>model.toggleHeal()));
 else if(tab==='stats'){panel.append(create('h2','Analisador de Hunt'));const r=s.analyzer;if(!r)panel.append(create('p','Inicie uma hunt para ver os resultados.'));else{const g=create('div',undefined,'metrics');for(const [k,v] of [['Duração',Math.floor(r.durationMs/1000)+' s'],['Abates',r.kills],['Experiência',r.xp],['XP/h',r.xpPerHour??'—'],['Loot estimado',r.estimatedLootValue+' GP'],['Lucro estimado',r.estimatedNet+' GP']]){const d=create('div',undefined,'metric');d.append(create('small',k),create('b',v));g.append(d);}panel.append(g);}}
 else if(tab==='visual')browser(panel);
 else{panel.append(create('h2','Mais'));const g=create('div',undefined,'menu-grid');g.append(button('Analisador',()=>openPanel('stats')),button('Catálogo técnico',()=>openPanel('visual')),button('Reiniciar prévia',reset));panel.append(g,create('p','Alfa 0.8.1 · Simulação local sem conta ou progresso permanente. Arte: OpenTibia Sprite Pack, CC BY 4.0, autores no link abaixo.'));const link=create('a','Créditos e licença');link.href='./assets/community/AUTHORS.md';link.target='_blank';link.rel='noopener';panel.append(link);}
}
