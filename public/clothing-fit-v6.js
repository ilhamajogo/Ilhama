/* Per-frame clothing registration. Original art and color masks are never changed. */
(function(root){
'use strict';
const slots=['pants','boots','shirt','gloves','head'];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
function box(im,j,y0=0,y1=128,x0=0,x1=96){let l=96,t=128,r=0,b=0;for(let y=Math.max(0,y0);y<Math.min(128,y1);y++)for(let x=Math.max(0,x0);x<Math.min(96,x1);x++){const i=(y*im.w+j*96+x)*4;if(im.p[i+3]>100){l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1);}}return r?[l,t,r,b]:null;}
function fitFrame(b,a,d,j,base,images){
 const boxes=Object.fromEntries(slots.map(s=>[s,box(images[s],j)])),out={},whole=box(base,j);
 if(!whole||slots.some(s=>!boxes[s]))return null;
 for(const s of slots){const [l,t,r,bot]=boxes[s],W=r-l,H=bot-t,cx=(l+r)/2;let nw=W,nh=H,nx=l,ny=t;const stable=a==='idle'||(a==='collect'&&j===0),walk=a==='walk',front=d==='down'||d==='up';
 if(s==='shirt'){
  const topDelta=b==='female'?(stable?-3:walk?-2:-1):stable?1:0;ny=t+topDelta;nh=H-topDelta-1;
  const band=[];for(let y=t+5;y<Math.min(bot-9,t+18);y++){const z=box(base,j,y,y+1);if(z)band.push(z);}
  if(band.length){const ll=median(band.map(z=>z[0])),rr=median(band.map(z=>z[2]));nw=clamp(rr-ll+(front?3:2),W-(stable?1:0),W+(stable?4:2));nx=clamp((ll+rr)/2,cx-2,cx+2)-nw/2;}
 }
 if(s==='pants'){
  const band=[];for(let y=Math.max(t+3,bot-15);y<bot-5;y++){const z=box(base,j,y,y+1,l-4,r+4);if(z)band.push(z);}
  if(band.length){const ll=median(band.map(z=>z[0])),rr=median(band.map(z=>z[2]));nw=clamp(rr-ll+(front?6:4),W*(stable?.76:walk?.88:.93),W*1.05);nx=clamp((ll+rr)/2,cx-3,cx+3)-nw/2;}
  if(stable||walk)nh=H+clamp(boxes.boots[1]+5-bot,-4,2);
 }
 if(s==='boots'&&(stable||walk)){const foot=box(base,j,Math.max(t+3,whole[3]-10),whole[3],l-5,r+5);if(foot){nw=clamp(foot[2]-foot[0]+2,W*.85,W*1.15);nx=clamp((foot[0]+foot[2])/2,cx-3,cx+3)-nw/2;nh=clamp(whole[3],bot-2,bot+2)-t;}}
 if(s==='gloves'){ny=t-1;nh=H+2;}
 if(s==='head'){const head=box(base,j,whole[1],Math.min(whole[1]+(b==='female'?23:18),128));if(head){nw=clamp(head[2]-head[0]+3,W*.95,W+4);nx=clamp((head[0]+head[2])/2,cx-2,cx+2)-nw/2;}nh=H+(stable||walk?(b==='female'?(d==='up'?4:3):3):2);}
 nw=Math.max(1,Math.round(nw));nh=Math.max(1,Math.round(nh));nx=Math.round(nx);ny=Math.round(ny);
 if(nx<0||ny<0||nx+nw>96||ny+nh>128){nx=l;ny=t;nw=W;nh=H;}
 const sx=nw/W,sy=nh/H;out[s]=[sx,sy,nx-l*sx,ny-t*sy];
 }return out;
}
function destination(rule,x,y,w,h){if(!rule)return [x,y,w,h];const [sx,sy,dx,dy]=rule;return [Math.round(x+dx*w/96),Math.round(y+dy*h/128),Math.round(w*sx),Math.round(h*sy)];}
// Read pixels only once per loaded atlas, not during animation. Return null on unavailable Canvas.
function prepare(body,action,dir,count,base,layers,createCanvas){
 try{const canvas=createCanvas();canvas.width=96*count;canvas.height=128;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return null;
 function pixels(im){ctx.clearRect(0,0,canvas.width,128);ctx.drawImage(im,0,0);return {w:canvas.width,h:128,p:ctx.getImageData(0,0,canvas.width,128).data};}
 const original=pixels(base),images=Object.fromEntries(slots.map(slot=>[slot,pixels(layers[slot])]));
 const frames=Array.from({length:count},(_,j)=>fitFrame(body,action,dir,j,original,images));return frames.every(Boolean)?frames:null;
 }catch{return null;}
}
const api={slots,box,fitFrame,destination,prepare};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaClothingFit=api;
})(typeof window==='undefined'?globalThis:window);
