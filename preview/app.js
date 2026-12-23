import {createPreview} from './modules/web-preview.js';
const $=id=>document.getElementById(id), layout=await fetch('./world-layout.json').then(r=>{if(!r.ok)throw Error('Mapa indisponível');return r.json()});
let model=null,vocation='knight',tab='hunt',logical=0,timer=null;
const names={knight:'Knight',paladin:'Paladin',sorcerer:'Sorcerer',druid:'Druid'},items={leaf:'Folha da floresta',stone:'Fragmento de pedra',potion:'Poção de teste'};
const serviceNames={temple:'Templo',bank:'Banco',depot:'Depot',merchant:'Comércio',forge:'Forja',training:'Treino',guild:'Guild',adventures:'Hunts'};
const create=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
function button(text,fn,cls=''){let b=create('button',text,cls);b.onclick=()=>{try{fn();render();}catch(e){$('log').prepend(create('p',e.message==='dispatch cooldown'?'Mensageiro em cooldown.':e.message));}};return b;}
for(const [id,name] of Object.entries(names)){const b=button(name,()=>{vocation=id;for(const x of $('vocations').children)x.classList.toggle('selected',x===b);},id===vocation?'selected':'');$('vocations').append(b);}
$('enter').onclick=()=>{model=createPreview(layout,{vocation,now:0});logical=0;$('setup').hidden=true;$('game').hidden=false;render();timer=setInterval(()=>{if(document.hidden||!model)return;try{logical+=1000;model.tick(logical);render();}catch(e){clearInterval(timer);$('log').prepend(create('p','Prévia interrompida: '+e.message));}},1000);};
$('reset').onclick=()=>{clearInterval(timer);model=null;tab='hunt';$('game').hidden=true;$('setup').hidden=false;};
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{tab=b.dataset.tab;render();};
function draw(s){
 const c=$('map'),ctx=c.getContext('2d'),a=s.adventure.hunt?layout.hunts.find(h=>h.id===s.adventure.hunt):layout.city;
 const scale=Math.min(c.width/a.size[0],c.height/a.size[1]),ox=(c.width-a.size[0]*scale)/2,oy=(c.height-a.size[1]*scale)/2;
 const point=(x,y)=>[ox+x*scale,oy+y*scale];
 ctx.fillStyle='#101a15';ctx.fillRect(0,0,c.width,c.height);
 const colors={floresta:['#345333','#3c5c39'],cavernas:['#4b4941','#555148'],ruinas:['#4b5143','#555e4b'],ilhama:['#68705d','#707860']}[a.id];
 for(let y=0;y<a.size[1];y++)for(let x=0;x<a.size[0];x++){ctx.fillStyle=colors[(x+y)%2];ctx.fillRect(...point(x,y),scale+.2,scale+.2);}
 if(a.route){ctx.strokeStyle='#a4ae78';ctx.lineWidth=2;ctx.setLineDash([4,5]);ctx.beginPath();a.route.forEach(([x,y],i)=>{const [px,py]=point(x+.5,y+.5);i?ctx.lineTo(px,py):ctx.moveTo(px,py);});ctx.stroke();ctx.setLineDash([]);}
 else{ctx.fillStyle='#aaa18c';ctx.fillRect(...point(23,0),scale*3,scale*48);ctx.fillRect(...point(0,23),scale*48,scale*3);for(const [id,[x,y]] of Object.entries(a.services)){const [px,py]=point(x,y);ctx.fillStyle='#343a33';ctx.fillRect(px-scale*2,py-scale*2,scale*5,scale*4);ctx.fillStyle='#d9c694';ctx.font='11px system-ui';ctx.textAlign='center';ctx.fillText(serviceNames[id],px,py-3);}}
 const p=s.adventure.position;let [x,y]=point(p.x-a.origin[0]+.5,p.y-a.origin[1]+.5);ctx.fillStyle='#f1d299';ctx.beginPath();ctx.arc(x,y,Math.max(5,scale*.45),0,Math.PI*2);ctx.fill();ctx.strokeStyle='#221d13';ctx.lineWidth=2;ctx.stroke();
 if(s.fight){ctx.fillStyle='#b77b54';ctx.fillRect(x+scale*.7,y-scale*.4,scale*.65,scale*.65);}
}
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
 else if(tab==='bag'){panel.append(create('h2','Mochila · '+s.inventory.bag.length+'/'+s.inventory.bagSlots));for(const it of s.inventory.bag)panel.append(create('p',items[it.item]+' × '+it.quantity));if(!s.inventory.bag.length)panel.append(create('p','Mochila vazia.'));panel.append(create('h3','Depot'));for(const it of s.inventory.depot)panel.append(create('p',items[it.item]+' × '+it.quantity));if(hunting)panel.append(button('Despachar itens',()=>model.dispatch(logical)));if(city){panel.append(button('Comprar poção · 5 GP',()=>model.trade('buy',logical)),button('Vender material',()=>model.trade('sell',logical)));}}
 else if(tab==='keys'){panel.append(create('h2','Hotkeys'),create('p','Cura automática: HP ≤ 70%, custa 20 mana. Valores de laboratório.'),button(s.heal?'Desativar cura':'Ativar cura',()=>model.toggleHeal()));}
 else{panel.append(create('h2','Analisador de Hunt'));const r=s.analyzer;if(!r)panel.append(create('p','Inicie uma hunt para ver os resultados.'));else{const grid=create('div',undefined,'metrics');for(const [k,v] of [['Duração',Math.floor(r.durationMs/1000)+' s'],['Abates',r.kills],['Experiência',r.xp],['XP/h',r.xpPerHour??'—'],['Loot estimado',r.estimatedLootValue+' GP'],['Lucro estimado',r.estimatedNet+' GP']]){let d=create('div',undefined,'metric');d.append(create('small',k),create('b',v));grid.append(d);}panel.append(grid,create('p','Taxas por hora aparecem após 60 segundos.'));}}
 $('log').replaceChildren(...s.log.map(x=>create('p',x)));
}
