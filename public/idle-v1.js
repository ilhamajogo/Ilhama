/* Ilhama idle v1: original ZIP sprites, aligned to the old feet and visible height. */
(function(root){'use strict';
const directions={down:'S',downRight:'SE',right:'L',upRight:'NE',up:'N',upLeft:'NO',left:'O',downLeft:'SO'},images=new Map(),normalized=new Map(),metrics=new Map(),W=192,H=256;
function canvas(){const c=root.document.createElement('canvas');c.width=W;c.height=H;return c;}
function bounds(im,w,h){const c=root.document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,w,h);const a=g.getImageData(0,0,w,h).data;let l=w,t=h,r=-1,b=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a[(y*w+x)*4+3]>128){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}return r>=l?{l,t,r,b}:null;}
const sessions={parado:1,caminhada:4},activities={pescaria:3,coleta_agachamento:2,ataques:3,uso_ferramentas:3,reacao_dano:1};
const pending=new Set(),failed=new Set();
function request(body,dir,session,index){const key=keyFor(body,dir,session,index);if(images.has(key)||normalized.has(key)||pending.has(key)||failed.has(key))return;pending.add(key);const im=new root.Image();im.onload=()=>{pending.delete(key);if(im.naturalWidth===512&&im.naturalHeight===640)images.set(key,im);else failed.add(key);};im.onerror=()=>{pending.delete(key);failed.add(key);};im.src=(body==='male'?'/assets/humanos-corrigidos/humanoM/':'/assets/humanos-base/v1/humanoF/')+session+'/'+directions[dir]+'/'+String(index).padStart(2,'0')+'.webp';}
function keyFor(body,dir,session,frame){return body+'/'+dir+'/'+session+'/'+frame;}
function load(){if(!root.Image)return;const jobs=[];for(const [session,count] of Object.entries(sessions))for(const body of ['male','female'])for(const [dir,d] of Object.entries(directions))for(let f=0;f<count;f++)jobs.push({body,dir,d,session,f});let i=0;function next(){if(i>=jobs.length)return;const {body,dir,d,session,f}=jobs[i++],im=new root.Image();im.onload=()=>{if(im.naturalWidth===512&&im.naturalHeight===640)images.set(keyFor(body,dir,session,f),im);next();};im.onerror=next;im.src=(body==='male'?'/assets/humanos-corrigidos/humanoM/':'/assets/humanos-base/v1/humanoF/')+session+'/'+d+'/'+String(f).padStart(2,'0')+'.webp';}for(let j=0;j<6;j++)next();}
function frame(body,dir,reference,session='parado',index=0){const key=keyFor(body,dir,session,index),im=images.get(key),idle=images.get(keyFor(body,dir,'parado',0)),mk=body+'/'+dir;if(normalized.has(key))return normalized.get(key);if(!im||!reference||!idle)return null;
 try{let m=metrics.get(mk);if(!m){const src=bounds(idle,512,640),dst=bounds(reference,W,H);if(!src||!dst)return null;m={s:(dst.b-dst.t+1)/(src.b-src.t+1),base:dst.b+1};metrics.set(mk,m);}const src=bounds(im,512,640);if(!src)return null;const c=canvas(),g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(im,W/2-256*m.s,m.base-(src.b+1)*m.s,512*m.s,640*m.s);normalized.set(key,c);if(session!=='parado')images.delete(key);return c;}catch(e){return null;}
}
function draw(g,look,dir,reference,x,y,h,session='parado',index=0){try{const body=look?.body==='female'?'female':'male',im=frame(body,dir,reference,session,index),A=root.IlhamaPoseAppearance;if(!im||!A)return false;const layers=A.compose(im,'pack-m-approved-v1/'+keyFor(body,dir,session,index),W,H,look,dir);if(body==='female'&&layers.look.hairStyle!=='bald'&&!layers.hair)return false;const w=h*W/H;g.save();try{g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';const dx=Math.round(x-w/2),dy=Math.round(y-h*123/128),dw=Math.round(w),dh=Math.round(h);g.drawImage(layers.body,dx,dy,dw,dh);if(layers.hair)g.drawImage(layers.hair,dx,dy,dw,dh);}finally{g.restore();}return true;}catch(e){return false;}}
function drawActivity(g,player,local,dir,kind,elapsed,duration,x,y,h){
 if(!directions[dir]||!player)return false;
 const source=local&&local.id===player.id?local:player,look=source.appearance||{},body=look.body==='female'?'female':'male',session=({fish:'pescaria',collect:'coleta_agachamento',cook:'coleta_agachamento',attack:'ataques',chop:'uso_ferramentas',react:'reacao_dano'})[kind];
 if(!session)return false;
 const count=body==='female'&&session==='pescaria'&&dir==='down'?1:activities[session],t=Math.max(0,Number(elapsed)||0);
 for(let i=0;i<count;i++)request(body,dir,session,i);
 // Wait for all frames of this direction to avoid switching art mid-cycle.
 if(!Array.from({length:count},(_,i)=>keyFor(body,dir,session,i)).every(k=>images.has(k)||normalized.has(k)))return false;
 let i=0;
 if(session==='coleta_agachamento')i=kind==='cook'?Math.floor(t/350)%2:Math.min(2,Math.floor(t/Math.max(1,duration||840)*3))===1?1:0;
 else if(session==='pescaria')i=Math.floor(t/300)%count;
 else if(count>1)i=Math.floor(t/150)%count;
 const cardinal=dir.startsWith('up')?'up':dir.startsWith('down')?'down':dir;
 const reference=root.IlhamaDiagonalBody?.reference?.(body,dir)||root.IlhamaNewCharacters?.idleReference?.(look,cardinal);
 return draw(g,look,dir,reference,x,y,h,session,i);
}

// Experimental integrated fishing sheet, male only. The original modular animation is the fallback.
const FISH_W=384,FISH_H=300,FISH_FOOT_X=192,FISH_FOOT_Y=260;
const fishDirs=['down','downRight','right','upRight','up','upLeft','left','downLeft'];
const fishHeads=[[193,43],[189,43],[190,44],[192,54],[196,54],[200,55],[188,55],[193,55],[196,55],[193,59],[202,59],[199,59],[194,63],[188,63],[191,63],[193,60],[202,60],[204,60],[191,63],[196,63],[193,63],[195,58],[184,61],[188,59]];

let fishSheet=null,fishLoading=false,fishLastError='',fishLastDraw=null,fishRetry=0;
const fishTiles=new Map(),fishMetrics=new Map(),fishURL='/assets/Ilhama_Pescaria_Com_Vara.png?v=20261213-r2';
function loadFishingSheet(){
 if(!root.Image||fishSheet||fishLoading)return;
 fishLoading=true;
 const im=new root.Image();
 im.onload=()=>{fishLoading=false;if(im.naturalWidth===FISH_W*3&&im.naturalHeight===FISH_H*8){fishSheet=im;fishLastError='';fishRetry=0;console.info('[Ilhama] Pescaria integrada: 24 quadros carregados.');}else{fishLastError='Dimensoes invalidas '+im.naturalWidth+'x'+im.naturalHeight;console.warn('[Ilhama] '+fishLastError);}};
 im.onerror=()=>{fishLoading=false;fishLastError='Falha ao carregar '+fishURL;console.warn('[Ilhama] '+fishLastError);if(fishRetry++<3)root.setTimeout?.(loadFishingSheet,1500*fishRetry);};
 im.src=fishURL+(fishRetry?'&retry='+fishRetry:'');
}
function drawIntegratedFishing(g,player,local,dir,elapsed,x,y,h,reduced=false){
 if(!player)return false;
 const look=(local&&local.id===player.id?local:player).appearance||{};
 if(look.body==='female')return false;
 if(!fishSheet){loadFishingSheet();return false;}
 const row=Math.max(0,fishDirs.indexOf(dir));
 const direction=fishDirs[row],A=root.IlhamaPoseAppearance,N=root.IlhamaNewCharacters;
 try{
  const t=Math.max(0,Number(elapsed)||0),f=reduced?2:t<300?0:t<650?1:2,n=row*3+f;
  const app=A?.normalize?.(look)||{body:'male',skin:'original',hairStyle:'bald',hairColor:'brown'};
  const hairReady=app.hairStyle==='bald'||!!N?.ready?.('male');
  const key=[n,app.skin,app.hairStyle,app.hairColor,hairReady].join('|');
  let tile=fishTiles.get(key);
  if(!tile){
   tile=root.document.createElement('canvas');tile.width=FISH_W;tile.height=FISH_H;const c=tile.getContext('2d',{willReadFrequently:true});
   c.drawImage(fishSheet,f*FISH_W,row*FISH_H,FISH_W,FISH_H,0,0,FISH_W,FISH_H);
   if(app.skin!=='original'&&N?.recolorSkin){const px=c.getImageData(0,0,FISH_W,FISH_H);N.recolorSkin(px.data,app.skin);c.putImageData(px,0,0);}
   if(app.hairStyle!=='bald'&&hairReady&&N?.drawRegisteredHair&&A?.sourceDirection){
    const [hx,hy]=fishHeads[n];N.drawRegisteredHair(c,app,A.sourceDirection(direction),hx,hy,65);
   }
   if(fishTiles.size>=48)fishTiles.delete(fishTiles.keys().next().value);
   fishTiles.set(key,tile);
  }
  let m=fishMetrics.get(direction);
  if(!m){
   const cardinal=direction.startsWith('up')?'up':direction.startsWith('down')?'down':direction;
   const ref=root.IlhamaDiagonalBody?.reference?.('male',direction)||N?.idleReference?.(look,cardinal);
   if(ref){const dst=bounds(ref,W,H);if(dst){m={base:dst.b+1,height:dst.b-dst.t+1};fishMetrics.set(direction,m);}}
  }
  // Use the same normal on-foot scale whenever an optional reference is not ready yet.
  m=m||{base:224,height:172};
  const scale=h*m.height/(H*205),base=y-h*123/128+m.base*h/H;
  g.save();try{g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(tile,x-FISH_FOOT_X*scale,base-FISH_FOOT_Y*scale,FISH_W*scale,FISH_H*scale);}finally{g.restore();}
  fishLastDraw={direction,frame:f};fishLastError='';return true;
 }catch(e){const msg=String(e?.message||e);if(fishLastError!==msg)console.warn('[Ilhama] Pescaria integrada:',msg);fishLastError=msg;return false;}
}
function fishingStatus(){return {loaded:!!fishSheet,loading:fishLoading,lastError:fishLastError,lastDraw:fishLastDraw,url:fishURL};}

const reactions=new Map();
function react(id,now){if(!id)return;for(const [key,until] of reactions)if(until<=now)reactions.delete(key);reactions.set(id,now+420);}
function reacting(id,now){return (reactions.get(id)||0)>now;}
root.IlhamaIdleV1={draw,frame,drawActivity,drawIntegratedFishing,fishingStatus,react,reacting,resetReactions:()=>reactions.clear(),ready:()=>images.size+normalized.size};load();loadFishingSheet();
})(typeof window==='undefined'?globalThis:window);
