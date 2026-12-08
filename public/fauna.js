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
const api={load,draw,frame,ready:id=>readySpecies.has(id),species,dirs};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaFauna=api;
})(typeof window==='undefined'?globalThis:window);
