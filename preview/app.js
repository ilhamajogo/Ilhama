import {validateVisualCatalog,frameRect} from './modules/visual-catalog.js';
import {createPreview} from './modules/web-preview.js';
const $=id=>document.getElementById(id), layout=await fetch('./world-layout.json').then(r=>{if(!r.ok)throw Error('Mapa indisponível');return r.json()});
const visuals=validateVisualCatalog(await fetch('./visual-catalog.json').then(r=>r.json()));
const images=new Map();
await Promise.all([...visuals].map(async ([id,a])=>{try{const im=new Image();im.src=a.src;await im.decode();if(im.naturalWidth===a.frameWidth*a.frames&&im.naturalHeight===a.frameHeight*a.rows)images.set(id,im);}catch{}}));
let model=null,vocation='knight',tab='hunt',logical=0,timer=null,lastPosition=null,direction=0,selectedVisual='item-fireblade';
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

$('enter').onclick=()=>{model=createPreview(layout,{vocation,now:0});logical=0;$('setup').hidden=true;$('game').hidden=false;document.body.classList.add('playing');lastPosition=null;direction=0;render();timer=setInterval(()=>{if(document.hidden||!model)return;try{logical+=1000;model.tick(logical);if(tab!=='visual')render();}catch(e){clearInterval(timer);$('log').prepend(create('p','Prévia interrompida: '+e.message));}},1000);};
$('reset').onclick=()=>{clearInterval(timer);model=null;tab='hunt';$('game').hidden=true;$('setup').hidden=false;document.body.classList.remove('playing');};
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{tab=b.dataset.tab;render();};
function draw(s){
 const c=$('map'),ctx=c.getContext('2d'),a=s.adventure.hunt?layout.hunts.find(h=>h.id===s.adventure.hunt):layout.city;
 const scale=Math.min(c.width/a.size[0],c.height/a.size[1]),ox=(c.width-a.size[0]*scale)/2,oy=(c.height-a.size[1]*scale)/2;
 const point=(x,y)=>[ox+x*scale,oy+y*scale];
 ctx.fillStyle='#101a15';ctx.fillRect(0,0,c.width,c.height);
 const colors={floresta:['#345333','#3c5c39'],cavernas:['#4b4941','#555148'],ruinas:['#4b5143','#555e4b'],ilhama:['#68705d','#707860']}[a.id];
 for(let y=0;y<a.size[1];y++)for(let x=0;x<a.size[0];x++){ctx.fillStyle=colors[(x+y)%2];ctx.fillRect(...point(x,y),scale+.2,scale+.2);sprite(ctx,'tile-'+a.id,...point(x,y),scale+.2,(x+y)%2,0,false);}
 if(a.route){ctx.strokeStyle='#a4ae78';ctx.lineWidth=2;ctx.setLineDash([4,5]);ctx.beginPath();a.route.forEach(([x,y],i)=>{const [px,py]=point(x+.5,y+.5);i?ctx.lineTo(px,py):ctx.moveTo(px,py);});ctx.stroke();ctx.setLineDash([]);}
 else{ctx.fillStyle='#aaa18c';ctx.fillRect(...point(23,0),scale*3,scale*48);ctx.fillRect(...point(0,23),scale*48,scale*3);for(const [id,[x,y]] of Object.entries(a.services)){const [px,py]=point(x,y);ctx.fillStyle='#343a33';ctx.fillRect(px-scale*2,py-scale*2,scale*5,scale*4);ctx.fillStyle='#d9c694';ctx.font='11px system-ui';ctx.textAlign='center';ctx.fillText(serviceNames[id],px,py-3);}}
 const p=s.adventure.position;let [x,y]=point(p.x-a.origin[0]+.5,p.y-a.origin[1]+.5);const moved=lastPosition&&lastPosition.x!==p.x||lastPosition&&lastPosition.y!==p.y;if(lastPosition&&moved){const dx=p.x-lastPosition.x,dy=p.y-lastPosition.y;direction=Math.abs(dx)>Math.abs(dy)?(dx>0?1:3):(dy>0?0:2);}lastPosition={...p};const size=Math.max(28,scale*1.7);if(!sprite(ctx,'outfit-'+s.vocation,x,y,size,moved?Math.floor(logical/1000)%2:0,direction)){ctx.fillStyle='#f1d299';ctx.fillRect(x-4,y-4,8,8);}if(s.fight){const id={floresta:'mossling',cavernas:'stone-guard',ruinas:'sentinel'}[a.id];if(!sprite(ctx,'monster-'+id,x+size*.9,y,size,Math.floor(logical/1000)%2)){ctx.fillStyle='#b77b54';ctx.fillRect(x+scale,y-8,10,10);}}
}
function itemRow(it){const row=create('div',undefined,'item-row'),im=images.get('item-'+it.item);if(im){const cv=create('canvas');cv.width=32;cv.height=32;sprite(cv.getContext('2d'),'item-'+it.item,0,0,32,0,0,false);row.append(cv);}row.append(create('span',(items[it.item]||it.item)+' × '+it.quantity));return row;}
function visualPanel(panel){panel.append(create('h2','Catálogo visual'),create('p','IDs fixos. Substituição apenas nesta sessão, sem alterar atributos. Use PNG próprio ou licenciado.'));const select=create('select');for(const [id,a] of visuals){const option=create('option',id);option.value=id;select.append(option);}select.value=selectedVisual;select.onchange=()=>{selectedVisual=select.value;render();};panel.append(select);const a=visuals.get(selectedVisual),cv=create('canvas');cv.width=a.frameWidth*a.frames;cv.height=a.frameHeight*a.rows;cv.className='sheet';const im=images.get(a.id);if(im)cv.getContext('2d').drawImage(im,0,0);panel.append(cv,create('p','Folha: '+cv.width+' × '+cv.height+' px · '+a.frames+' quadro(s) × '+a.rows+' direção(ões)'));const input=create('input');input.type='file';input.accept='image/png';input.onchange=async()=>{const file=input.files?.[0];if(!file)return;if(file.type!=='image/png'||file.size>2*1024*1024){alert('Selecione um PNG de até 2 MB.');return;}const url=URL.createObjectURL(file);try{const replacement=new Image();replacement.src=url;await replacement.decode();if(replacement.naturalWidth!==a.frameWidth*a.frames||replacement.naturalHeight!==a.frameHeight*a.rows)throw Error('Dimensões incorretas.');images.set(a.id,replacement);render();}catch(e){alert(e.message);}finally{URL.revokeObjectURL(url);}};panel.append(input,button('Restaurar original',async()=>{const im=new Image();im.src=a.src;await im.decode();images.set(a.id,im);render();}));}
function render(){
 if(!model)return;
 const s=model.snapshot(),hunting=s.adventure.phase==='hunting', city=s.adventure.phase==='city';
 $('identity').textContent=names[s.vocation]+' · Nível '+s.level;$('gold').textContent=s.inventory.gold+' GP';
 $('bars').replaceChildren();for(const [label,value,max,txt,cls] of [['Vida',s.hp,100,s.hp+'/100','hp'],['Mana',s.mana,100,s.mana+'/100','mp'],['XP',s.xp%100,100,s.xp+' XP','xp'],['Stamina',s.stamina.remainingMs,43200000,Math.floor(s.stamina.remainingMs/3600000)+'h '+Math.floor(s.stamina.remainingMs/60000)%60+'m','stamina']]){let row=create('div',undefined,'bar'),p=create('progress');p.max=max;p.value=value;p.className=cls;p.setAttribute('aria-label',label);row.append(create('span',label),p,create('span',txt));$('bars').append(row);}
 $('place').textContent=hunting?layout.hunts.find(h=>h.id===s.adventure.hunt).name:'Cidade de Ilhama';$('phase').textContent=hunting?'Caçando automaticamente':city?'Área segura':'Aventura encerrada';
 $('encounter').textContent=s.fight?s.fight.name+' · HP '+s.fight.hp+'/'+s.fight.maxHp:hunting?'Percorrendo a rota…':'Selecione uma atividade.';
 draw(s);for(const b of document.querySelectorAll('[data-tab]'))b.classList.toggle('selected',b.dataset.tab===tab);
 const panel=$('panel');panel.replaceChildren();
 if(tab==='hunt'){panel.append(create('h2','Aventuras'));if(hunting)panel.append(button('Encerrar hunt e retornar',()=>model.stop(logical),'primary'));else for(const h of layout.hunts){let row=create('div',undefined,'hunt'),desc=create('div');desc.append(create('h3',h.name),create('small','Solo · rota de laboratório'));const b=button('Iniciar',()=>{model.start(h.id,logical);});b.disabled=!city;row.append(desc,b);panel.append(row);}}
 else if(tab==='bag'){panel.append(create('h2','Mochila · '+s.inventory.bag.length+'/'+s.inventory.bagSlots));for(const it of s.inventory.bag)panel.append(itemRow(it));if(!s.inventory.bag.length)panel.append(create('p','Mochila vazia.'));panel.append(create('h3','Depot'));for(const it of s.inventory.depot)panel.append(itemRow(it));if(hunting)panel.append(button('Despachar itens',()=>model.dispatch(logical)));if(city){panel.append(button('Comprar poção · 5 GP',()=>model.trade('buy',logical)),button('Vender material',()=>model.trade('sell',logical)));}}
 else if(tab==='visual'){visualPanel(panel);}
 else if(tab==='keys'){panel.append(create('h2','Hotkeys'),create('p','Cura automática: HP ≤ 70%, custa 20 mana. Valores de laboratório.'),button(s.heal?'Desativar cura':'Ativar cura',()=>model.toggleHeal()));}
 else{panel.append(create('h2','Analisador de Hunt'));const r=s.analyzer;if(!r)panel.append(create('p','Inicie uma hunt para ver os resultados.'));else{const grid=create('div',undefined,'metrics');for(const [k,v] of [['Duração',Math.floor(r.durationMs/1000)+' s'],['Abates',r.kills],['Experiência',r.xp],['XP/h',r.xpPerHour??'—'],['Loot estimado',r.estimatedLootValue+' GP'],['Lucro estimado',r.estimatedNet+' GP']]){let d=create('div',undefined,'metric');d.append(create('small',k),create('b',v));grid.append(d);}panel.append(grid,create('p','Taxas por hora aparecem após 60 segundos.'));}}
 $('log').replaceChildren(...s.log.map(x=>create('p',x)));
}
