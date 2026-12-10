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

// Cinematic only: use the approved side-view collection poses in reverse.
// A low, curled resting pose is made from the native hands-on-ground frame;
// only its torso/leg bands are articulated, never the complete actor rotated.
const clamp01=v=>Math.max(0,Math.min(1,v));
const smooth=v=>{v=clamp01(v);return v*v*(3-2*v);};
function awakeningPose(time,reduced=false){
 const t=Math.max(0,Number(time)||0);
 if(reduced||t>=3950)return {dir:'down',action:'idle',frame:0,rest:0};
 if(t<2300)return {dir:'right',action:'collect',frame:2,rest:1-smooth((t-650)/1650)};
 if(t<2650)return {dir:'right',action:'collect',frame:2,rest:0};
 if(t<3150)return {dir:'right',action:'collect',frame:1,rest:0};
 if(t<3650)return {dir:'right',action:'collect',frame:0,rest:0};
 return {dir:'right',action:'idle',frame:0,rest:0};
}
let wakeCanvas=null,wakeKey=null;
function drawAwakening(g,HD,look,cx,foot,cell,time,reduced){
 const p=awakeningPose(time,reduced),height=cell*1.185;
 const native=()=>HD.character(g,look,p.dir,0,cx,foot,cell*.79,height,{action:p.action,frame:p.frame},{});
 if(!p.rest||typeof document==='undefined'||!g.transform||!g.drawImage)return native();
 // Preserve the original skin, hair and silhouette by sampling the same
 // renderer at the atlas's native resolution, cached for this appearance.
 const key=JSON.stringify(look||{});
 if(!wakeCanvas||wakeKey!==key){
  const c=document.createElement('canvas');c.width=96;c.height=128;
  const cg=c.getContext('2d');cg.imageSmoothingEnabled=false;
  if(!HD.character(cg,look,'right',0,48,123,96,128,{action:'collect',frame:2},{}))return native();
  wakeCanvas=c;wakeKey=key;
 }
 const r=p.rest,s=height/128;
 // Head stays full-sized; shoulders, hips and bent legs independently
 // straighten from a low resting position to the unmodified crouch.
 const bands=[[0,86,14,14,26,26],[86,104,14,-11,26,10],[104,128,-11,-23,10,0]];
 g.save();g.translate(cx-48*s,foot-123*s);g.scale(s,s);g.imageSmoothingEnabled=false;
 for(const [a,b,xa,xb,ya,yb] of bands){
  const dx=(xb-xa)*r/(b-a),dy=1+(yb-ya)*r/(b-a);
  g.save();g.transform(1,0,dx,dy,xa*r-dx*a,ya*r+(1-dy)*a);
  g.drawImage(wakeCanvas,0,a,96,b-a,0,a,96,b-a);g.restore();
 }
 g.restore();return true;
}

function draw(g,HD,N,meta,world,player,id,time,reduced=false){
 if(!g||!HD?.ready()||!meta||!player)return false;
 const W=g.canvas.width,H=g.canvas.height,cell=64,tilt=.75,t=reduced?0:time/1000;
 const center=id==='storm'?{x:20,y:48}:id==='ending'?meta.departureBoat:meta.spawn;
 const cam={x:center.x-W/(2*cell)+.5,y:center.y-H/(2*cell*tilt)+.5};
 if(id==='wreck')cam.y+=1.25;
 const pt=o=>[(o.x-cam.x)*cell,(o.y-cam.y)*cell*tilt];
 g.setTransform(1,0,0,1,0,0);g.fillStyle='#245c70';g.fillRect(0,0,W,H);HD.terrain(g,meta.tiles,cam,W/cell,cell,tilt,time,reduced);
 const sprite=(key,o,w,h)=>{const [x,y]=pt(o);HD.sprite(g,key,x,y,cell,tilt,w,h);};
 if(id==='storm'){
  const x=W*.5,y=H*.59;g.save();g.translate(x,y);g.rotate(reduced?0:Math.sin(t*1.65)*.055);HD.sprite(g,'departure_ship',-cell/2,-cell*.75+Math.sin(t*2)*4,cell,tilt,5.4,4.05);g.restore();
  g.fillStyle='rgba(14,25,37,.56)';g.fillRect(0,0,W,H);
  if(!reduced){g.strokeStyle='rgba(190,211,220,.35)';g.lineWidth=1;g.beginPath();for(let i=0;i<68;i++){const x=(i*97+t*290)%W,y=(i*53+t*420)%H;g.moveTo(x,y);g.lineTo(x-12,y+24);}g.stroke();if(Math.floor(t*10)%47===21){g.fillStyle='rgba(190,210,230,.12)';g.fillRect(0,0,W,H);}}
 }else{
  const objects=[...(world?.trees||[]).filter(o=>!o.down).map(o=>({...o,sprite:'tree_medium'})),...(world?.resources||[]).filter(o=>o.visual&&!o.depleted).map(o=>({...o,sprite:o.visual})),{...meta.boat,sprite:'shipwreck',w:3.8,h:2.7},...(meta.departureBoat?[{...meta.departureBoat,sprite:'departure_ship',w:4.3,h:3.225}]:[])];
  if(id==='awakening'){objects.push({...meta.spawn,character:true});const n=meta.npc||{x:meta.spawn.x-2,y:meta.spawn.y};const f=reduced?1:Math.min(1,t/3);objects.push({x:n.x+(meta.spawn.x-1-n.x)*f,y:n.y+(meta.spawn.y-n.y)*f,npc:true,walking:f<1});}
  for(const o of objects.sort((a,b)=>a.y-b.y)){const [x,y]=pt(o);if(x<-200||x>W+200||y<-180||y>H+180)continue;
   if(o.character)drawAwakening(g,HD,player.appearance,x+cell/2,y+cell*tilt,cell,time,reduced);
   else if(o.npc)N?.draw(g,'veteran',x+cell/2,y+cell*tilt,cell*1.185,time,reduced,'right',o.walking);
   else sprite(o.sprite,o,o.w||1.4,o.h||1.8);
  }
 }
 const shade=g.createLinearGradient(0,0,0,H);shade.addColorStop(0,'rgba(5,15,20,.30)');shade.addColorStop(.52,'rgba(5,15,20,0)');shade.addColorStop(1,'rgba(5,15,20,.72)');g.fillStyle=shade;g.fillRect(0,0,W,H);return true;
}
const api={scenes,ending,sequence,newSkills,pending,acknowledge,awakeningPose,draw};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaStory=api;
})(typeof window==='undefined'?globalThis:window);