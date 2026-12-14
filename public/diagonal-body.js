/* Approved diagonal on-foot body frames. Body and hair only. */
(function(root){'use strict';
const W=192,H=256,dirs=['downLeft','upLeft','upRight','downRight'],bodies=['male','female'],BASE='/assets/characters-v3/diagonal/';
const frames=new Map();let pending=null,ready=false,error='';
function frameIndex(walking,elapsed){return walking?1+Math.floor(Math.max(0,Number(elapsed)||0)/130)%3:0;}
function frameKey(body,dir,frame){return body+'-'+dir+'-'+frame;}
function compatible(){return true;}
async function load(){if(ready)return true;if(pending)return pending;error='';pending=(async()=>{const jobs=[];for(const body of bodies)for(const dir of dirs)for(let f=0;f<4;f++)jobs.push(frameKey(body,dir,f));const temp=new Map();try{let cursor=0;async function worker(){while(cursor<jobs.length){const k=jobs[cursor++],r=await fetch(BASE+k+'.webp?v=1');if(!r.ok)throw Error('Sprite ausente: '+k);const im=await createImageBitmap(await r.blob());if(im.width!==W||im.height!==H){im.close();throw Error('Dimensões inválidas: '+k);}temp.set(k,im);}}const results=await Promise.allSettled(Array.from({length:6},worker));const bad=results.find(r=>r.status==='rejected');if(bad)throw bad.reason;if(temp.size!==32)throw Error('Sprites incompletas.');for(const [k,im] of temp)frames.set(k,im);ready=true;return true;}catch(e){for(const im of temp.values())im.close();error=e.message;throw e;}finally{pending=null;}})();return pending;}

function sprite(k,look,dir){const original=frames.get(k),A=root.IlhamaPoseAppearance;if(!original||!A)return null;const layers=A.compose(original,'foot/'+k,W,H,look,dir);if(layers.look.hairStyle!=='bald'&&!layers.hair)return null;return layers;}
function draw(g,player,local,dir,walking,elapsed,x,y,h){
 const source=local&&player.id===local.id?local:player;
 if(!ready||!dirs.includes(dir)||root.IlhamaMount?.active(player.id)||!compatible(source))return false;
 try{const look=source.appearance||{},body=look.body==='female'?'female':'male';if((walking||body==='female')&&root.IlhamaIdleV1?.draw(g,look,dir,frames.get(frameKey(body,dir,0)),x,y,h,walking?'caminhada':'parado',walking?Math.floor(Math.max(0,Number(elapsed)||0)/115)%4:0))return true;const im=sprite(frameKey(body,dir,frameIndex(walking,elapsed)),look,dir,source.gear);if(!im)return false;const w=h*W/H;g.save();try{g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';const dx=Math.round(x-w/2),dy=Math.round(y-h*123/128),dw=Math.round(w),dh=Math.round(h);g.drawImage(im.body,dx,dy,dw,dh);if(im.hair)g.drawImage(im.hair,dx,dy,dw,dh);}finally{g.restore();}return true;}catch(e){console.warn('Diagonal body',e);return false;}
}
const api={reference:(body,dir)=>frames.get(frameKey(body,dir,0)),load,compatible,draw,frameIndex,frameKey,dirs,bodies,ready:()=>ready,status:()=>error};if(typeof module==='object'&&module.exports)module.exports=api;else {root.IlhamaDiagonalBody=api;void load().catch(e=>console.warn('Diagonais indisponíveis',e));}
})(typeof window==='undefined'?globalThis:window);
