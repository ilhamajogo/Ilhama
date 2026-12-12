/* Approved diagonal on-foot body frames. Preserve existing composite for equipped characters. */
(function(root){'use strict';
const W=192,H=256,dirs=['downLeft','upLeft','upRight','downRight'],bodies=['male','female'],BASE='/assets/characters-v3/diagonal/';
const frames=new Map(),tinted=new Map();let pending=null,ready=false,error='';
function frameIndex(walking,elapsed){return walking?1+Math.floor(Math.max(0,Number(elapsed)||0)/130)%3:0;}
function frameKey(body,dir,frame){return body+'-'+dir+'-'+frame;}
function compatible(source){return !source?.equipped&&!source?.visuals?.set&&!source?.visuals?.weapon&&!['head','shirt','pants','boots','back','main','off','accessory','ammo'].some(k=>!!source?.gear?.[k]);}
async function load(){if(ready)return true;if(pending)return pending;error='';pending=(async()=>{const jobs=[];for(const body of bodies)for(const dir of dirs)for(let f=0;f<4;f++)jobs.push(frameKey(body,dir,f));const temp=new Map();try{let cursor=0;async function worker(){while(cursor<jobs.length){const k=jobs[cursor++],r=await fetch(BASE+k+'.webp?v=1');if(!r.ok)throw Error('Sprite ausente: '+k);const im=await createImageBitmap(await r.blob());if(im.width!==W||im.height!==H){im.close();throw Error('Dimensões inválidas: '+k);}temp.set(k,im);}}const results=await Promise.allSettled(Array.from({length:6},worker));const bad=results.find(r=>r.status==='rejected');if(bad)throw bad.reason;if(temp.size!==32)throw Error('Sprites incompletas.');for(const [k,im] of temp)frames.set(k,im);ready=true;return true;}catch(e){for(const im of temp.values())im.close();error=e.message;throw e;}finally{pending=null;}})();return pending;}

function sprite(k,look,dir){
 const original=frames.get(k),N=root.IlhamaNewCharacters;if(!original)return null;
 const style=(!look.hairStyle||look.hairStyle==='original')?'short':look.hairStyle;
 if(style==='bald'&&(!look.skin||look.skin==='original'))return original;
 if(!N?.ready(look.body==='female'?'female':'male'))return null;
 const ck=[k,look.skin,style,look.hairColor].join('|');if(tinted.has(ck))return tinted.get(ck);
 const c=root.document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(original,0,0);
 const data=g.getImageData(0,0,W,H);
 if(look.skin&&look.skin!=='original'){N.recolorSkin(data.data,look.skin);g.putImageData(data,0,0);}
 if(style!=='bald'){
  let top=H;for(let y=0;y<H&&top===H;y++)for(let x=0;x<W;x++)if(data.data[(y*W+x)*4+3]>128){top=y;break;}
  if(top===H)return null;
  let lo=W,hi=-1;for(let y=top+5;y<Math.min(H,top+42);y++)for(let x=0;x<W;x++)if(data.data[(y*W+x)*4+3]>128){lo=Math.min(lo,x);hi=Math.max(hi,x);}
  if(hi<=lo||!N.drawRegisteredHair(g,{...look,hairStyle:style},dir.startsWith('up')?'up':'down',(lo+hi)/2,top,hi-lo+1))return null;
 }
 if(tinted.size>=96)tinted.delete(tinted.keys().next().value);tinted.set(ck,c);return c;
}
function draw(g,player,local,dir,walking,elapsed,x,y,h){
 const source=local&&player.id===local.id?local:player;
 if(!ready||!dirs.includes(dir)||root.IlhamaMount?.active(player.id)||!compatible(source))return false;
 try{const look=source.appearance||{},body=look.body==='female'?'female':'male',im=sprite(frameKey(body,dir,frameIndex(walking,elapsed)),look,dir);if(!im)return false;const w=h*W/H;g.save();try{g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(im,Math.round(x-w/2),Math.round(y-h*123/128),Math.round(w),Math.round(h));}finally{g.restore();}return true;}catch(e){console.warn('Diagonal body',e);return false;}
}
const api={load,compatible,draw,frameIndex,frameKey,dirs,bodies,ready:()=>ready,status:()=>error};if(typeof module==='object'&&module.exports)module.exports=api;else {root.IlhamaDiagonalBody=api;void load().catch(e=>console.warn('Diagonais indisponíveis',e));}
})(typeof window==='undefined'?globalThis:window);
