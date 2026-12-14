/* Ilhama: approved male walking sheet is the idle matrix (frame 0 in all eight directions). Female unchanged. */
(function(root){'use strict';
const directions={down:'S',downRight:'SE',right:'L',upRight:'NE',up:'N',upLeft:'NO',left:'O',downLeft:'SO'},images=new Map(),normalized=new Map(),metrics=new Map(),W=192,H=256;
function canvas(){const c=root.document.createElement('canvas');c.width=W;c.height=H;return c;}
function bounds(im,w,h){const c=root.document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,w,h);const a=g.getImageData(0,0,w,h).data;let l=w,t=h,r=-1,b=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a[(y*w+x)*4+3]>128){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}return r>=l?{l,t,r,b}:null;}
const sessions={parado:1,caminhada:4},activities={pescaria:3,coleta_agachamento:2,ataques:3,uso_ferramentas:3,reacao_dano:1};
const pending=new Set(),failed=new Set();
function request(body,dir,session,index){if(body==='male'&&session==='parado'){session='caminhada';index=0;}const key=keyFor(body,dir,session,index);if(images.has(key)||normalized.has(key)||pending.has(key)||failed.has(key))return;pending.add(key);const im=new root.Image();im.onload=()=>{pending.delete(key);if(im.naturalWidth===512&&im.naturalHeight===640)images.set(key,im);else failed.add(key);};im.onerror=()=>{pending.delete(key);failed.add(key);};im.src=(body==='male'?'/assets/humanos-corrigidos/humanoM/':'/assets/humanos-corrigidos/humanoF/')+session+'/'+directions[dir]+'/'+String(index).padStart(2,'0')+'.webp'+(body==='male'&&session==='uso_ferramentas'?'?v=2':'');}
function keyFor(body,dir,session,frame){if(body==='male'&&session==='parado'){session='caminhada';frame=0;}return body+'/'+dir+'/'+session+'/'+frame;}
function load(){if(!root.Image)return;const jobs=[];
 // Load the reference frame first in each direction. There is no separate male idle image.
 for(const body of ['male','female'])for(const dir of Object.keys(directions))jobs.push({body,dir,session:body==='male'?'caminhada':'parado',f:0});
 for(const body of ['male','female'])for(const dir of Object.keys(directions))for(let f=body==='male'?1:0;f<sessions.caminhada;f++)jobs.push({body,dir,session:'caminhada',f});
 let i=0;function next(){if(i>=jobs.length)return;const {body,dir,session,f}=jobs[i++],key=keyFor(body,dir,session,f);
 if(images.has(key)||normalized.has(key)||pending.has(key)){next();return;}pending.add(key);
 const im=new root.Image();im.onload=()=>{pending.delete(key);if(im.naturalWidth===512&&im.naturalHeight===640)images.set(key,im);else failed.add(key);next();};im.onerror=()=>{pending.delete(key);failed.add(key);next();};im.src=(body==='male'?'/assets/humanos-corrigidos/humanoM/':'/assets/humanos-corrigidos/humanoF/')+session+'/'+directions[dir]+'/'+String(f).padStart(2,'0')+'.webp'+(body==='male'&&session==='uso_ferramentas'?'?v=2':'');}
 for(let j=0;j<6;j++)next();for(const body of ['male','female'])for(const dir of Object.keys(directions))request(body,dir,'pescaria',fishingFrame(body,dir));}
