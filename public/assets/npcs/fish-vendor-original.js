/* Fish seller: approved original atlas, silent proximity greeting, stationary. */
(function(root){'use strict';
const previous=typeof module==='object'&&module.exports?require('./dockworker-original'):root.IlhamaNpcOriginals;
const id='npc_fish_vendor',dirs={down:0,up:1,right:2,left:3},ids=[...previous.ids,id],W=76,H=88;let im=null,loading=null;
// Decode original high-resolution rows once; old atlas is a safe fallback.
function readImage(src,w,h){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>im.naturalWidth===w&&im.naturalHeight===h?resolve(im):reject(Error('Dimensão de sprite inválida: '+src));im.onerror=()=>reject(Error('Falha de imagem: '+src));im.src=src;});}
async function loadQualityAtlas(name,w,h,columns=4){
 const cv=document.createElement('canvas');cv.width=w*4;cv.height=h*3;const g=cv.getContext('2d');g.imageSmoothingEnabled=false;
 try{
  const rows=await Promise.all([0,1,2].map(i=>readImage('/assets/npcs/'+name+'-hq-'+i+'.webp?v=1',w*columns,h)));
  rows.forEach((row,i)=>{g.drawImage(row,0,i*h);if(columns===3){g.save();g.translate(w*4,i*h);g.scale(-1,1);g.drawImage(row,w*2,0,w,h,0,0,w,h);g.restore();}});
 }catch(e){console.warn('Ilhama: usando atlas de reserva',name,e);const old=await readImage('/assets/npcs/'+name+'.png?v=1',w*2,h*3/2);g.clearRect(0,0,cv.width,cv.height);g.drawImage(old,0,0,cv.width,cv.height);}
 return cv;
}

function createVendorGreeting(){const states=new Map();return {tick(now,player,actors){const live=new Set(),out=new Map();if(!player){states.clear();return out;}for(const a of actors){if(a.id!==id)continue;const key=a.speechKey??id+':'+a.x+':'+a.y;live.add(key);const near=Math.hypot(a.x-player.x,a.y-player.y)<=2;let s=states.get(key);if(!s&&near){s={entered:now,left:null};states.set(key,s);}if(!s)continue;if(!near&&s.left===null)s.left=now;else if(near&&s.left!==null){s.left=null;s.entered=now;}if(s.left!==null&&now-s.left>=450){states.delete(key);continue;}const elapsed=now-s.entered;out.set(key,s.left!==null?{phase:'place',elapsed:0}:elapsed<250?{phase:'hold',elapsed}:elapsed<850?{phase:'place',elapsed:elapsed-250}:{phase:'wave',elapsed:elapsed-850});}for(const key of states.keys())if(!live.has(key))states.delete(key);return out;}};}
function frameRect(npc,dir,pose){if(npc!==id)return previous.frameRect(npc,dir,pose);return [(dirs[dir]??0)*W,({hold:0,place:1,wave:2}[pose?.vendorPhase]??0)*H,W,H];}
function load(){if(loading)return loading;if(typeof Image==='undefined')return Promise.resolve(false);loading=Promise.all([previous.load(),loadQualityAtlas('fish-vendor',W,H,3).then(cv=>{im=cv;return true;}).catch(e=>{console.warn(e);return false;})]);return loading;}
function draw(g,npc,dir,pose,x,y,h,options={}){if(npc!==id)return previous.draw(g,npc,dir,pose,x,y,h,options);if(!im||im.width!==W*4||im.height!==H*3)return false;const phase=options.vendor?.phase||'hold',elapsed=options.vendor?.elapsed||0,r=frameRect(npc,dir,{vendorPhase:phase}),w=h*W/H,left=Math.round(x-w/2),top=Math.round(y-h*84/H),dw=Math.max(1,Math.round(w)),dh=Math.max(1,Math.round(h));g.save();g.imageSmoothingEnabled=dh<H;g.imageSmoothingQuality='high';g.drawImage(im,...r,left,top,dw,dh);
// Tiny waving motion above the fixed crate, without sliding the body or feet.
if(phase==='wave'&&elapsed<1500&&!options.reduced){const [sx,sy]=r,d=dirs[dir]??0;const hx=[54,58,53,23][d],hy=[27,26,27,27][d],rw=18,rh=22;g.save();g.translate(left+hx*dw/W,top+hy*dh/H);g.rotate(Math.sin(elapsed/115)*.075);g.drawImage(im,sx+hx-8,sy+hy-10,rw,rh,-8*dw/W,-10*dh/H,rw*dw/W,rh*dh/H);g.restore();}g.restore();return true;}
const api={...previous,ids,frameRect,load,draw,createVendorGreeting,loadQualityAtlas};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaNpcOriginals=api;
})(typeof window==='undefined'?globalThis:window);
