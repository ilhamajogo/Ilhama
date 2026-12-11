/* Story uses the original Ilhama HD sprite library, no external illustrations. */
(function(root){'use strict';
const scenes=Object.freeze([
 {id:'storm',title:'A tempestade',text:'Em alto-mar, o vento mudou. Ondas enormes cercaram a embarcação.',ms:6500},
 {id:'impact',title:'O naufrágio',text:'A tempestade ficou mais forte. A embarcação perdeu o controle e foi arrastada pela correnteza.',ms:6500},
 {id:'wreck',title:'Uma ilha desconhecida',text:'Ao amanhecer, restavam apenas os destroços na costa de uma pequena ilha desconhecida.',ms:5500},
 {id:'awakening',title:'Um novo começo',text:'Você desperta na praia. Um náufrago veterano se aproxima: com sua ajuda, aprenda a sobreviver.',ms:10500}
]);
const ending=Object.freeze([{id:'ending',title:'Capítulo I concluído',text:'Você aprendeu a sobreviver. O capitão liberou sua passagem para a Grande Ilhama. A travessia estará disponível quando o novo mapa for aberto.',ms:9000}]);
function newSkills(){return {melee:0,aim:0,mining:0,gathering:0,smithing:0,building:0,taming:0,storyIntro:'pending'};}
function pending(p){return p?.skills?.storyIntro==='pending'&&!p.skills?.tutorial?.started;}
function acknowledge(p){if(p?.skills?.storyIntro!=='pending')return false;p.skills.storyIntro='seen';return true;}
function sequence(kind){return kind==='ending'?ending:scenes;}

// The five official awakening poses share the original character atlas and colors.
const wakeNames=['01_deitado','02_apoio','03_sentado','04_levantando','05_em_pe'];
const wakeCache=new Map(),wakeLoading=new Map();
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
 if(wakeCache.has(key))return Promise.resolve(wakeCache.get(key));
 if(wakeLoading.has(key))return wakeLoading.get(key);
 const task=A.loadGroup('03_despertar_previa',look.body||'male').then(p=>{
  const frames=wakeNames.map(name=>{const c=A.tile(p,name,look);return {c,b:bounds(c)};});
  const stand=frames[4].b,entry={frames,standHeight:Math.max(1,stand.b-stand.t+1)};
  if(wakeCache.size>=6)wakeCache.delete(wakeCache.keys().next().value);
  wakeCache.set(key,entry);return entry;
 }).catch(()=>null).finally(()=>wakeLoading.delete(key));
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
function ocean(g,W,H,t,impact,reduced){
 const z=reduced?(impact?.72:.15):t;
 const sky=g.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#101e2c');sky.addColorStop(.33,'#344852');sky.addColorStop(.34,'#173c4c');sky.addColorStop(1,'#102a39');g.fillStyle=sky;g.fillRect(0,0,W,H);
 // Distinct moving ocean bands, with distant cloud cover and whitecaps.
 const wave=(y,a,phase,color,foam=false)=>{
  g.beginPath();g.moveTo(0,H);for(let x=0;x<=W+16;x+=16){const yy=y+Math.sin(x/43+phase)*a+Math.sin(x/91-phase*.6)*a*.48;g.lineTo(x,yy);}g.lineTo(W,H);g.closePath();g.fillStyle=color;g.fill();
  if(foam){g.beginPath();for(let x=0;x<=W+16;x+=16){const yy=y+Math.sin(x/43+phase)*a+Math.sin(x/91-phase*.6)*a*.48;if(x===0)g.moveTo(x,yy);else g.lineTo(x,yy);}g.strokeStyle='rgba(200,222,224,.42)';g.lineWidth=2;g.stroke();}
 };
 for(let i=0;i<7;i++)wave(H*(.36+i*.09),3+i*(impact?2.8:1.65),i*.83-z*(1.1+i*.1),i%2?'#214b5a':'#285461',i>2);
 return wave;
}
function storm(g,HD,W,H,cell,tilt,time,impact,reduced){
 const t=reduced?0:time/1000,progress=reduced?(impact?.65:.2):clamp(time/6500),wave=ocean(g,W,H,t,impact,reduced);
 const force=impact?1:0,x=W*.5+(impact?progress*W*.10:Math.sin(t*.65)*W*.025),y=H*.60+Math.sin(t*2.1)*(impact?16:9)+force*smooth(progress)*H*.19;
 g.save();g.translate(x,y);g.rotate((impact?.16:0)+Math.sin(t*1.8)*(impact?.14:.075)+force*smooth(progress)*.22);
 HD.sprite(g,'departure_ship',-cell/2,cell*.75,cell,tilt,5.8,4.35);g.restore();
 // Foreground swells partially cover the hull, especially as the ship is overwhelmed.
 wave(H*(impact?.65:.78),impact?24:13,1.3-t*2.1,'#285563',true);
 wave(H*.90,impact?19:12,3.4-t*2.3,'#1b4252',true);
 g.fillStyle=impact?'rgba(9,20,31,.32)':'rgba(9,20,31,.22)';g.fillRect(0,0,W,H);
 if(!reduced){g.strokeStyle='rgba(194,220,231,.36)';g.lineWidth=1;g.beginPath();for(let i=0;i<(impact?110:74);i++){const x=(i*97+t*250)%W,y=(i*53+t*390)%H;g.moveTo(x,y);g.lineTo(x-15,y+27);}g.stroke();}
 if(impact){const fade=smooth((progress-.83)/.17);if(fade){g.fillStyle='rgba(6,17,24,'+fade+')';g.fillRect(0,0,W,H);}}
}
function draw(g,HD,N,meta,world,player,id,time,reduced=false){
 if(!g||!HD?.ready()||!meta||!player)return false;
 const Q=root.IlhamaQuality,W=Q?.width(g.canvas)??g.canvas.width,H=Q?.height(g.canvas)??g.canvas.height,cell=64,tilt=.75,t=reduced?0:time/1000;
 if(Q)Q.begin(g);else g.setTransform(1,0,0,1,0,0);
 if(id!=='ending')prepare(player.appearance);
 if(id==='storm'||id==='impact'){storm(g,HD,W,H,cell,tilt,time,id==='impact',reduced);}
 else{
 const center=id==='ending'?(meta.departureBoat||meta.spawn):id==='wreck'?(meta.boat||meta.spawn):meta.spawn;
 const cam={x:center.x-W/(2*cell)+.5,y:center.y-H/(2*cell*tilt)+.5};
 if(id==='wreck')cam.y-=.65;
 const pt=o=>[(o.x-cam.x)*cell,(o.y-cam.y)*cell*tilt];
 g.fillStyle='#245c70';g.fillRect(0,0,W,H);HD.terrain(g,meta.tiles,cam,W/cell,cell,tilt,time,reduced);
 const sprite=(key,o,w,h)=>{const [x,y]=pt(o);HD.sprite(g,key,x,y,cell,tilt,w,h);};
 const objects=[...(world?.trees||[]).filter(o=>!o.down).map(o=>({...o,sprite:'tree_medium'})),...(world?.resources||[]).filter(o=>o.visual&&!o.depleted).map(o=>({...o,sprite:o.visual})),...(meta.boat?[{...meta.boat,sprite:'shipwreck',w:3.45,h:2.5875}]:[]),...(meta.departureBoat?[{...meta.departureBoat,sprite:'departure_ship',w:4.3,h:3.225}]:[])];
 if(id==='awakening'){
  const p=awakeningPose(time,reduced),s=meta.spawn,n=meta.npc||{x:s.x-2,y:s.y};
  const dx=n.x-s.x,dy=n.y-s.y,d=Math.hypot(dx,dy)||1,ux=dx/d,uy=dy/d;
  const near=Math.min(d,1.65),approach=reduced?1:smooth(t/3.1),nx=n.x+(s.x+ux*near-n.x)*approach,ny=n.y+(s.y+uy*near-n.y)*approach;
  const step=Math.max(0,near-.92)*p.walk;
  objects.push({x:s.x+ux*step,y:s.y+uy*step,character:true,pose:p,dir:direction(ux,uy)});
  objects.push({x:nx,y:ny,npc:true,walking:approach<1,dir:direction(-ux,-uy)});
 }
 for(const o of objects.sort((a,b)=>a.y-b.y)){const [x,y]=pt(o);if(x<-200||x>W+200||y<-180||y>H+180)continue;
  if(o.character)drawAwakening(g,HD,player.appearance,x+cell/2,y+cell*tilt,cell,o.pose,o.dir);
  else if(o.npc)N?.draw(g,'veteran',x+cell/2,y+cell*tilt,cell*1.185,time,reduced,o.dir,o.walking);
  else if(o.sprite==='shipwreck'&&HD.wreck)HD.wreck(g,x,y+cell*.24,cell,tilt,o.w,o.h);else sprite(o.sprite,o,o.w||1.4,o.h||1.8);
 }
 if(id==='wreck'&&!reduced){const fade=1-smooth(time/1000);if(fade){g.fillStyle='rgba(6,17,24,'+fade+')';g.fillRect(0,0,W,H);}}
 }
 const shade=g.createLinearGradient(0,0,0,H);shade.addColorStop(0,'rgba(5,15,20,.22)');shade.addColorStop(.52,'rgba(5,15,20,0)');shade.addColorStop(1,'rgba(5,15,20,.55)');g.fillStyle=shade;g.fillRect(0,0,W,H);
 if(id==='awakening'){const fade=awakeningFade(time,reduced);if(fade>0){g.fillStyle='rgba(0,0,0,'+fade+')';g.fillRect(0,0,W,H);}}return true;
}
const api={scenes,ending,sequence,newSkills,pending,acknowledge,awakeningPose,awakeningFade,prepare,draw};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaStory=api;
})(typeof window==='undefined'?globalThis:window);