function frame(body,dir,reference,session='parado',index=0){const key=keyFor(body,dir,session,index),im=images.get(key),idle=images.get(keyFor(body,dir,'parado',0)),mk=body+'/'+dir;if(normalized.has(key))return normalized.get(key);if(!im||!reference||!idle)return null;
 try{let m=metrics.get(mk);if(!m){const src=bounds(idle,512,640),dst=bounds(reference,W,H);if(!src||!dst)return null;m={s:(dst.b-dst.t+1)/(src.b-src.t+1),base:dst.b+1};metrics.set(mk,m);}const src=bounds(im,512,640);if(!src)return null;const c=canvas(),g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(im,W/2-256*m.s,m.base-(src.b+1)*m.s,512*m.s,640*m.s);normalized.set(key,c);if(key!==keyFor(body,dir,'parado',0))images.delete(key);return c;}catch(e){return null;}
}
function draw(g,look,dir,reference,x,y,h,session='parado',index=0){try{const body=look?.body==='female'?'female':'male',im=frame(body,dir,reference,session,index),A=root.IlhamaPoseAppearance;if(!im||!A)return false;const layers=A.compose(im,'pack-approved-mf-v2/'+keyFor(body,dir,session,index),W,H,look,dir);if(body==='female'&&layers.look.hairStyle!=='bald'&&!layers.hair)return false;const w=h*W/H;g.save();try{g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';const dx=Math.round(x-w/2),dy=Math.round(y-h*123/128),dw=Math.round(w),dh=Math.round(h);g.drawImage(layers.body,dx,dy,dw,dh);if(layers.hair)g.drawImage(layers.hair,dx,dy,dw,dh);}finally{g.restore();}return true;}catch(e){return false;}}

// Fixed waiting poses: measured grip relative to the visible body bounds,
// using the actual fishing frame rather than the unrelated idle hand socket.
// Values are offsets from horizontal body center and height above its feet,
// on the 165px-high calibration previews.
const fishingGrips={
 male:{down:[12,70],downRight:[34,71],right:[29,83],upRight:[31,86],up:[26,92],upLeft:[-27,92],left:[-29,86],downLeft:[-32,77]},
 female:{down:[23,75],downRight:[35,75],right:[32,82],upRight:[32,85],up:[29,92],upLeft:[-29,90],left:[-30,85],downLeft:[-35,78]}
};
function fishingFrame(body,dir){return 2;}
const fishingBounds=new Map();
function fishingHand(player,local,dir,x,y,h){
 if(!player||!directions[dir])return null;
 const look=(local&&local.id===player.id?local:player).appearance||{},body=look.body==='female'?'female':'male',i=fishingFrame(body,dir),session='pescaria',key=keyFor(body,dir,session,i);
 request(body,dir,'parado',0);request(body,dir,session,i);
 const cardinal=dir.startsWith('up')?'up':dir.startsWith('down')?'down':dir;
 const ref=root.IlhamaDiagonalBody?.reference?.(body,dir)||root.IlhamaNewCharacters?.idleReference?.(look,cardinal);
 const im=frame(body,dir,ref,session,i);
 if(!im)return null;
 try{
  const A=root.IlhamaPoseAppearance;if(!A)return null;
  const layers=A.compose(im,'pack-approved-mf-v2/'+key,W,H,look,dir);
  if(body==='female'&&layers.look.hairStyle!=='bald'&&!layers.hair)return null;
  let b=fishingBounds.get(key);if(!b){b=bounds(im,W,H);if(!b)return null;fishingBounds.set(key,b);}
  const [ox,oy]=fishingGrips[body][dir],height=b.b-b.t+1;
  const px=(b.l+b.r+1)/2+ox*height/165,py=b.b+1-oy*height/165;
  const w=h*W/H,dx=Math.round(x-w/2),dy=Math.round(y-h*123/128);
  return {x:dx+px*Math.round(w)/W,y:dy+py*Math.round(h)/H};
 }catch(e){return null;}
}

// A single deterministic composition owns the fishing body, hand, rod and line.
// No time-driven arm pose, damage pose, or walking socket is used during fishing.
const fishAim={down:1.03,downRight:.12,right:-.28,upRight:-.78,up:-Math.PI/2,upLeft:-2.36,left:-2.86,downLeft:Math.PI-.12};
function drawFishing(g,player,local,dir,x,y,h,bx,by,now,reduced){
 const A=root.IlhamaAttachments;
 if(!A?.fishingRodReady?.()||!player||!directions[dir])return false;
 const look=(local&&local.id===player.id?local:player).appearance||{},body=look.body==='female'?'female':'male',i=fishingFrame(body,dir),key=keyFor(body,dir,'pescaria',i);
 const hand=fishingHand(player,local,dir,x,y,h);if(!hand)return false;
 const cardinal=dir.startsWith('up')?'up':dir.startsWith('down')?'down':dir;
 const ref=root.IlhamaDiagonalBody?.reference?.(body,dir)||root.IlhamaNewCharacters?.idleReference?.(look,cardinal);
 const im=frame(body,dir,ref,'pescaria',i);if(!im)return false;
 const old=A.plan(body,cardinal,'idle',0,x,y,h,{main:'fishing_rod',rodAngle:fishAim[dir]-Math.atan2(-86,75)})[0];
 if(!old)return false;
 const rod=A.directionalRod({...old,x:hand.x,y:hand.y},dir),tip=A.rodTip(rod);if(!rod||!tip)return false;
 // Line and float stay behind the body. Only the float moves.
 g.save();try{
  g.strokeStyle='#d2d9cbcc';g.lineWidth=.85;g.beginPath();g.moveTo(tip.x,tip.y);g.quadraticCurveTo(tip.x+(bx-tip.x)*.55,(tip.y+by)/2+Math.min(9,Math.hypot(bx-tip.x,by-tip.y)*.08),bx,by);g.stroke();
  const wave=reduced?0:(now%1300)/1300;g.strokeStyle='rgba(208,239,232,'+(.4*(1-wave))+')';g.beginPath();g.ellipse(bx,by,3+wave*7,1.5+wave*3,0,0,Math.PI*2);g.stroke();
  g.fillStyle='#6d513b';g.fillRect(bx-2,by-1,4,3);g.fillStyle='#f0dfac';g.fillRect(bx-1,by-3,2,3);g.fillStyle='#bd5947';g.fillRect(bx-1,by-4,2,2);
  const paintBody=()=>draw(g,look,dir,ref,x,y,h,'pescaria',i);
  if(rod.behind)A.paintFishingRod(g,rod);
  if(!paintBody())return false;
  if(!rod.behind){
   A.paintFishingRod(g,rod);
   // Repaint just the gripping fingers over the handle, not the entire arm.
   g.save();try{g.beginPath();g.ellipse(hand.x,hand.y,h*.029,h*.027,0,0,Math.PI*2);g.clip();paintBody();}finally{g.restore();}
  }
  return true;
 }finally{g.restore();}
}
function drawActivity(g,player,local,dir,kind,elapsed,duration,x,y,h){
 if(!directions[dir]||!player)return false;
 const source=local&&local.id===player.id?local:player,look=source.appearance||{},body=look.body==='female'?'female':'male',session=({fish:'pescaria',collect:'coleta_agachamento',cook:'coleta_agachamento',attack:'ataques',chop:'uso_ferramentas',react:'reacao_dano'})[kind];
 if(!session)return false;
 const count=activities[session],t=Math.max(0,Number(elapsed)||0);
 if(session==='pescaria')request(body,dir,session,fishingFrame(body,dir));else for(let i=0;i<count;i++)request(body,dir,session,i);
 // Wait for all frames of this direction to avoid switching art mid-cycle.
 if(!(session==='pescaria'?[keyFor(body,dir,session,fishingFrame(body,dir))]:Array.from({length:count},(_,i)=>keyFor(body,dir,session,i))).every(k=>images.has(k)||normalized.has(k)))return false;
 let i=0;
 if(session==='coleta_agachamento')i=kind==='cook'?Math.floor(t/350)%2:Math.min(2,Math.floor(t/Math.max(1,duration||840)*3))===1?1:0;
 else if(session==='pescaria')i=fishingFrame(body,dir);
 else if(count>1)i=Math.floor(t/150)%count;
 const cardinal=dir.startsWith('up')?'up':dir.startsWith('down')?'down':dir;
 const reference=root.IlhamaDiagonalBody?.reference?.(body,dir)||root.IlhamaNewCharacters?.idleReference?.(look,cardinal);
 return draw(g,look,dir,reference,x,y,h,session,i);
}
const reactions=new Map();
function react(id,now){if(!id)return;for(const [key,until] of reactions)if(until<=now)reactions.delete(key);reactions.set(id,now+420);}
function reacting(id,now){return (reactions.get(id)||0)>now;}
root.IlhamaIdleV1={draw,frame,drawActivity,drawFishing,fishingHand,react,reacting,resetReactions:()=>reactions.clear(),ready:()=>images.size+normalized.size};load();
})(typeof window==='undefined'?globalThis:window);
