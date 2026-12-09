/* Native-frame tailoring of the approved clothing art. No source atlas is overwritten. */
(function(root){'use strict';
const W=96,H=128,SLOTS=['shirt','pants','boots','head'];
const pos=(x,y)=>(y*W+x)*4,inside=(x,y)=>x>=0&&x<W&&y>=0&&y<H,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const kind=(m,i)=>m[i+2]>128?'underwear':m[i]>128&&m[i+1]<128?'skin':m[i+1]>128&&m[i]<128?'hair':'other';
function bounds(p){let l=W,t=H,r=-1,b=-1;const rows=[];for(let y=0;y<H;y++){let a=W,z=-1;for(let x=0;x<W;x++)if(p[pos(x,y)+3]>=128){a=Math.min(a,x);z=Math.max(z,x);}rows[y]=z>=a?[a,z]:null;if(z>=a){l=Math.min(l,a);r=Math.max(r,z);t=Math.min(t,y);b=Math.max(b,y);}}return b>=t?{l,t,r,b,rows}:null;}
function nearest(p,x,y,rx,ry){let best=-1,score=Infinity;for(let dy=-ry;dy<=ry;dy++)for(let dx=-rx;dx<=rx;dx++){if(!inside(x+dx,y+dy))continue;const i=pos(x+dx,y+dy);if(p[i+3]<235)continue;const d=dx*dx+dy*dy*2;if(d<score){score=d;best=i;}}return best;}
function nearbyBody(body,x,y,r){for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(dx*dx+dy*dy>r*r||!inside(x+dx,y+dy))continue;if(body[pos(x+dx,y+dy)+3]>100)return true;}return false;}
function repairSlot(body,mask,garment,slot,dir){
 const out=new Uint8ClampedArray(garment),b=bounds(garment);if(!b)return out;
 const height=Math.max(1,b.b-b.t+1),side=dir==='left'||dir==='right';
 // Remove only pixels far away from the original silhouette. Allow loose fabric and outlines.
 const margin=slot==='head'?6:slot==='shirt'?6:5;
 for(let y=b.t;y<=b.b;y++)for(let x=b.l;x<=b.r;x++){const i=pos(x,y);if(garment[i+3]&&body[i+3]<30&&!nearbyBody(body,x,y,margin))out.fill(0,i,i+4);}
 if(slot==='head')return out; // The dedicated hood rim repair protects the face aperture.
 for(let y=Math.max(0,b.t-1);y<=Math.min(H-1,b.b+1);y++){
  const f=(y-b.t)/height,row=b.rows[y]||b.rows[y-1]||b.rows[y+1];if(!row)continue;
  const [l,r]=row,mid=(l+r)/2;
  for(let x=Math.max(0,l-7);x<=Math.min(W-1,r+7);x++){
   const i=pos(x,y),type=kind(mask,i);if(body[i+3]<155||garment[i+3]>=225||!['skin','underwear'].includes(type))continue;
   const outside=Math.max(l-x,x-r,0);let rx=4,ry=3;
   if(slot==='shirt'){
    // Preserve neck and collar opening, and exposed hands/forearms below cuffs.
    if(f<.09||f>1||type==='skin'&&f>.76&&outside>0)continue;
    if(type==='skin'&&f>.61&&(side?(dir==='left'?x<mid:x>mid):outside>1))continue;
    if(type==='skin'&&f>.8&&outside>0)continue;
    if(outside>(f<.56?6:2))continue;rx=f<.56?6:3;
   }else if(slot==='pants'){
    // At waist height, only replace original shorts, never the hands at the hip.
    if(f<0||f>1||type==='skin'&&f<.42||outside>4)continue;rx=4;ry=3;
   }else if(slot==='boots'){
    // Extend over the feet only near the existing boot silhouette, not bare calves.
    if(f<.15||outside>4)continue;rx=4;ry=2;
   }
   const sample=nearest(garment,x,y,rx,ry);if(sample<0)continue;
   // Reuse fabric colors; slight shading matches the underlying body without copying skin tones.
   const lum=.2126*body[i]+.7152*body[i+1]+.0722*body[i+2];
   const ref=.2126*body[sample]+.7152*body[sample+1]+.0722*body[sample+2];
   const shade=body[sample+3]>155?clamp(lum/Math.max(55,ref),.82,1.08):.96;
   for(let c=0;c<3;c++)out[i+c]=Math.round(clamp(garment[sample+c]*shade,0,255));out[i+3]=body[i+3];
  }
 }return out;
}
function bridgeCuffs(body,mask,pants,boots){const out=new Uint8ClampedArray(boots);for(let x=0;x<W;x++)for(let y=2;y<H;y++){const i=pos(x,y);if(boots[i+3]<210)continue;for(let gap=1;gap<=2;gap++){const top=y-gap-1;if(top<0||pants[pos(x,top)+3]<210)continue;let ok=true;for(let n=1;n<=gap;n++){const k=pos(x,y-n);if(body[k+3]<155||pants[k+3]>100||boots[k+3]>100||!['skin','underwear'].includes(kind(mask,k))){ok=false;break;}}if(ok)for(let n=1;n<=gap;n++)out.set(boots.subarray(i,i+4),pos(x,y-n));break;}}return out;}
function prepare(dir,count,bodyImage,maskImage,layers,rules,createCanvas){
 const canvas=createCanvas();canvas.width=W;canvas.height=H;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=false;
 function read(im,j,rule=[1,1,0,0]){const [sx,sy,dx,dy]=rule;ctx.clearRect(0,0,W,H);ctx.drawImage(im,j*W,0,W,H,dx,dy,W*sx,H*sy);return ctx.getImageData(0,0,W,H).data;}
 function atlas(){const c=createCanvas();c.width=W*count;c.height=H;return c;}
 const result=Object.fromEntries(SLOTS.map(s=>[s,atlas()])),joined=atlas();
 function put(c,p,j){const g=c.getContext('2d'),im=g.createImageData(W,H);im.data.set(p);g.putImageData(im,j*W,0);}
 for(let j=0;j<count;j++){const body=read(bodyImage,j),mask=read(maskImage,j),fixed={};
  for(const slot of SLOTS){const garment=read(layers[slot],j,rules[j]?.[slot]);if(!bounds(garment))throw Error('Peça vazia: '+slot+' frame '+j);fixed[slot]=repairSlot(body,mask,garment,slot,dir);put(result[slot],fixed[slot],j);}
  put(joined,bridgeCuffs(body,mask,fixed.pants,fixed.boots),j);
 }
 return {layers:result,joined};
}
const api={bounds,repairSlot,bridgeCuffs,prepare};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaClothingSeams=api;
})(typeof window==='undefined'?globalThis:window);