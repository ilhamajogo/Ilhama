/* Story uses the original Ilhama HD sprite library, no external illustrations. */
(function(root){'use strict';
const scenes=Object.freeze([
 {id:'storm',title:'O naufrágio',text:'Uma forte tempestade atingiu sua embarcação em alto-mar. A viagem que deveria ser tranquila mudou seu destino.',ms:6500},
 {id:'wreck',title:'Uma ilha desconhecida',text:'Ao amanhecer, você encontra os destroços na praia. Sem pertences ou provisões, precisa aprender a sobreviver.',ms:6500},
 {id:'awakening',title:'Um novo começo',text:'Um náufrago veterano encontrou você. Aprenda com ele a sobreviver e encontre o capitão para chegar à Grande Ilhama.',ms:7000}
]);
const ending=Object.freeze([{id:'ending',title:'Capítulo I concluído',text:'Você aprendeu a sobreviver. O capitão liberou sua passagem para a Grande Ilhama. A travessia estará disponível quando o novo mapa for aberto.',ms:9000}]);
function newSkills(){return {melee:0,aim:0,mining:0,gathering:0,smithing:0,building:0,taming:0,storyIntro:'pending'};}
function pending(p){return p?.skills?.storyIntro==='pending'&&!p.skills?.tutorial?.started;}
function acknowledge(p){if(p?.skills?.storyIntro!=='pending')return false;p.skills.storyIntro='seen';return true;}
function sequence(kind){return kind==='ending'?ending:scenes;}

// End the cinematic with the survivor still lying on the beach.
// The NPC approaches, then a short fade cuts directly to the playable world.
const restingJoints=[[112,99],[98,111],[68,115],[44,116],[22,119],[15,121],[47,111],[25,114],[18,116],[112,118],[123,121],[107,113],[119,117]];
function awakeningPose(time,reduced=false){
 return {dir:'right',action:'idle',frame:0,rig:true,joints:restingJoints.map(p=>p.slice()),tilt:.78};
}
function awakeningFade(time,reduced=false){
 if(reduced)return 0;
 const duration=scenes.find(s=>s.id==='awakening').ms;
 return Math.max(0,Math.min(1,(time-(duration-750))/750));
}
let wakeArt=null,wakeKey=null;
const skinBase={light:[238,193,154],warm:[212,153,95],medium:[177,120,79],brown:[136,87,57],deep:[90,59,46]};
function tint(rgb,f){return 'rgb('+rgb.map(v=>Math.round(Math.max(0,Math.min(255,v*f)))).join(',')+')';}
function wakeAssets(HD,look){
 const key=JSON.stringify(look||{});if(wakeArt&&wakeKey===key)return wakeArt;
 const c=document.createElement('canvas');c.width=96;c.height=128;const g=c.getContext('2d');g.imageSmoothingEnabled=false;
 if(!HD.character(g,look,'right',0,48,123,96,128,{action:'idle',frame:0},{}))return null;
 const female=look?.body==='female',head=document.createElement('canvas');head.width=42;head.height=38;
 // Original head pixels preserve the hairstyle, hair color and skin tint.
 head.getContext('2d').drawImage(c,26,8,42,38,0,0,42,38);
 wakeArt={head,female,skin:skinBase[look?.skin]||skinBase.warm,cloth:female?[180,152,123]:[100,73,49],tile:document.createElement('canvas')};
 wakeArt.tile.width=160;wakeArt.tile.height=128;wakeKey=key;return wakeArt;
}
function wakeRig(g,art,p){
 const [head,shoulder,hip,nk,na,nt,fk,fa,ft,ne,nh,fe,fh]=p.joints;
 const skin=art.skin,cloth=art.cloth;
 const dot=(v,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(v[0],v[1],r,0,Math.PI*2);g.fill();};
 function limb(a,b,w1,w2,rgb,dim=1){
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l;
  const poly=(r1,r2,off,color)=>{g.fillStyle=color;g.beginPath();g.moveTo(a[0]+nx*(r1+off),a[1]+ny*(r1+off));g.lineTo(b[0]+nx*(r2+off),b[1]+ny*(r2+off));g.lineTo(b[0]+nx*(-r2+off),b[1]+ny*(-r2+off));g.lineTo(a[0]+nx*(-r1+off),a[1]+ny*(-r1+off));g.closePath();g.fill();};
  poly(w1/2+.8,w2/2+.8,0,tint(rgb,.48*dim));dot(a,w1/2+.6,tint(rgb,.48*dim));dot(b,w2/2+.6,tint(rgb,.48*dim));
  poly(w1/2,w2/2,0,tint(rgb,.92*dim));dot(a,w1/2,tint(rgb,.92*dim));dot(b,w2/2,tint(rgb,.92*dim));
  poly(w1*.20,w2*.18,-w1*.16,tint(rgb,1.16*dim));
 }
 const mix=(a,b,u)=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];
 const leg=(k,a,t,dim)=>{const hem=mix(hip,k,.56);limb(k,a,9,6,skin,dim);limb(a,t,6,5,skin,dim);limb(hem,k,11,9,skin,dim);limb(hip,hem,17,13,cloth,dim);};
 const arm=(e,h,dim)=>{limb(shoulder,e,10,7,skin,dim);limb(e,h,7,5,skin,dim);dot(h,3.4,tint(skin,.85*dim));};
 leg(fk,fa,ft,.73);arm(fe,fh,.73);leg(nk,na,nt,1);
 limb(hip,shoulder,art.female?17:22,art.female?20:24,skin);
 limb(hip,mix(hip,shoulder,.22),21,19,cloth);
 if(art.female)limb(mix(hip,shoulder,.55),mix(hip,shoulder,.92),20,21,cloth);
 arm(ne,nh,1);limb(shoulder,mix(shoulder,head,.55),9,8,skin);
 g.save();g.translate(head[0],head[1]);g.rotate(p.tilt);g.drawImage(art.head,-22,-20);g.restore();
}
function drawAwakening(g,HD,look,cx,foot,cell,time,reduced){
 const p=awakeningPose(time,reduced),height=cell*1.185;
 const native=()=>HD.character(g,look,p.dir,0,cx,foot,cell*.79,height,{action:p.action,frame:p.frame},{});
 if(!p.rig||typeof document==='undefined'||!g.drawImage)return native();
 const art=wakeAssets(HD,look);if(!art)return native();
 const tg=art.tile.getContext('2d');tg.clearRect(0,0,160,128);tg.imageSmoothingEnabled=false;wakeRig(tg,art,p);
 const s=height/128;g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(art.tile,Math.round(cx-80*s),Math.round(foot-123*s),Math.round(160*s),Math.round(height));g.restore();return true;
}

function draw(g,HD,N,meta,world,player,id,time,reduced=false){
 if(!g||!HD?.ready()||!meta||!player)return false;
 const Q=root.IlhamaQuality,W=Q?.width(g.canvas)??g.canvas.width,H=Q?.height(g.canvas)??g.canvas.height,cell=64,tilt=.75,t=reduced?0:time/1000;
 const center=id==='storm'?{x:20,y:48}:id==='ending'?meta.departureBoat:meta.spawn;
 const cam={x:center.x-W/(2*cell)+.5,y:center.y-H/(2*cell*tilt)+.5};
 if(id==='wreck')cam.y+=1.25;
 const pt=o=>[(o.x-cam.x)*cell,(o.y-cam.y)*cell*tilt];
 if(Q)Q.begin(g);else g.setTransform(1,0,0,1,0,0);g.fillStyle='#245c70';g.fillRect(0,0,W,H);HD.terrain(g,meta.tiles,cam,W/cell,cell,tilt,time,reduced);
 const sprite=(key,o,w,h)=>{const [x,y]=pt(o);HD.sprite(g,key,x,y,cell,tilt,w,h);};
 if(id==='storm'){
  const x=W*.5,y=H*.59;g.save();g.translate(x,y);g.rotate(reduced?0:Math.sin(t*1.65)*.055);HD.sprite(g,'departure_ship',-cell/2,-cell*.75+Math.sin(t*2)*4,cell,tilt,5.4,4.05);g.restore();
  g.fillStyle='rgba(14,25,37,.56)';g.fillRect(0,0,W,H);
  if(!reduced){g.strokeStyle='rgba(190,211,220,.35)';g.lineWidth=1;g.beginPath();for(let i=0;i<68;i++){const x=(i*97+t*290)%W,y=(i*53+t*420)%H;g.moveTo(x,y);g.lineTo(x-12,y+24);}g.stroke();if(Math.floor(t*10)%47===21){g.fillStyle='rgba(190,210,230,.12)';g.fillRect(0,0,W,H);}}
 }else{
  const objects=[...(world?.trees||[]).filter(o=>!o.down).map(o=>({...o,sprite:'tree_medium'})),...(world?.resources||[]).filter(o=>o.visual&&!o.depleted).map(o=>({...o,sprite:o.visual})),{...meta.boat,sprite:'shipwreck',w:3.45,h:2.5875},...(meta.departureBoat?[{...meta.departureBoat,sprite:'departure_ship',w:4.3,h:3.225}]:[])];
  if(id==='awakening'){objects.push({...meta.spawn,character:true});const n=meta.npc||{x:meta.spawn.x-2,y:meta.spawn.y};const f=reduced?1:Math.min(1,t/3);objects.push({x:n.x+(meta.spawn.x-1-n.x)*f,y:n.y+(meta.spawn.y-n.y)*f,npc:true,walking:f<1});}
  for(const o of objects.sort((a,b)=>a.y-b.y)){const [x,y]=pt(o);if(x<-200||x>W+200||y<-180||y>H+180)continue;
   if(o.character)drawAwakening(g,HD,player.appearance,x+cell/2,y+cell*tilt,cell,time,reduced);
   else if(o.npc)N?.draw(g,'veteran',x+cell/2,y+cell*tilt,cell*1.185,time,reduced,'right',o.walking);
   else if(o.sprite==='shipwreck'&&HD.wreck)HD.wreck(g,x,y+cell*.24,cell,tilt,o.w,o.h);else sprite(o.sprite,o,o.w||1.4,o.h||1.8);
  }
 }
 const shade=g.createLinearGradient(0,0,0,H);shade.addColorStop(0,'rgba(5,15,20,.30)');shade.addColorStop(.52,'rgba(5,15,20,0)');shade.addColorStop(1,'rgba(5,15,20,.72)');g.fillStyle=shade;g.fillRect(0,0,W,H);if(id==='awakening'){const fade=awakeningFade(time,reduced);if(fade>0){g.fillStyle='rgba(0,0,0,'+fade+')';g.fillRect(0,0,W,H);}}return true;
}
const api={scenes,ending,sequence,newSkills,pending,acknowledge,awakeningPose,awakeningFade,draw};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaStory=api;
})(typeof window==='undefined'?globalThis:window);