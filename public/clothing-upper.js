/* Local repairs using existing textile pixels and original character masks. */
(function(root){'use strict';
const at=(im,j,x,y)=>(y*im.w+j*96+x)*4,valid=(x,y)=>x>=0&&x<96&&y>=0&&y<128;
const skin=(m,k)=>m[k]>128&&m[k+1]<128&&m[k+2]<128,hair=(m,k)=>m[k+1]>128&&m[k]<128&&m[k+2]<128;
const copy=im=>({w:im.w,h:im.h,p:new Uint8ClampedArray(im.p)});
function alignGloves(original,base,mask,j,anchors){
 const dst=copy(original),src=original.p,seen=new Uint8Array(96*128),parts=[];
 for(let y=0;y<128;y++)for(let x=0;x<96;x++){const index=y*96+x;if(seen[index]||src[at(original,j,x,y)+3]<=80)continue;
 const todo=[index],ps=[];seen[index]=1;
 while(todo.length){const v=todo.pop(),px=v%96,py=v/96|0;ps.push([px,py]);for(const [nx,ny] of [[px-1,py],[px+1,py],[px,py-1],[px,py+1]]){if(!valid(nx,ny))continue;const k=ny*96+nx;if(!seen[k]&&src[at(original,j,nx,ny)+3]>80){seen[k]=1;todo.push(k);}}}if(ps.length>=8)parts.push(ps);}
 if(parts.length!==anchors.length||!anchors.length||parts.length>2)return dst;
 const centers=parts.map(ps=>[ps.reduce((s,v)=>s+v[0],0)/ps.length,ps.reduce((s,v)=>s+v[1],0)/ps.length]);
 const dist=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2,ordered=anchors.slice();
 if(parts.length===2&&dist(centers[0],ordered[0])+dist(centers[1],ordered[1])>dist(centers[0],ordered[1])+dist(centers[1],ordered[0]))ordered.reverse();
 const shifts=parts.map((ps,n)=>{const center=centers[n],anchor=ordered[n];if(dist(center,anchor)>36)return [0,0];const bound=v=>Math.max(-2,Math.min(2,Math.round(v))),dx=bound(anchor[0]-center[0]),dy=bound(anchor[1]-center[1]);
 if(!ps.every(([x,y])=>valid(x+dx,y+dy)))return [0,0];
 const overlap=(dx,dy)=>ps.reduce((sum,[x,y])=>{const k=at(base,j,x+dx,y+dy);return sum+(base.p[k+3]>100&&skin(mask.p,k)?1:0);},0);
 return overlap(dx,dy)>overlap(0,0)?[dx,dy]:[0,0];});
 const target=new Set();for(let n=0;n<parts.length;n++)for(const [x,y] of parts[n]){const k=(y+shifts[n][1])*96+x+shifts[n][0];if(target.has(k))return dst;target.add(k);}
 for(let n=0;n<parts.length;n++){const [dx,dy]=shifts[n];if(dx||dy)for(const [x,y] of parts[n]){const k=at(dst,j,x,y);dst.p.fill(0,k,k+4);}}
 for(let n=0;n<parts.length;n++){const [dx,dy]=shifts[n];if(dx||dy)for(const [x,y] of parts[n]){const k=at(original,j,x,y);dst.p.set(src.subarray(k,k+4),at(dst,j,x+dx,y+dy));}}
 return dst;
}
// Only extend the outer rim. Never fill the frontal aperture or the face-facing profile.
function rimHood(original,base,mask,j,dir,box){
 const dst=copy(original);if(!box)return dst;const [l,t,r,b]=box,W=r-l,H=b-t;if(W<8||H<8)return dst;
 for(let y=Math.max(0,t-2);y<Math.min(128,b+2);y++)for(let x=Math.max(0,l-2);x<Math.min(96,r+2);x++){
 const k=at(original,j,x,y);if(original.p[k+3]>0||base.p[k+3]<180||!hair(mask.p,k))continue;
 if(dir==='down'&&x>=l&&x<r&&y>=t)continue;
 if(dir==='down'&&y>=b&&x>=l&&x<r)continue;
 if(dir==='left'&&x<l+W*.65&&y>=t)continue;
 if(dir==='right'&&x>l+W*.35&&y>=t)continue;
 let best=null,bd=5;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const d=dx*dx+dy*dy;if(!d||d>=bd||!valid(x+dx,y+dy))continue;const q=at(original,j,x+dx,y+dy);if(original.p[q+3]>=230){best=q;bd=d;}}
 if(best!==null)dst.p.set(original.p.subarray(best,best+4),k);
 }return dst;
}
function prepare(body,action,dir,count,base,mask,layers,fit,anchor,createCanvas){
 try{const w=96*count,canvas=createCanvas();canvas.width=w;canvas.height=128;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return null;
 function read(im){ctx.clearRect(0,0,w,128);ctx.drawImage(im,0,0);return {w,h:128,p:ctx.getImageData(0,0,w,128).data};}
 function render(im){const c=createCanvas();c.width=w;c.height=128;const g=c.getContext('2d'),data=g.createImageData(w,128);data.data.set(im.p);g.putImageData(data,0,0);return c;}
 const original=read(base),m=read(mask);let gloves=read(layers.gloves);
 ctx.clearRect(0,0,w,128);ctx.imageSmoothingEnabled=false;
 for(let j=0;j<count;j++){const [sx,sy,dx,dy]=fit[j].head;ctx.save();ctx.beginPath();ctx.rect(j*96,0,96,128);ctx.clip();ctx.drawImage(layers.head,j*96,0,96,128,j*96+dx,dy,96*sx,128*sy);ctx.restore();}
 let head={w,h:128,p:ctx.getImageData(0,0,w,128).data};
 for(let j=0;j<count;j++){const sockets=['main','off'].map(slot=>anchor(body,dir,action,j,slot)).filter(Boolean);gloves=alignGloves(gloves,original,m,j,sockets);let l=96,t=128,r=0,b=0;
 for(let y=0;y<128;y++)for(let x=0;x<96;x++)if(head.p[at(head,j,x,y)+3]>100){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);b=Math.max(b,y+1);}
 head=rimHood(head,original,m,j,dir,r?[l,t,r,b]:null);}
 return {gloves:render(gloves),head:render(head)};
 }catch{return null;}
}
const api={alignGloves,rimHood,prepare};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaClothingUpper=api;
})(typeof window==='undefined'?globalThis:window);
