// Licensed OpenTibia community sheets, not proprietary Tibia assets.
// Crops are keyed to the existing visual IDs. Magenta background becomes transparent.
const ROOT='./assets/community/';
async function load(name){const im=new Image();im.src=ROOT+name+'.png';await im.decode();return im;}
function crop(im,x,y,w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(im,x,y,w,h,0,0,w,h);
 const data=ctx.getImageData(0,0,w,h);
 for(let i=0;i<data.data.length;i+=4)if(data.data[i]===255&&data.data[i+1]===0&&data.data[i+2]===255)data.data[i+3]=0;
 ctx.putImageData(data,0,0);return c;
}
function assemble(im,frames,rows,fn){
 const out=document.createElement('canvas');out.width=frames*32;out.height=rows*32;
 const ctx=out.getContext('2d');ctx.imageSmoothingEnabled=false;
 for(let y=0;y<rows;y++)for(let x=0;x<frames;x++){
  const [sx,sy,w,h]=fn(x,y),c=crop(im,sx,sy,w,h),pixels=c.getContext('2d').getImageData(0,0,w,h).data;
  let left=w,top=h,right=-1,bottom=-1;
  for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++)if(pixels[(yy*w+xx)*4+3]){left=Math.min(left,xx);top=Math.min(top,yy);right=Math.max(right,xx);bottom=Math.max(bottom,yy);}
  if(right<left)continue;
  const cw=right-left+1,ch=bottom-top+1,scale=Math.min(1,30/cw,29/ch),dw=Math.round(cw*scale),dh=Math.round(ch*scale);
  ctx.drawImage(c,left,top,cw,ch,x*32+Math.floor((32-dw)/2),y*32+28-dh,dw,dh);
 }
 return out;
}
function tiles(im,positions){const c=document.createElement('canvas');c.width=64;c.height=32;const ctx=c.getContext('2d');positions.forEach(([x,y],i)=>ctx.drawImage(im,x,y,32,32,i*32,0,32,32));return c;}
export async function loadCommunityArt(){
 const [ground,creatures,outfits,nature]=await Promise.all(['otsp_tiles_01','otsp_creatures_01','otsp_creatures_03','otsp_nature_01'].map(load));
 const sheets=new Map(),decor=new Map(),roads=new Map();
 // Four direction rows, two phases from the first twelve 64-pixel outfit cells.
 const human=assemble(outfits,2,4,(frame,dir)=>[0,(dir*3+frame)*64,64,64]);
 for(const id of ['knight','paladin','sorcerer','druid'])sheets.set('outfit-'+id,human);
 sheets.set('monster-mossling',assemble(creatures,2,1,f=>[f*32,160,32,32]));
 sheets.set('monster-stone-guard',assemble(creatures,2,1,f=>[f*64,256,64,64]));
 sheets.set('monster-sentinel',assemble(outfits,2,1,f=>[f*64,1024,64,64]));
 const groundMap={ilhama:[[64,32],[96,32]],floresta:[[0,64],[32,64]],cavernas:[[160,352],[192,352]],ruinas:[[64,352],[96,352]]};
 for(const [id,coords] of Object.entries(groundMap))sheets.set('tile-'+id,tiles(ground,coords));
 for(const [id,coords] of Object.entries({ilhama:[[32,448],[64,448]],floresta:[[224,288],[256,288]],cavernas:[[64,320],[96,320]],ruinas:[[0,448],[32,448]]}))roads.set(id,tiles(ground,coords));
 decor.set('tree',crop(nature,0,480,64,64));
 decor.set('grass',crop(nature,0,192,32,32));
 decor.set('rock',crop(nature,0,1376,32,32));
 decor.set('crystal',crop(nature,384,1472,64,64));
 return {sheets,decor,roads};
}
