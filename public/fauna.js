/* Ilhama v0.2.0 — directional atlas player. Source artwork preserved. */
(function(root){
'use strict';
const species=['deer','young_wolf','boar','crab'],dirs=['down','up','left','right'],images=new Map(),sizes={deer:1.45,young_wolf:1.33,boar:1.36,crab:.85};
const readySpecies=new Set();let pending=null;
function readImage(src){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Sprite de fauna inválido'));im.src=src;});}
function frame(walking,elapsed,reduced=false){return walking&&!reduced?1+Math.min(3,Math.floor(Math.max(0,Number(elapsed)||0)/65)):0;}
function load(fetcher=fetch,decode=readImage){if(pending)return pending;pending=Promise.allSettled(species.map(async id=>{
 const res=await fetcher('assets/fauna-v020/'+id+'.json?v=020');if(!res.ok)throw Error('Pacote '+id);
 const pack=await res.json();
 const decoded=await Promise.all(dirs.map(async dir=>{const key=id+'/'+dir,src=pack[key];if(typeof src!=='string'||!src.startsWith('data:image/png;base64,'))throw Error('Atlas ausente: '+key);const im=await decode(src);if(im.width!==640||im.height!==128)throw Error('Dimensão incorreta: '+key);return [key,im];}));
 for(const [key,im] of decoded)images.set(key,im);readySpecies.add(id);
 })).then(()=>[...readySpecies]);return pending;}
function draw(g,id,x,y,cell,tilt,dir,phase=0){if(!readySpecies.has(id))return false;const im=images.get(id+'/'+(dirs.includes(dir)?dir:'down'));if(!im)return false;
 const n=Number.isInteger(phase)&&phase>=0&&phase<=4?phase:0,side=cell*sizes[id];g.drawImage(im,n*128,0,128,128,Math.round(x+cell/2-side/2),Math.round(y+cell*tilt-side*122/128),Math.round(side),Math.round(side));return true;}
function life(o,now,reduced=false){const dir=o.walking?(o.dir||o.facing||'down'):(o.facing||o.dir||'down');if(reduced)return {frame:o.walking?1+Math.min(3,Math.floor(Math.max(0,o.stepElapsed||0)/Math.max(260,o.stepDuration||620)*4)):0,dir,dx:0,dy:0,sx:1,sy:1};const seed=(o.id||'').split('').reduce((s,c)=>s+c.charCodeAt(0),0),t=now+seed*37,run=o.gait==='run'||o.behavior==='flee';let dx=0,dy=0,sx=1,sy=1+.016*Math.sin(t/410),n=0;if(o.walking){const pace=Math.max(260,o.stepDuration||620);n=1+Math.min(3,Math.floor(Math.max(0,o.stepElapsed||0)/pace*4));dy=-Math.abs(Math.sin(t/(run?75:125)))*(run?.045:.018);sy=1+.012*Math.sin(t/80);}if(!o.walking&&!o.attackMs&&!o.reactMs&&o.behavior!=='flee'&&o.behavior!=='alert'){if(o.idleActivity==='foraging'){const pulse=.5-.5*Math.cos(t/340);sy-=.055*pulse;dy+=.016*pulse;dx+=Math.sin(t/460)*.012;}else if(o.idleActivity==='watching'){sx+=.012*Math.sin(t/480);}}if(o.attackMs>0){const u=Math.max(0,Math.min(1,o.attackMs/450)),pulse=Math.sin(Math.PI*u)*.13;n=2;dx+=(dir==='left'?-pulse:dir==='right'?pulse:0);dy+=(dir==='up'?-pulse:dir==='down'?pulse:0);sx=1+.06*Math.sin(Math.PI*u);sy=.98;}else if(o.reactMs>0){const u=Math.max(0,Math.min(1,o.reactMs/450)),pulse=Math.sin(Math.PI*u)*.045;dx+=Math.sin(t/31)*pulse;dy-=pulse;sy*=.97;}return {frame:n,dir,dx,dy,sx,sy};}
// Shared visual states use the approved directional artwork. Derived hit and resting poses do not alter the source atlas.
function drawState(g,id,x,y,cell,tilt,dir,state='idle',phase=0){if(!readySpecies.has(id))return false;g.save();try{if(state==='dead'){const cx=x+cell/2,foot=y+cell*tilt;g.translate(cx,foot);g.scale(1,.58);g.rotate(id==='crab'?Math.PI:Math.PI/2);g.filter='saturate(.48) brightness(.82)';return draw(g,id,-cell/2,-cell*tilt*.46,cell*.88,tilt,'right',0);}if(state==='hit'){g.filter='brightness(1.28) saturate(.8)';return draw(g,id,x,y,cell,tilt,dir,2);}return draw(g,id,x,y,cell,tilt,dir,state==='walk'?Math.max(1,phase):0);}finally{g.restore();}}
const api={load,draw,drawState,frame,life,ready:id=>readySpecies.has(id),species,dirs};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaFauna=api;
})(typeof window==='undefined'?globalThis:window);
