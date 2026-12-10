/* Isolated playable terrain preview: no authentication, socket or writes to character data. */
(async function(){'use strict';
const $=id=>document.getElementById(id),M=window.IlhamaGrandeMap,HD=window.IlhamaHD,C=window.IlhamaCharacters,P=window.IlhamaMotion,E=window.IlhamaExploration,canvas=$('scene'),g=canvas.getContext('2d'),radar=$('mini').getContext('2d'),cell=64,tilt=.75,reduced=matchMedia('(prefers-reduced-motion: reduce)');
const q=new URLSearchParams(location.search),pick=(key,values,def)=>values.includes(q.get(key))?q.get(key):def;
const look={body:pick('body',['male','female'],'male'),skin:pick('skin',['original','light','warm','medium','brown','deep'],'original'),hairColor:pick('hairColor',['original','black','brown','blond','red','gray'],'original')};
let pos={...M.spawn},m=P.advance(null,pos,0),camera=null,last=0,held=null,pointer=null,keys=new Set(),route=[],radarKey='',statusTimer=0;
const seen=new Uint8Array(M.SECTOR*M.SECTOR),directions={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0],upLeft:[-1,-1],upRight:[1,-1],downLeft:[-1,1],downRight:[1,1]},keyDirs={ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right'};
const mapTiles=M.tiles.slice();for(const p of M.dock)mapTiles[p.y*M.SECTOR+p.x]='dirt';
function say(t){$('status').textContent=t;clearTimeout(statusTimer);statusTimer=setTimeout(()=>$('status').textContent='Terreno de teste · sem NPCs, animais ou coleta.',2500);}
function resize(){const r=canvas.getBoundingClientRect(),v=E.viewport(7,r.width,r.height,tilt,cell);canvas.width=v.width;canvas.height=v.height;camera=null;g.imageSmoothingEnabled=false;}
window.addEventListener('resize',resize);document.addEventListener('fullscreenchange',resize);resize();
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{say('Tela cheia indisponível neste navegador.');}};
function clear(){held=null;pointer=null;keys.clear();route=[];}
window.addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
function stepTo(t,now){if(!M.canStep(pos,t))return false;pos={...t};m=P.advance(m,pos,now,Math.abs(m.to.x-t.x)&&Math.abs(m.to.y-t.y)?425:300);return true;}
function stepDir(d,now){const v=directions[d];if(!v)return false;return stepTo({x:pos.x+v[0],y:pos.y+v[1]},now);}
for(const b of document.querySelectorAll('[data-d]')){b.addEventListener('pointerdown',e=>{e.preventDefault();route=[];held=b.dataset.d;pointer=e.pointerId;b.setPointerCapture(e.pointerId);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,e=>{if(pointer===e.pointerId){held=null;pointer=null;}});}
window.addEventListener('keydown',e=>{const d=keyDirs[e.key];if(!d)return;e.preventDefault();route=[];keys.add(d);});window.addEventListener('keyup',e=>{if(keyDirs[e.key])keys.delete(keyDirs[e.key]);});
$('reset').onclick=()=>{clear();pos={...M.spawn};m=P.advance(null,pos,performance.now());camera=null;radarKey='';};
canvas.addEventListener('pointerup',e=>{if(!camera)return;const r=canvas.getBoundingClientRect(),t=P.tile((e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height,camera,cell,tilt);route=M.path(pos,t);if(!route.length&&(pos.x!==t.x||pos.y!==t.y))say('Área sem passagem ou ainda não disponível.');});
function shadow(x,y,w,h){g.fillStyle='#12291e44';g.beginPath();g.ellipse(x+cell/2,y+cell*tilt-2,cell*w,cell*h,0,0,Math.PI*2);g.fill();}
function dockTile(p){const [x,y]=P.screen(p.x,p.y,camera,cell,tilt),h=cell*tilt;g.fillStyle='#422f20';g.fillRect(x,y+4,cell,h);g.fillStyle='#936f43';g.fillRect(x,y,cell,h-2);for(let j=0;j<5;j++){g.fillStyle=['#a47d4b','#997247','#b18a57','#9c774a','#a78250'][j];g.fillRect(x+1,y+j*h/5+1,cell-2,h/5-2);g.fillStyle='#63472e';g.fillRect(x+3,y+j*h/5+3,2,2);g.fillRect(x+cell-5,y+j*h/5+3,2,2);}if((p.x===18||p.x===22)&&p.y%2===1){g.fillStyle='#4b3423';g.fillRect(x+(p.x===18?3:cell-9),y-6,6,h+6);g.fillStyle='#bb925c';g.fillRect(x+(p.x===18?3:cell-9),y-8,6,4);}}
function frame(now){requestAnimationFrame(frame);if(document.hidden||now-last<1000/30-1)return;const elapsed=now-last;last=now;const motion=P.position(m,now),d=held||P.keyboardDirection([...keys]);if(!motion.walking){if(d){route=[];stepDir(d,now);}else if(route.length){const t=route.shift();if(!stepTo(t,now))route=[];}}
 const v=P.position(m,now),goal={x:v.x-(canvas.width/cell-1)/2,y:v.y-(canvas.height/(cell*tilt)-1)/2};camera=P.followCamera(camera,goal,elapsed);
 g.setTransform(1,0,0,1,0,0);g.fillStyle='#245c70';g.fillRect(0,0,canvas.width,canvas.height);HD.terrain(g,M.tiles,camera,canvas.width/cell,cell,tilt,now,reduced.matches);
 const visible=o=>o.x>=camera.x-3&&o.y>=camera.y-3&&o.x<camera.x+canvas.width/cell+3&&o.y<camera.y+canvas.height/(cell*tilt)+3;
 for(const p of M.dock)if(visible(p))dockTile(p);
 const objects=[...M.decor.filter(visible),{...M.ship,ship:true},{...v,player:true}].sort((a,b)=>a.y-b.y);
 for(const o of objects){if(!visible(o))continue;const [x,y]=P.screen(o.x,o.y,camera,cell,tilt);if(o.player){shadow(x,y,.24,.09);const pose=C.pose({walking:v.walking,elapsed:now,reduced:reduced.matches&&!v.walking});HD.character(g,look,v.dir||'down',0,x+cell/2,y+cell*tilt,cell*.79,cell*1.185,pose,{});}else if(o.ship){HD.sprite(g,'departure_ship',x,y,cell,tilt,4.3,3.225);}else{g.save();if(o.solid)shadow(x,y,o.w*.29,.14);if(o.solid&&Math.abs(o.x-v.x)<1.25&&o.y>=v.y-.25&&o.y-v.y<2)g.globalAlpha=.48;HD.sway(g,o.id,x,y,cell,tilt,o.w,o.h,now,o.x,o.y,reduced.matches?0:undefined);g.restore();}}
 E.reveal(seen,pos.x,pos.y);const rk=pos.x+','+pos.y+','+v.dir;if(rk!==radarKey){radarKey=rk;E.draw(radar,seen,mapTiles,pos.x,pos.y,v.dir);}
 const gp=M.globalPosition(pos);$('coords').textContent=v.walking||d||route.length?'':('X: '+gp.x+' · Y: '+gp.y);
}
try{await Promise.all([HD.load(),C.load()]);if(!HD.ready()||!C.ready(look.body))throw Error('Arte incompleta');$('loading').hidden=true;requestAnimationFrame(frame);}catch(e){console.error(e);$('loadText').textContent='Não foi possível carregar o cenário. Atualize a página.';}
})();
