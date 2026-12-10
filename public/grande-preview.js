/* Isolated playable terrain preview: no authentication, socket or writes to character data. */
(async function(){'use strict';
const $=id=>document.getElementById(id),base=window.IlhamaGrandeMap,M=window.IlhamaMapEditor?window.IlhamaMapEditor.create(base):base,HD=window.IlhamaHD,C=window.IlhamaCharacters,P=window.IlhamaMotion,E=window.IlhamaExploration,canvas=$('scene'),g=canvas.getContext('2d'),radar=$('mini').getContext('2d'),cell=64,tilt=.75,reduced=matchMedia('(prefers-reduced-motion: reduce)');
const q=new URLSearchParams(location.search),pick=(key,values,def)=>values.includes(q.get(key))?q.get(key):def;
const look={body:pick('body',['male','female'],'male'),skin:pick('skin',['original','light','warm','medium','brown','deep'],'original'),hairColor:pick('hairColor',['original','black','brown','blond','red','gray'],'original')};
let pos={...M.spawn},m=P.advance(null,pos,0),camera=null,last=0,held=null,pointer=null,keys=new Set(),route=[],radarKey='',statusTimer=0;
const seen=new Uint8Array(M.SECTOR*M.SECTOR),directions={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0],upLeft:[-1,-1],upRight:[1,-1],downLeft:[-1,1],downRight:[1,1]},keyDirs={ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right'};
let mapTiles=[],mapRevision=-1,editing=false,editCamera=null,stroke=null,hover=null,view=7;
const editor=!!window.IlhamaMapEditor&&!!$('editorToggle');
function refreshMap(){if(mapRevision===(M.revision??0))return;mapRevision=M.revision??0;mapTiles=M.tiles.slice();for(const p of M.dock)mapTiles[p.y*M.SECTOR+p.x]='dirt';radarKey='';}
refreshMap();
function say(t){$('status').textContent=t;clearTimeout(statusTimer);statusTimer=setTimeout(()=>$('status').textContent='Terreno de teste · sem NPCs, animais ou coleta.',2500);}
function resize(){const r=canvas.getBoundingClientRect(),v=E.viewport(view,r.width,r.height,tilt,cell);canvas.width=v.width;canvas.height=v.height;camera=null;g.imageSmoothingEnabled=false;}
window.addEventListener('resize',resize);document.addEventListener('fullscreenchange',resize);resize();
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{say('Tela cheia indisponível neste navegador.');}};
function clear(){held=null;pointer=null;keys.clear();route=[];}
window.addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
function stepTo(t,now){if(!M.canStep(pos,t))return false;pos={...t};m=P.advance(m,pos,now,Math.abs(m.to.x-t.x)&&Math.abs(m.to.y-t.y)?425:300);return true;}
function stepDir(d,now){const v=directions[d];if(!v)return false;return stepTo({x:pos.x+v[0],y:pos.y+v[1]},now);}
for(const b of document.querySelectorAll('[data-d]')){b.addEventListener('pointerdown',e=>{e.preventDefault();route=[];held=b.dataset.d;pointer=e.pointerId;b.setPointerCapture(e.pointerId);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,e=>{if(pointer===e.pointerId){held=null;pointer=null;}});}
window.addEventListener('keydown',e=>{const d=keyDirs[e.key];if(!d)return;e.preventDefault();route=[];keys.add(d);});window.addEventListener('keyup',e=>{if(keyDirs[e.key])keys.delete(keyDirs[e.key]);});
$('reset').onclick=()=>{clear();const p=M.walkable(M.spawn.x,M.spawn.y)?M.spawn:M.nearest?.(M.spawn);if(!p){say('O mapa não possui área caminhável.');return;}pos={...p};m=P.advance(null,pos,performance.now());camera=null;editCamera=null;radarKey='';};
canvas.addEventListener('pointerup',e=>{if(editing||!camera)return;const r=canvas.getBoundingClientRect(),t=P.tile((e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height,camera,cell,tilt);route=M.path(pos,t);if(!route.length&&(pos.x!==t.x||pos.y!==t.y))say('Área sem passagem ou ainda não disponível.');});
function shadow(x,y,w,h){g.fillStyle='#12291e44';g.beginPath();g.ellipse(x+cell/2,y+cell*tilt-2,cell*w,cell*h,0,0,Math.PI*2);g.fill();}
function dockTile(p){const [x,y]=P.screen(p.x,p.y,camera,cell,tilt),h=cell*tilt;g.fillStyle='#422f20';g.fillRect(x,y+4,cell,h);g.fillStyle='#936f43';g.fillRect(x,y,cell,h-2);for(let j=0;j<5;j++){g.fillStyle=['#a47d4b','#997247','#b18a57','#9c774a','#a78250'][j];g.fillRect(x+1,y+j*h/5+1,cell-2,h/5-2);g.fillStyle='#63472e';g.fillRect(x+3,y+j*h/5+3,2,2);g.fillRect(x+cell-5,y+j*h/5+3,2,2);}if((p.x===18||p.x===22)&&p.y%2===1){g.fillStyle='#4b3423';g.fillRect(x+(p.x===18?3:cell-9),y-6,6,h+6);g.fillStyle='#bb925c';g.fillRect(x+(p.x===18?3:cell-9),y-8,6,4);}}
function updateEditor(){if(!editor)return;$('editorUndo').disabled=!M.canUndo;$('editorRedo').disabled=!M.canRedo;refreshMap();}
function safePosition(){if(M.walkable(pos.x,pos.y))return true;const p=M.nearest?.(pos);if(!p)return false;pos={...p};m=P.advance(null,pos,performance.now());camera=null;return true;}
function setEdit(value){if(!value&&!safePosition()){say('Pinte uma área caminhável antes de jogar.');return;}clear();editing=value;editCamera=value&&camera?{...camera}:null;stroke=null;hover=null;$('editorPanel').hidden=!value;$('editorToggle').textContent=value?'Testar jogando':'Editar mapa';$('editorToggle').setAttribute('aria-pressed',String(value));updateEditor();}
function tileAt(e){if(!camera)return null;const r=canvas.getBoundingClientRect();return P.tile((e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height,camera,cell,tilt);}
function addPoint(t){if(!t||!stroke)return;const a=stroke.last||t,dx=t.x-a.x,dy=t.y-a.y,n=Math.max(Math.abs(dx),Math.abs(dy),1);for(let i=0;i<=n;i++){const x=Math.round(a.x+dx*i/n),y=Math.round(a.y+dy*i/n);if(M.valid(x,y))stroke.points.set(x+','+y,{x,y});}stroke.last=t;hover=t;}
if(editor){
 $('editorToggle').onclick=()=>{if(!editing&&mapRevision===0){/* empty initial draft */}setEdit(!editing);};
 $('editorUndo').onclick=()=>{M.undo();updateEditor();};$('editorRedo').onclick=()=>{M.redo();updateEditor();};
 $('editorSave').onclick=()=>{try{M.save(localStorage);say('Rascunho salvo neste navegador.');}catch{say('Não foi possível salvar. Exporte uma cópia.');}};
 $('editorLoad').onclick=()=>{try{if(M.load(localStorage))say('Rascunho recuperado.');else say('Nenhuma alteração recuperada.');updateEditor();}catch(e){say(e.message);}};
 $('editorReset').onclick=()=>{if(confirm('Restaurar o mapa inicial? O rascunho salvo não será apagado.')){M.reset();updateEditor();}};
 $('editorExport').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(M.snapshot(),null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='ilhama-porto-06-23.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 $('editorImport').onclick=()=>$('editorFile').click();$('editorFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>500000)throw Error('Arquivo muito grande.');M.replace(JSON.parse(await f.text()));updateEditor();say('Mapa importado no rascunho.');}catch(err){say(err.message);}};
 $('zoomOut').onclick=()=>{view=E.zoom(view,1);resize();editCamera=null;};$('zoomIn').onclick=()=>{view=E.zoom(view,-1);resize();editCamera=null;};
 canvas.addEventListener('pointerdown',e=>{if(!editing||stroke)return;e.preventDefault();stroke={id:e.pointerId,points:new Map(),last:null};canvas.setPointerCapture(e.pointerId);addPoint(tileAt(e));});
 canvas.addEventListener('pointermove',e=>{if(!editing)return;hover=tileAt(e);if(stroke?.id===e.pointerId)addPoint(hover);});
 canvas.addEventListener('pointerup',e=>{if(stroke?.id!==e.pointerId)return;addPoint(tileAt(e));const points=[...stroke.points.values()];stroke=null;try{M.brush(points,$('editorTool').value,Number($('editorSize').value));updateEditor();}catch(err){say(err.message);}});
 canvas.addEventListener('pointercancel',e=>{if(stroke?.id===e.pointerId)stroke=null;});
 canvas.addEventListener('lostpointercapture',e=>{if(stroke?.id===e.pointerId)stroke=null;});
 updateEditor();
}
function frame(now){requestAnimationFrame(frame);if(document.hidden||now-last<1000/30-1)return;const elapsed=now-last;last=now;const motion=P.position(m,now),d=held||P.keyboardDirection([...keys]);if(!editing&&!motion.walking){if(d){route=[];stepDir(d,now);}else if(route.length){const t=route.shift();if(!stepTo(t,now))route=[];}}
 const v=P.position(m,now),goal={x:v.x-(canvas.width/cell-1)/2,y:v.y-(canvas.height/(cell*tilt)-1)/2};if(editing){editCamera=editCamera||camera||goal;if(d&&!stroke){const [dx,dy]=directions[d];const delta=Math.min(60,elapsed)*.008;editCamera={x:P.clamp(editCamera.x+dx*delta,-4,M.SECTOR-2),y:P.clamp(editCamera.y+dy*delta,-4,M.SECTOR-2)};}camera={...editCamera};}else camera=P.followCamera(camera,goal,elapsed);
 g.setTransform(1,0,0,1,0,0);g.fillStyle='#245c70';g.fillRect(0,0,canvas.width,canvas.height);HD.terrain(g,M.tiles,camera,canvas.width/cell,cell,tilt,now,reduced.matches);
 const visible=o=>o.x>=camera.x-3&&o.y>=camera.y-3&&o.x<camera.x+canvas.width/cell+3&&o.y<camera.y+canvas.height/(cell*tilt)+3;
 for(const p of M.dock)if(visible(p))dockTile(p);
 const objects=[...M.decor.filter(visible),...(M.ship?[{...M.ship,ship:true}]:[]),...(!editing?[{...v,player:true}]:[])].sort((a,b)=>a.y-b.y);
 for(const o of objects){if(!visible(o))continue;const [x,y]=P.screen(o.x,o.y,camera,cell,tilt);if(o.player){shadow(x,y,.24,.09);const pose=C.pose({walking:v.walking,elapsed:now,reduced:reduced.matches&&!v.walking});HD.character(g,look,v.dir||'down',0,x+cell/2,y+cell*tilt,cell*.79,cell*1.185,pose,{});}else if(o.ship||o.id==='departure_ship'){HD.sprite(g,'departure_ship',x,y,cell,tilt,4.3,3.225);}else{g.save();if(o.solid)shadow(x,y,o.w*.29,.14);if(o.solid&&Math.abs(o.x-v.x)<1.25&&o.y>=v.y-.25&&o.y-v.y<2)g.globalAlpha=.48;HD.sway(g,o.id,x,y,cell,tilt,o.w,o.h,now,o.x,o.y,reduced.matches?0:undefined);g.restore();}}
 if(editing){g.save();g.strokeStyle='#f2e5bd44';g.lineWidth=.75;for(let y=Math.max(0,Math.floor(camera.y));y<Math.min(M.SECTOR,Math.ceil(camera.y+canvas.height/(cell*tilt)));y++)for(let x=Math.max(0,Math.floor(camera.x));x<Math.min(M.SECTOR,Math.ceil(camera.x+canvas.width/cell));x++){const [px,py]=P.screen(x,y,camera,cell,tilt);g.strokeRect(px,py,cell,cell*tilt);}const points=stroke?[...stroke.points.values()]:hover&&M.valid(hover.x,hover.y)?[hover]:[];const size=Number($('editorSize').value),offset=Math.floor((size-1)/2);g.fillStyle='#e0ca7433';g.strokeStyle='#ffe28b';for(const p of points){const [x,y]=P.screen(p.x-offset,p.y-offset,camera,cell,tilt);g.fillRect(x,y,cell*size,cell*tilt*size);g.strokeRect(x,y,cell*size,cell*tilt*size);}g.restore();}
 E.reveal(seen,pos.x,pos.y);const rk=pos.x+','+pos.y+','+v.dir;if(rk!==radarKey){radarKey=rk;E.draw(radar,seen,mapTiles,pos.x,pos.y,v.dir);}
 const gp=M.globalPosition(editing?(hover&&M.valid(hover.x,hover.y)?hover:{x:Math.max(0,Math.min(M.SECTOR-1,Math.floor(camera.x+canvas.width/cell/2))),y:Math.max(0,Math.min(M.SECTOR-1,Math.floor(camera.y+canvas.height/(cell*tilt)/2)))}):pos);$('coords').textContent=!editing&&(v.walking||d||route.length)?'':('X: '+gp.x+' · Y: '+gp.y);
}
try{await Promise.all([HD.load(),C.load()]);if(!HD.ready()||!C.ready(look.body))throw Error('Arte incompleta');$('loading').hidden=true;requestAnimationFrame(frame);}catch(e){console.error(e);$('loadText').textContent='Não foi possível carregar o cenário. Atualize a página.';}
})();
