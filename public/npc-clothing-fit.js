/* NPC torso coverage on the official 96 x 128 body/mask, one frame at a time.
 * Only missing garment pixels are repaired. The original sprites remain unchanged.
 */
(function(root){'use strict';
const W=96,H=128,idx=(x,y)=>(y*W+x)*4;
const skin=(m,i)=>m[i]>128&&m[i+1]<128&&m[i+2]<128;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function repair(body,mask,shirt,dir){
 const out=new Uint8ClampedArray(shirt),rows=[];let top=H,bottom=0;
 for(let y=0;y<H;y++){let l=W,r=-1;for(let x=0;x<W;x++)if(shirt[idx(x,y)+3]>160){l=Math.min(l,x);r=Math.max(r,x);}rows[y]=r>=l?[l,r]:null;if(r>=l){top=Math.min(top,y);bottom=Math.max(bottom,y);}}
 if(bottom<=top+8)return out;
 const span=bottom-top+1,side=dir==='left'||dir==='right';
 // Keep collar/neck and lower exposed hands. Shirt extends from shoulder to hem.
 const start=top+Math.max(2,Math.round(span*.07)),end=bottom-2;
 for(let y=start;y<=end;y++){
  let row=rows[y];if(!row)continue;
  const f=(y-top)/span,[l,r]=row,mid=(l+r)/2;
  for(let x=0;x<W;x++){
   const k=idx(x,y);if(body[k+3]<110||!skin(mask,k)||shirt[k+3]>=230)continue;
   // Upper shoulder and torso may extend past the art; below the elbow,
   // protect hands on the face-facing side and both outer edges in front/back views.
   const outside=x<l?l-x:x>r?x-r:0;
   if(f>.60){
    if(side){const front=dir==='right'?x>mid:x<mid;if(front&&outside>1)continue;if(!front&&outside>8)continue;}
    else if(outside>2)continue;
   }else if(outside>(side?13:10))continue;
   if(f>.80&&side&&(dir==='right'?x>mid+2:x<mid-2)&&shirt[k+3]<100)continue;
   if(f>.80&&!side&&(x<l+2||x>r-2)&&shirt[k+3]<100)continue;
   // Sample genuine textile, preferably from this row, and preserve local
   // shading from the original body. Avoid pulling dark outline pixels inward.
   let best=-1,score=Infinity;
   for(let dy=-3;dy<=3;dy++)for(let dx=-14;dx<=14;dx++){
    const xx=x+dx,yy=y+dy;if(xx<0||xx>=W||yy<start||yy>end)continue;const j=idx(xx,yy);
    if(shirt[j+3]<235)continue;
    const light=.2126*shirt[j]+.7152*shirt[j+1]+.0722*shirt[j+2];
    const d=dx*dx+dy*dy*4+(light<42?20:0);
    if(d<score){score=d;best=j;}
   }
   if(best<0)continue;
   const bodyLight=.2126*body[k]+.7152*body[k+1]+.0722*body[k+2],ref=.2126*body[best]+.7152*body[best+1]+.0722*body[best+2];
   const shade=body[best+3]>100?clamp(bodyLight/Math.max(45,ref),.72,1.18):.92;
   for(let q=0;q<3;q++)out[k+q]=Math.round(clamp(shirt[best+q]*shade,0,255));out[k+3]=body[k+3];
  }
 }
 return out;
}
const api={repair};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaNPCClothingFit=api;
})(typeof window==='undefined'?globalThis:window);
