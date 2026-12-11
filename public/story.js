/* Story uses the original Ilhama HD sprite library, no external illustrations. */
(function(root){'use strict';
const scenes=Object.freeze([
 {id:'storm',title:'A tempestade',text:'Em alto-mar, o vento mudou. Ondas enormes cercaram a embarcação.',ms:6500},
 {id:'impact',title:'O naufrágio',text:'A tempestade ficou mais forte. A embarcação perdeu o controle e foi arrastada pela correnteza.',ms:6500},
 {id:'wreck',title:'Uma ilha desconhecida',text:'Ao amanhecer, restavam apenas os destroços na costa de uma pequena ilha desconhecida.',ms:5500},
 {id:'awakening',title:'Um novo começo',text:'Você desperta na praia. Um náufrago veterano se aproxima: com sua ajuda, aprenda a sobreviver.',ms:10500}
]);
const ending=Object.freeze([{id:'ending',title:'Capítulo I concluído',text:'Você aprendeu a sobreviver. O barqueiro liberou sua passagem para a Grande Ilhama. A travessia estará disponível quando o novo mapa for aberto.',ms:9000}]);
function newSkills(){return {melee:0,aim:0,mining:0,gathering:0,smithing:0,building:0,taming:0,storyIntro:'pending'};}
function pending(p){return p?.skills?.storyIntro==='pending'&&!p.skills?.tutorial?.started;}
function acknowledge(p){if(p?.skills?.storyIntro!=='pending')return false;p.skills.storyIntro='seen';return true;}
function sequence(kind){return kind==='ending'?ending:scenes;}

// The five official awakening poses share the original character atlas and colors.
const wakeNames=['01_deitado','02_apoio','03_sentado','04_levantando','05_em_pe'];
const wakeCache=new Map(),wakeLoading=new Map(),wakeFailed=new Set();
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
function awakeningPose(time,reduced=false){
 const t=reduced?0:Math.max(0,time);
 if(t<2600)return {phase:'wake',frame:0,walk:0};
 if(t<3500)return {phase:'wake',frame:1,walk:0};
 if(t<4500)return {phase:'wake',frame:2,walk:0};
 if(t<5400)return {phase:'wake',frame:3,walk:0};
 if(t<6500)return {phase:'wake',frame:4,walk:0};
 if(t<8700)return {phase:'walk',frame:Math.floor((t-6500)/130)%4,walk:smooth((t-6500)/2200)};
 return {phase:'talk',frame:0,walk:1};
}
function awakeningFade(time,reduced=false){
 if(reduced)return 0;
 const duration=scenes.find(s=>s.id==='awakening').ms;
 return clamp((time-duration+750)/750);
}
function wakeKey(look){return JSON.stringify([look?.body||'male',look?.skin,look?.hairStyle,look?.hairColor]);}
function bounds(c){
 const a=c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c.width,c.height).data;
 let l=c.width,r=-1,t=c.height,b=-1;
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(a[(y*c.width+x)*4+3]>24){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
 return r<l?{l:0,r:c.width-1,t:0,b:c.height-1}:{l,r,t,b};
}
function prepare(look={}){
 const A=root.IlhamaSpriteAtlas,key=wakeKey(look);
 if(!A||typeof document==='undefined')return Promise.resolve(null);
 if(wakeCache.has(key))return Promise.resolve(wakeCache.get(key));if(wakeFailed.has(key))return Promise.resolve(null);
 if(wakeLoading.has(key))return wakeLoading.get(key);
 const task=A.loadGroup('03_despertar_previa',look.body||'male').then(p=>{
  const frames=wakeNames.map(name=>{const c=A.tile(p,name,look);return {c,b:bounds(c)};});
  const stand=frames[4].b,entry={frames,standHeight:Math.max(1,stand.b-stand.t+1)};
  if(wakeCache.size>=6)wakeCache.delete(wakeCache.keys().next().value);
  wakeCache.set(key,entry);return entry;
 }).catch(()=>{wakeFailed.add(key);return null;}).finally(()=>wakeLoading.delete(key));
 wakeLoading.set(key,task);return task;
}
function direction(dx,dy){return Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');}
function drawAwakening(g,HD,look,cx,foot,cell,p,dir){
 const height=cell*1.185;
 if(p.phase!=='wake')return HD.character(g,look,dir,p.phase==='walk'?p.frame+1:0,cx,foot,cell*.79,height,{action:p.phase==='walk'?'walk':'idle',frame:p.frame},{});
 const art=wakeCache.get(wakeKey(look));
 if(art){const {c,b}=art.frames[p.frame],s=height*.90/art.standHeight;
  g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  g.drawImage(c,Math.round(cx-(b.l+b.r+1)*s/2),Math.round(foot-(b.b+1)*s),Math.round(c.width*s),Math.round(c.height*s));g.restore();return true;
 }
 // While the official atlas loads, reuse the complete original character sprite, never a fabricated body.
 if(p.frame===0){g.save();g.translate(cx,foot);g.rotate(-Math.PI/2);const result=HD.character(g,look,'right',0,0,0,cell*.79,height,{action:'idle',frame:0},{});g.restore();return result;}
 return HD.character(g,look,dir,0,cx,foot,cell*.79,height,{action:'idle',frame:0},{});
}
// All sea colors and details come from the in-game HD texture, not flat polygon bands.
function shipPlan(W,H,time,impact,reduced=false){
 const t=reduced?0:Math.max(0,time)/1000,p=reduced?(impact?.42:0):clamp(time/6500),s=impact?smooth(p):0;
 return {x:W*.5+Math.sin(t*.71)*W*.014+(impact?W*.045*s:0),y:H*.48+Math.sin(t*1.9)*(impact?10:5)+H*.19*s,w:Math.min(W*.54,H*.88),h:H*.67,angle:Math.sin(t*1.65)*(impact?.12:.055)+s*.24,progress:p};
}
function storm(g,HD,meta,W,H,cell,tilt,time,impact,reduced){
 const t=reduced?0:Math.max(0,time)/1000,p=shipPlan(W,H,time,impact,reduced),power=impact?.92:.36;
 if(!HD.storySea?.(g,W,H,time,power,reduced)){
  // Use the same sea renderer even if the standalone texture has not been prepared yet.
  HD.terrain(g,meta.tiles,{x:60,y:60},W/cell,cell,tilt,time,reduced);
 }
 const light=g.createLinearGradient(0,0,0,H);light.addColorStop(0,'rgba(6,15,27,.58)');light.addColorStop(.45,'rgba(10,24,37,.23)');light.addColorStop(1,'rgba(6,18,28,.48)');g.fillStyle=light;g.fillRect(0,0,W,H);
 const wash=(front)=>{
  // Short broken foam streaks, layered over the textured swells and moving continuously.
  for(let i=0;i<(impact?110:65);i++){
   const fx=((i*83.37+t*(18+i%5*3))%(W+60)+W+60)%(W+60)-30,fy=(i*41.71+t*(12+i%7))%H;
   if(front?(fy<p.y+p.h*.37||Math.abs(fx-p.x)>p.w*.62):(fy>p.y+p.h*.39&&Math.abs(fx-p.x)<p.w*.55))continue;
   const v=.5+.5*Math.sin(i*2.31+t*2.6),l=(5+i%10)*(1+power*.7);
   g.globalAlpha=(front?.22:.10)*v*(1+power*.45);g.strokeStyle='#d5eff1';g.lineWidth=1+v;
   g.beginPath();g.moveTo(fx,fy);g.lineTo(fx+l*.55,fy-Math.sin(i+t)*2);g.lineTo(fx+l,fy+1);g.stroke();
  }g.globalAlpha=1;
 };
 wash(false);
 g.save();try{g.translate(p.x,p.y);g.rotate(p.angle);
  // Preserve the exact approved boat proportions and never crop the full ship in scene one.
  if(!HD.storyShip?.(g,0,0,p.w,p.h))HD.sprite(g,'story_ship',-cell/2,p.h/2-cell*tilt,cell,tilt,p.w/cell,p.h/cell);
 }finally{g.restore();}
 if(impact){wash(true);
  // A translucent crest and scattered spray overlap the hull only in the sinking scene.
  const sprayY=p.y+p.h*.37,alpha=.08+.22*smooth(p.progress);
  const fog=g.createLinearGradient(0,sprayY-18,0,sprayY+38);fog.addColorStop(0,'rgba(65,130,151,0)');fog.addColorStop(.45,'rgba(122,191,202,'+alpha+')');fog.addColorStop(1,'rgba(30,87,109,0)');g.fillStyle=fog;g.fillRect(p.x-p.w*.58,sprayY-18,p.w*1.16,56);
 }
 if(!reduced){g.beginPath();for(let i=0;i<(impact?115:75);i++){const x=(i*97.3+t*240)%(W+40),y=(i*53.7+t*380)%(H+32),l=11+i%16;g.moveTo(x,y);g.lineTo(x-l*.55,y+l);}g.strokeStyle='rgba(205,225,236,.29)';g.lineWidth=1;g.stroke();
  const flash=Math.max(0,1-Math.abs((t%3.9)-1.7)/.12);if(flash){g.fillStyle='rgba(211,228,246,'+flash*.16+')';g.fillRect(0,0,W,H);}
 }
 if(impact){const fade=smooth((p.progress-.88)/.12);if(fade){g.fillStyle='rgba(6,17,24,'+fade+')';g.fillRect(0,0,W,H);}}
}
function validPoint(o){return !!o&&Number.isFinite(o.x)&&Number.isFinite(o.y);}
function beachPoint(meta,player){
 if(validPoint(meta?.spawn))return meta.spawn;
 if(validPoint(player))return {x:player.x,y:player.y};
 const tiles=meta?.tiles;
 if(Array.isArray(tiles)){const n=Math.round(Math.sqrt(tiles.length)),i=tiles.findIndex(t=>t==='sand');if(n>0&&i>=0)return {x:i%n,y:Math.floor(i/n)};}
 return {x:20,y:29};
}
function draw(g,HD,N,meta,world,player,id,time,reduced=false){
 if(!g||!HD?.ready()||!meta||!player)return false;
 const Q=root.IlhamaQuality,W=Q?.width(g.canvas)??g.canvas.width,H=Q?.height(g.canvas)??g.canvas.height,cell=64,tilt=.75,t=reduced?0:time/1000;
 if(Q)Q.begin(g);else g.setTransform(1,0,0,1,0,0);
 if(id!=='ending')prepare(player.appearance);
 if(id==='storm'||id==='impact'){storm(g,HD,meta,W,H,cell,tilt,time,id==='impact',reduced);}
 else{
 const spawn=beachPoint(meta,player),center=id==='ending'&&validPoint(meta.departureBoat)?meta.departureBoat:id==='wreck'&&validPoint(meta.boat)?meta.boat:spawn;
 const cam={x:center.x-W/(2*cell)+.5,y:center.y-H/(2*cell*tilt)+.5};
 if(id==='wreck')cam.y-=.65;
 const pt=o=>[(o.x-cam.x)*cell,(o.y-cam.y)*cell*tilt];
 g.fillStyle='#245c70';g.fillRect(0,0,W,H);HD.terrain(g,meta.tiles,cam,W/cell,cell,tilt,time,reduced,!!meta.islandRevision);
 const sprite=(key,o,w,h)=>{const [x,y]=pt(o);HD.sprite(g,key,x,y,cell,tilt,w,h);};
 const objects=[...(world?.trees||[]).filter(o=>!o.down).map(o=>({...o,sprite:'tree_medium'})),...(world?.resources||[]).filter(o=>o.visual&&!o.depleted).map(o=>({...o,sprite:o.visual})),...(meta.boat?[{...meta.boat,sprite:'shipwreck',w:3.45,h:2.5875}]:[]),...(meta.departureBoat?[{...meta.departureBoat,sprite:'story_ship',w:4.3,h:3.225}]:[])];
 if(id==='ending'&&validPoint(meta.captain))objects.push({...meta.captain,npc:true,npcId:'captain',walking:false,dir:meta.captain.dir||'down'});
 if(id==='awakening'){
  const p=awakeningPose(time,reduced),s=spawn,n=validPoint(meta.npc)?meta.npc:(world?.npcs||[]).find(o=>o.id==='veteran'&&validPoint(o))||{x:s.x-2,y:s.y};
  const dx=n.x-s.x,dy=n.y-s.y,d=Math.hypot(dx,dy)||1,ux=dx/d,uy=dy/d;
  const near=Math.min(d,1.65),approach=reduced?1:smooth(t/3.1),nx=n.x+(s.x+ux*near-n.x)*approach,ny=n.y+(s.y+uy*near-n.y)*approach;
  const step=Math.max(0,near-.92)*p.walk;
  objects.push({x:s.x+ux*step,y:s.y+uy*step,character:true,pose:p,dir:direction(ux,uy)});
  objects.push({x:nx,y:ny,npc:true,walking:approach<1,dir:direction(-ux,-uy)});
 }
 for(const o of objects.filter(validPoint).sort((a,b)=>a.y-b.y)){const [x,y]=pt(o);if(x<-200||x>W+200||y<-180||y>H+180)continue;
  if(o.character)drawAwakening(g,HD,player.appearance,x+cell/2,y+cell*tilt,cell,o.pose,o.dir);
  else if(o.npc)N?.draw(g,o.npcId||'veteran',x+cell/2,y+cell*tilt,cell*1.185,time,reduced,o.dir,o.walking,HD,{near:!o.walking});
  else if(o.sprite==='shipwreck'&&HD.wreck)HD.wreck(g,x,y+cell*.24,cell,tilt,o.w,o.h);else sprite(o.sprite,o,o.w||1.4,o.h||1.8);
 }
 if(id==='wreck'&&!reduced){const fade=1-smooth(time/1000);if(fade){g.fillStyle='rgba(6,17,24,'+fade+')';g.fillRect(0,0,W,H);}}
 }
 const shade=g.createLinearGradient(0,0,0,H);shade.addColorStop(0,'rgba(5,15,20,.22)');shade.addColorStop(.52,'rgba(5,15,20,0)');shade.addColorStop(1,'rgba(5,15,20,.55)');g.fillStyle=shade;g.fillRect(0,0,W,H);
 // Keep the beach visible to the very last frame; the actual playable scene is already prepared behind it.
 return true;
}
const api={scenes,ending,sequence,newSkills,pending,acknowledge,awakeningPose,awakeningFade,shipPlan,beachPoint,prepare,draw};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaStory=api;
})(typeof window==='undefined'?globalThis:window);
