/* Both official humanoids use separate approved resting sheets, never walking frame zero. */
(function(root){'use strict';
const directions={down:'S',downRight:'SE',right:'L',upRight:'NE',up:'N',upLeft:'NO',left:'O',downLeft:'SO'},images=new Map(),normalized=new Map(),metrics=new Map(),W=192,H=256;
function canvas(){const c=root.document.createElement('canvas');c.width=W;c.height=H;return c;}
function bounds(im,w,h){const c=root.document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,w,h);const a=g.getImageData(0,0,w,h).data;let l=w,t=h,r=-1,b=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a[(y*w+x)*4+3]>128){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}return r>=l?{l,t,r,b}:null;}
// Cache the approved male hood by exact pose. No hair fallback while the hood is equipped.
const helmetImages=new Map(),helmetBanks=new Map(),helmetRetry=new Map(),helmetCounts={parado:1,caminhada:4,pescaria:3,coleta_agachamento:2,ataques:3,ataque_arco:4,uso_ferramentas:3,mount:1};
const helmetKey=(item,s,d,i)=>[item,s,d,i].join('/');
function equippedHelmet(item,body){return typeof item==='string'&&/^[a-z][a-z0-9_]{0,42}_head$/.test(item)&&body==='male';}
function helmetKeys(item,s){return Object.keys(directions).flatMap(d=>Array.from({length:helmetCounts[s]||0},(_,i)=>helmetKey(item,s,d,i)));}
function loadHelmetBank(item,session){
 const bank=item+'/'+session,keys=helmetKeys(item,session);if(!keys.length||keys.every(k=>helmetImages.has(k)))return Promise.resolve(true);
 if(helmetBanks.has(bank))return helmetBanks.get(bank);
 if(Date.now()<(helmetRetry.get(bank)||0))return Promise.resolve(false);
 const task=(async()=>{const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),12000);try{
 const r=await fetch('/api/helmets/'+encodeURIComponent(item)+'/bank/'+session,{cache:'no-store',signal:abort.signal});if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();if(!Array.isArray(j.frames))throw Error('Banco de poses inválido');
 const allowed=new Set(keys),w=session==='mount'?256:512,h=session==='mount'?320:640;
 for(const f of j.frames){const cacheKey=item+'/'+f.key;if(!allowed.has(cacheKey)||helmetImages.has(cacheKey)||typeof f.image!=='string')continue;
 try{const bin=atob(f.image),bytes=Uint8Array.from(bin,c=>c.charCodeAt(0)),im=await createImageBitmap(new Blob([bytes],{type:'image/png'}));try{if(im.width!==w||im.height!==h)throw Error('Dimensão inválida');const b=bounds(im,w,h);if(!b)throw Error('Camada vazia');const c=root.document.createElement('canvas');c.width=b.r-b.l+1;c.height=b.b-b.t+1;c.getContext('2d').drawImage(im,b.l,b.t,c.width,c.height,0,0,c.width,c.height);helmetImages.set(cacheKey,{image:c,x:b.l,y:b.t,w,h});}finally{im.close();}}catch(e){console.warn('Capuz: '+f.key,e);}
 }
 const missing=keys.filter(k=>!helmetImages.has(k));if(missing.length){console.warn('Capuz: poses indisponíveis',missing,j.missing);helmetRetry.set(bank,Date.now()+5000);return false;}return true;
 }catch(e){helmetRetry.set(bank,Date.now()+5000);console.warn('Capuz: falha ao carregar '+session,e);return false;}finally{clearTimeout(timer);}})().finally(()=>helmetBanks.delete(bank));helmetBanks.set(bank,task);return task;
}
function helmetImage(item,body,session,dir,index){if(!equippedHelmet(item,body))return null;const k=helmetKey(item,session,dir,index);if(!helmetImages.has(k))void loadHelmetBank(item,session);return helmetImages.get(k)||null;}
function drawHelmet(g,record,x,y,w,h){if(!record)return false;const sx=w/record.w,sy=h/record.h;g.drawImage(record.image,x+record.x*sx,y+record.y*sy,record.image.width*sx,record.image.height*sy);return true;}
const helmetWarm=new Map();
function preloadHelmet(item,body){if(!equippedHelmet(item,body))return Promise.resolve(true);const movement=Promise.all(['parado','caminhada'].map(s=>loadHelmetBank(item,s))).then(a=>a.every(Boolean));if(!helmetWarm.has(item)){helmetWarm.set(item,movement.then(async ok=>{if(!ok)return;const rest=Object.keys(helmetCounts).filter(s=>s!=='parado'&&s!=='caminhada');let i=0;const worker=async()=>{while(i<rest.length)await loadHelmetBank(item,rest[i++]);};await Promise.all([worker(),worker()]);}).finally(()=>helmetWarm.delete(item)));}return movement;}
root.IlhamaHelmetVisual={image:helmetImage,draw:drawHelmet,equipped:equippedHelmet,preload:preloadHelmet,ready:()=>helmetImages.size};
const sessions={parado:1,caminhada:4},activities={pescaria:3,coleta_agachamento:2,ataques:3,ataque_arco:4,uso_ferramentas:3};
const pending=new Map(),failed=new Set();let loading=null;
function request(body,dir,session,index){
 if(!directions[dir])return Promise.resolve(false);
 if(session==='parado')index=0;
 const key=keyFor(body,dir,session,index);
 if(images.has(key)||normalized.has(key))return Promise.resolve(true);
 if(pending.has(key))return pending.get(key);
 if(failed.has(key))return Promise.resolve(false);
 let done;const promise=new Promise(resolve=>{done=resolve});pending.set(key,promise);
 const im=new root.Image();
 im.onload=()=>{pending.delete(key);if(im.naturalWidth===512&&im.naturalHeight===640){images.set(key,im);done(true)}else{failed.add(key);done(false)}};
 im.onerror=()=>{pending.delete(key);failed.add(key);done(false)};
 const original=originalUrl(body,dir,session,index),V=root.IlhamaSpriteOverrides;if(V)V.ready().then(()=>{im.src=V.url(body,session,dir,index,original);},()=>{pending.delete(key);done(false);});else im.src=original;
 return promise;
}
function originalUrl(body,dir,session,index){return '/assets/humanos-corrigidos/'+(body==='male'?'humanoM':'humanoF')+'/'+session+'/'+directions[dir]+'/'+String(index).padStart(2,'0')+'.webp?v='+(body==='female'?(session==='parado'?'female-idle-1c3d6776dd49-size1':session==='caminhada'?'female-walk-0fefe39af44c-size1':session==='pescaria'?'female-fish-5d2a1b023978-size1':session==='coleta_agachamento'?'female-collect-9ff0af6a2928-size1':session==='ataques'?'female-attack-a78fc84639b7-size1':session==='ataque_arco'?'female-bow-5633a590dab7-size1':session==='uso_ferramentas'?'female-tools-b1201c568f8b-size1':'approved5'):'approved5');}
async function refreshFrame(body,dir,session,index){if(!directions[dir])return;const key=keyFor(body,dir,session,index);if(pending.has(key))await pending.get(key);if(!images.has(key)&&!normalized.has(key)){failed.delete(key);return;}const im=new root.Image(),src=root.IlhamaSpriteOverrides.url(body,session,dir,index,originalUrl(body,dir,session,index));await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=()=>reject(Error('Sprite atualizada indisponível'));im.src=src;});if(im.naturalWidth!==512||im.naturalHeight!==640)throw Error('Sprite atualizada inválida');normalized.delete(key);images.set(key,im);metrics.delete(key);fishingBounds.delete(key);failed.delete(key);root.IlhamaPoseAppearance?.invalidate();}
function keyFor(body,dir,session,frame){if(session==='parado')frame=0;return body+'/'+dir+'/'+session+'/'+frame;}
function readyBody(body){return Object.keys(directions).every(dir=>{const k=keyFor(body,dir,'parado',0);return images.has(k)||normalized.has(k)})}
function load(){
 if(loading)return loading;
 if(!root.Image)return Promise.resolve([]);
 const jobs=[];for(const body of ['male','female'])for(const dir of Object.keys(directions))jobs.push([body,dir,'parado',0]);
 for(const body of ['male','female'])for(const dir of Object.keys(directions))for(let i=0;i<4;i++)jobs.push([body,dir,'caminhada',i]);
 let i=0;async function worker(){while(i<jobs.length){const args=jobs[i++];if(!await request(...args))throw Error('Sprite oficial indisponível: '+args.join('/'));}}
 loading=Promise.all(Array.from({length:8},worker)).then(()=>{
  const actions=[];for(const body of ['male','female'])for(const dir of Object.keys(directions))for(const [session,count] of Object.entries(activities))for(let k=0;k<count;k++)actions.push([body,dir,session,k]);
  let a=0;async function preload(){while(a<actions.length)await request(...actions[a++])}
  void Promise.all(Array.from({length:4},preload));
  return ['male','female'];
 });return loading;
}
function frame(body,dir,reference,session='parado',index=0){
 const key=keyFor(body,dir,session,index);
 if(normalized.has(key))return normalized.get(key);
 const im=images.get(key);if(!im){void request(body,dir,session,index);return null;}
 try{const src=bounds(im,512,640);if(!src)return null;
  const scale=Math.min(210/380,(W-4)/(src.r-src.l+1));
  const c=canvas(),g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  g.drawImage(im,W/2-256*scale,246-561*scale,512*scale,640*scale);
  metrics.set(key,scale);normalized.set(key,c);images.delete(key);return c;
 }catch(e){return null;}
}
function draw(g,look,dir,reference,x,y,h,session='parado',index=0,tool=null,off=null,ammo=null,gear=null){try{const body=look?.body==='female'?'female':'male',im=frame(body,dir,reference,session,index),A=root.IlhamaPoseAppearance;if(!im||!A)return false;const layers=A.compose(im,'pack-approved-mf-v5/'+keyFor(body,dir,session,index),W,H,look,dir);const w=h*W/H;g.save();try{g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';const dx=Math.round(x-w/2),dy=Math.round(y-h*123/128),dw=Math.round(w),dh=Math.round(h);const helmet=helmetImage(gear?.head,body,session,dir,index),hs=metrics.get(keyFor(body,dir,session,index));const boots=gear?.boots==='cloth_boots'?root.IlhamaClothBoots?.get(body,session,dir,index):null;const paint=()=>{if(boots&&hs&&root.IlhamaClothBoots)root.IlhamaClothBoots.paint(g,layers.body,boots,hs,dx,dy,dw,dh);else g.drawImage(layers.body,dx,dy,dw,dh);if(helmet&&hs){g.save();try{g.beginPath();g.rect(dx,dy,dw,dh);g.clip();drawHelmet(g,helmet,dx+(W/2-256*hs)*dw/W,dy+(246-561*hs)*dh/H,512*hs*dw/W,640*hs*dh/H);}finally{g.restore();}}else if(!equippedHelmet(gear?.head,body)&&layers.hair)g.drawImage(layers.hair,dx,dy,dw,dh);return true;};const withQuiver=()=>root.IlhamaQuiver?root.IlhamaQuiver.compose(g,{ammo,body,dir,session,index,im,dx,dy,dw,dh},paint):paint();const opt={id:tool,off,body,dir,session,index,im,dx,dy,dw,dh,paintBody:paint};const withTool=()=>root.IlhamaStoneTools&&['axe','pickaxe'].includes(tool)?root.IlhamaStoneTools.compose(g,opt,withQuiver):withQuiver();if(root.IlhamaWoodGear)root.IlhamaWoodGear.compose(g,opt,withTool);else withTool();}finally{g.restore();}return true;}catch(e){return false;}}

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
 const ref=null;
 const im=frame(body,dir,ref,session,i);
 if(!im)return null;
 try{
  const A=root.IlhamaPoseAppearance;if(!A)return null;
  const layers=A.compose(im,'pack-approved-mf-v4/'+key,W,H,look,dir);
  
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
 const ref=null;
 const im=frame(body,dir,ref,'pescaria',i);if(!im)return false;
 const old=A.plan(body,cardinal,'idle',0,x,y,h,{main:'fishing_rod',rodAngle:fishAim[dir]-Math.atan2(-86,75)})[0];
 if(!old)return false;
 const rod=A.directionalRod({...old,x:hand.x,y:hand.y},dir),tip=A.rodTip(rod);if(!rod||!tip)return false;
 // Line and float stay behind the body. Only the float moves.
 g.save();try{
  g.strokeStyle='#d2d9cbcc';g.lineWidth=.85;g.beginPath();g.moveTo(tip.x,tip.y);g.quadraticCurveTo(tip.x+(bx-tip.x)*.55,(tip.y+by)/2+Math.min(9,Math.hypot(bx-tip.x,by-tip.y)*.08),bx,by);g.stroke();
  const wave=reduced?0:(now%1300)/1300;g.strokeStyle='rgba(208,239,232,'+(.4*(1-wave))+')';g.beginPath();g.ellipse(bx,by,3+wave*7,1.5+wave*3,0,0,Math.PI*2);g.stroke();
  g.fillStyle='#6d513b';g.fillRect(bx-2,by-1,4,3);g.fillStyle='#f0dfac';g.fillRect(bx-1,by-3,2,3);g.fillStyle='#bd5947';g.fillRect(bx-1,by-4,2,2);
  const paintBody=()=>draw(g,look,dir,ref,x,y,h,'pescaria',i,null,null,(local&&local.id===player.id?local:player).ammo,(local&&local.id===player.id?local:player).gear);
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
function activitySession(kind,tool){return kind==='attack'&&tool==='wood_bow'?'ataque_arco':({fish:'pescaria',collect:'coleta_agachamento',cook:'coleta_agachamento',attack:'ataques',chop:'uso_ferramentas'})[kind];}
function bowFrame(elapsed,duration){return Math.min(3,Math.floor(4*Math.max(0,Number(elapsed)||0)/Math.max(1,Number(duration)||780)));}
function drawActivity(g,player,local,dir,kind,elapsed,duration,x,y,h,tool=null){
 if(!directions[dir]||!player)return false;
 const source=local&&local.id===player.id?local:player,look=source.appearance||{},body=look.body==='female'?'female':'male',session=activitySession(kind,tool||source.equipped);
 if(!session)return false;
 const count=activities[session],t=Math.max(0,Number(elapsed)||0);
 if(session==='pescaria')request(body,dir,session,fishingFrame(body,dir));else for(let i=0;i<count;i++)request(body,dir,session,i);
 // Wait for all frames of this direction to avoid switching art mid-cycle.
 if(!(session==='pescaria'?[keyFor(body,dir,session,fishingFrame(body,dir))]:Array.from({length:count},(_,i)=>keyFor(body,dir,session,i))).every(k=>images.has(k)||normalized.has(k)))return false;
 let i=0;
 if(session==='coleta_agachamento')i=kind==='cook'?Math.floor(t/350)%2:Math.min(2,Math.floor(t/Math.max(1,duration||840)*3))===1?1:0;
 else if(session==='pescaria')i=fishingFrame(body,dir);
 else if(session==='ataque_arco')i=bowFrame(t,duration);
 else if(count>1)i=Math.floor(t/150)%count;
 const cardinal=dir.startsWith('up')?'up':dir.startsWith('down')?'down':dir;
 const reference=null;
 return draw(g,look,dir,reference,x,y,h,session,i,['chop','attack'].includes(kind)?(tool||source.equipped):null,kind==='attack'?source.gear?.off:null,source.ammo,source.gear);
}
// Locomotion owns both walking and rest in all directions. Never cache the last stride as rest.
function locomotionPose(dir,walking,elapsed=0){
 const direction=directions[dir]?dir:'down';
 return walking===true?{dir:direction,session:'caminhada',index:Math.floor(Math.max(0,Number(elapsed)||0)/115)%4}:{dir:direction,session:'parado',index:0};
}
function drawLocomotion(g,player,local,dir,walking,elapsed,x,y,h){
 if(!player)return false;
 const source=local&&local.id===player.id?local:player,look=source.appearance||{};
 const p=locomotionPose(dir,walking,elapsed);
 return draw(g,look,p.dir,null,x,y,h,p.session,p.index,source.equipped,source.gear?.off,source.ammo,source.gear)||
  (p.session==='caminhada'&&draw(g,look,p.dir,null,x,y,h,'parado',0,source.equipped,source.gear?.off,source.ammo,source.gear));
}
root.IlhamaIdleV1={load,refreshFrame,readyBody,draw,frame,activitySession,bowFrame,locomotionPose,drawLocomotion,drawActivity,drawFishing,fishingHand,ready:()=>images.size+normalized.size};
})(typeof window==='undefined'?globalThis:window);
