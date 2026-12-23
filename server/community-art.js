// Licensed OpenTibia community sprite sheets. Gameplay IDs stay independent.
const ROOT='./assets/community/';
async function load(name){const im=new Image();im.src=ROOT+name+'.png';await im.decode();return im;}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function crop(im,x,y,w,h){
 if(x<0||y<0||x+w>im.width||y+h>im.height)throw Error('sprite crop outside sheet');
 const c=canvas(w,h),ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(im,x,y,w,h,0,0,w,h);
 const d=ctx.getImageData(0,0,w,h);
 for(let i=0;i<d.data.length;i+=4)if(d.data[i]===255&&d.data[i+1]===0&&d.data[i+2]===255)d.data[i+3]=0;
 ctx.putImageData(d,0,0);return c;
}
const colors={knight:[[168,160,151],[126,40,34],[95,99,110],[65,58,49]],paladin:[[195,168,101],[79,110,137],[98,80,53],[79,68,55]],sorcerer:[[174,154,201],[95,57,139],[48,43,73],[69,58,94]],druid:[[178,163,110],[55,108,65],[79,90,45],[63,59,40]]};
export function recolorPixel(r,g,b,mr,mg,mb,palette){
 let part=-1;if(mr>200&&mg>200&&mb<40)part=0;else if(mr>200&&mg<40&&mb<40)part=1;else if(mg>200&&mr<40&&mb<40)part=2;else if(mb>200&&mr<40&&mg<40)part=3;
 if(part<0)return [r,g,b];
 const lum=(r*.299+g*.587+b*.114)/128;
 return palette[part].map(x=>Math.min(255,Math.round(x*lum)));
}
function humanFrame(im,row,vocation){
 const base=crop(im,0,row*64,64,64),mask=crop(im,64,row*64,64,64);
 const ctx=base.getContext('2d'),d=ctx.getImageData(0,0,64,64),m=mask.getContext('2d').getImageData(0,0,64,64).data;
 for(let i=0;i<d.data.length;i+=4)if(d.data[i+3]&&m[i+3]){
  const p=recolorPixel(...d.data.slice(i,i+3),...m.slice(i,i+3),colors[vocation]);d.data.set(p,i);
 }
 ctx.putImageData(d,0,0);
 if(vocation==='knight')ctx.drawImage(crop(im,128,row*64,64,64),0,0);
 return base;
}
function assemble(frames,rows,frameFn){
 const out=canvas(frames*32,rows*32),ctx=out.getContext('2d');ctx.imageSmoothingEnabled=false;
 const cells=[];let left=Infinity,top=Infinity,right=-1,bottom=-1;
 for(let y=0;y<rows;y++)for(let x=0;x<frames;x++){
  const c=frameFn(x,y),p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;cells.push(c);
  for(let yy=0;yy<c.height;yy++)for(let xx=0;xx<c.width;xx++)if(p[(yy*c.width+xx)*4+3]){left=Math.min(left,xx);top=Math.min(top,yy);right=Math.max(right,xx);bottom=Math.max(bottom,yy);}
 }
 if(right<left)throw Error('empty sprite');
 const w=right-left+1,h=bottom-top+1,s=Math.min(1,30/w,29/h),dw=Math.round(w*s),dh=Math.round(h*s);
 cells.forEach((c,i)=>ctx.drawImage(c,left,top,w,h,(i%frames)*32+Math.floor((32-dw)/2),Math.floor(i/frames)*32+28-dh,dw,dh));
 return out;
}
function tiles(im,positions){const c=canvas(positions.length*32,32),ctx=c.getContext('2d');positions.forEach(([x,y],i)=>ctx.drawImage(crop(im,x,y,32,32),i*32,0));return c;}
export async function loadCommunityArt(){
 const [ground,creatures,outfits,nature,equipment,town]=await Promise.all(['otsp_tiles_01','otsp_creatures_01','otsp_creatures_03','otsp_nature_01','otsp_equipment_01','otsp_town_01'].map(load));
 const sheets=new Map(),decor=new Map(),roads=new Map(),services=new Map();
 // Two walking phases, common frame bounds to prevent bobbing from individual cropping.
 for(const id of Object.keys(colors))sheets.set('outfit-'+id,assemble(2,4,(f,d)=>humanFrame(outfits,d*3+f+1,id)));
 sheets.set('monster-mossling',assemble(2,1,f=>crop(outfits,f*32,1408,32,32)));
 sheets.set('monster-stone-guard',assemble(2,1,f=>crop(creatures,f*64,256,64,64)));
 sheets.set('monster-sentinel',assemble(2,1,f=>crop(outfits,f*64,1024,64,64)));
 const groundMap={ilhama:[[64,32],[96,32]],floresta:[[0,64],[32,64]],cavernas:[[160,320],[192,320]],ruinas:[[64,352],[96,352]]};
 for(const [id,coords] of Object.entries(groundMap))sheets.set('tile-'+id,tiles(ground,coords));
 for(const [id,coords] of Object.entries({ilhama:[[32,448],[64,448]],floresta:[[192,288],[224,288]],cavernas:[[64,320],[96,320]],ruinas:[[0,448],[32,448]]}))roads.set(id,tiles(ground,coords));
 for(const [id,x,y,w,h] of [['tree',192,480,64,64],['grass',0,192,32,32],['rock',352,1376,32,32],['crystal',384,1472,64,64],['leaf',128,128,32,32]])decor.set(id,crop(nature,x,y,w,h));
 decor.set('pillar',crop(town,192,320,64,64));
 const serviceRects={temple:[0,1536,96,96],bank:[0,128,64,64],depot:[384,128,64,64],merchant:[320,768,64,64],forge:[192,448,64,64],training:[192,320,64,64],guild:[192,704,64,64],adventures:[320,704,64,64]};
 for(const [id,rect] of Object.entries(serviceRects))services.set(id,crop(town,...rect));
 sheets.set('item-leaf',decor.get('leaf'));sheets.set('item-stone',decor.get('rock'));
 sheets.set('item-potion',crop(equipment,0,1408,32,32));
 sheets.set('item-fireblade',crop(equipment,32,128,32,32));
 return {sheets,decor,roads,services};
}
