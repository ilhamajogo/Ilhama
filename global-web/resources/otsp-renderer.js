import {parseDat,spriteReader,spriteIndex,visualIds} from './otsp.js';
const read=async name=>{const r=await fetch('./assets/community/'+name);if(!r.ok)throw Error('Arquivo gráfico indisponível: '+name);return new Uint8Array(await r.arrayBuffer());};
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
export async function loadPack(){
 const [dat,spr]=await Promise.all([read('otsp.dat'),read('otsp.spr')]);const reader=spriteReader(spr),{defs,max}=parseDat(dat,reader.count),tiles=new Map(),frames=new Map();
 function tile(id){if(!tiles.has(id)){const c=cv(32,32);c.getContext('2d').putImageData(new ImageData(reader.rgba(id),32,32),0,0);tiles.set(id,c);}return tiles.get(id);}
 function frame(category,id,dir=0,phase=0,patternY=0,patternZ=0){
  const d=defs.get(category+':'+id);if(!d)return null;
  const key=[category,id,dir%d.px,phase%d.phases,patternY%d.py,patternZ%d.pz].join(':');
  if(!frames.has(key)){
   const c=cv(d.w*32,d.h*32),ctx=c.getContext('2d');
   // Outfit layer 1 is a color mask, not a visible layer. Base art remains unmodified.
   const layers=category==='outfit'?1:d.layers;
   for(let l=0;l<layers;l++)for(let y=0;y<d.h;y++)for(let x=0;x<d.w;x++)ctx.drawImage(tile(d.sprites[spriteIndex(d,x,y,l,dir,phase,patternY,patternZ)]),(d.w-x-1)*32,(d.h-y-1)*32);
   if(frames.size>=512)frames.delete(frames.keys().next().value);
   frames.set(key,c);
  }
  return frames.get(key);
 }
 function draw(ctx,category,id,x,y,size,dir=0,phase=0,patternY=0){
  const f=frame(category,id,dir,phase,patternY);if(!f)return false;
  ctx.imageSmoothingEnabled=false;const scale=size/32,d=defs.get(category+':'+id);
  ctx.drawImage(f,Math.round(x-(f.width-32+d.displace[0])*scale),Math.round(y-(f.height-32+d.displace[1])*scale),Math.round(f.width*scale),Math.round(f.height*scale));return true;
 }
 return {defs,max,count:reader.count,frame,draw,visualIds};
}
