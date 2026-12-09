/* Local repairs using existing textile pixels and original character masks. */
(function(root){'use strict';
const at=(im,j,x,y)=>(y*im.w+j*96+x)*4,valid=(x,y)=>x>=0&&x<96&&y>=0&&y<128;
const hair=(m,k)=>m[k+1]>128&&m[k]<128&&m[k+2]<128;
const copy=im=>({w:im.w,h:im.h,p:new Uint8ClampedArray(im.p)});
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
function prepare(body,action,dir,count,base,mask,layers,fit,createCanvas){
 try{const w=96*count,canvas=createCanvas();canvas.width=w;canvas.height=128;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return null;
 function read(im){ctx.clearRect(0,0,w,128);ctx.drawImage(im,0,0);return {w,h:128,p:ctx.getImageData(0,0,w,128).data};}
 function render(im){const c=createCanvas();c.width=w;c.height=128;const g=c.getContext('2d'),data=g.createImageData(w,128);data.data.set(im.p);g.putImageData(data,0,0);return c;}
 const original=read(base),m=read(mask);
 ctx.clearRect(0,0,w,128);ctx.imageSmoothingEnabled=false;
 for(let j=0;j<count;j++){const [sx,sy,dx,dy]=fit[j].head;ctx.save();ctx.beginPath();ctx.rect(j*96,0,96,128);ctx.clip();ctx.drawImage(layers.head,j*96,0,96,128,j*96+dx,dy,96*sx,128*sy);ctx.restore();}
 let head={w,h:128,p:ctx.getImageData(0,0,w,128).data};
 for(let j=0;j<count;j++){let l=96,t=128,r=0,b=0;
 for(let y=0;y<128;y++)for(let x=0;x<96;x++)if(head.p[at(head,j,x,y)+3]>100){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);b=Math.max(b,y+1);}
 head=rimHood(head,original,m,j,dir,r?[l,t,r,b]:null);}
 return {head:render(head)};
 }catch{return null;}
}
const api={rimHood,prepare};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaClothingUpper=api;
})(typeof window==='undefined'?globalThis:window);
