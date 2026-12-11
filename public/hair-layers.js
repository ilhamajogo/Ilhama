/* Provisional frame-registered hair layers for the existing atlas.
   The approved new art must replace these layers together with matching body/equipment frames. */
(function(root){'use strict';
const W=96,H=128,styles=['bald','very_short','short','medium','spiky','long'],palette={black:[45,37,34],brown:[110,66,38],blond:[188,146,76]};
const idx=(x,y)=>(y*W+x)*4,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const isHair=(m,i)=>m[i+3]>0&&m[i+1]>128&&m[i]<128&&m[i+2]<128;
const isSkin=(m,i)=>m[i+3]>0&&m[i]>128&&m[i+1]<128&&m[i+2]<128;
function apply(p,m,look,dir){
 const style=look?.hairStyle;if(!styles.includes(style)||p.length!==W*H*4||m.length!==p.length)return p;
 let l=W,r=-1,t=H,b=-1;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=idx(x,y);if(p[i+3]&&isHair(m,i)){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}}
 if(r<l)return p;
 const mid=(l+r)/2,span=r-l+1,hh=b-t+1,side=dir==='left'||dir==='right',back=dir==='up',cx=mid+(side?(dir==='left'?-1:1)*span*.075:0),rx=Math.max(4,span*(look.body==='female'?.35:.41)),ry=Math.max(5,Math.min(hh*.49,rx*1.08)),cy=t+ry+Math.max(1,hh*.13);
 let sample=[174,112,74],best=Infinity;for(let y=t;y<=Math.min(H-1,b+8);y++)for(let x=l;x<=r;x++){const i=idx(x,y);if(!p[i+3]||!isSkin(m,i))continue;const score=(x-cx)**2+(y-(cy+ry*.55))**2;if(score<best&&p[i]>p[i+1]+8){best=score;sample=[p[i],p[i+1],p[i+2]];}}
 const original=new Uint8ClampedArray(p),color=palette[look.hairColor]||palette.brown;
 function paint(i,rgb,alpha=255){p[i]=clamp(Math.round(rgb[0]),0,255);p[i+1]=clamp(Math.round(rgb[1]),0,255);p[i+2]=clamp(Math.round(rgb[2]),0,255);p[i+3]=alpha;}
 // Only modify hair-mask pixels. Skin, eyes and garments remain untouched.
 for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){const i=idx(x,y);if(!original[i+3]||!isHair(m,i))continue;const ex=(x-cx)/rx,ey=(y-cy)/ry,e=ex*ex+ey*ey;
 if(style==='short'||style==='medium'||style==='long'||style==='spiky')continue;
 if(e>1.07){p.fill(0,i,i+4);continue;}
 const shade=clamp(1.12-.20*Math.abs(ex)-.17*(ey+1)/2,.68,1.16);
 const hairline=back?.92:side?.28:-.12,covered=style==='very_short'&&ey<hairline+(side?-.28*ex:-.14*Math.abs(ex));
 paint(i,(covered?color:sample).map(v=>v*shade),original[i+3]);}
 if(style==='bald'||style==='very_short')return p;
 // Existing hair pixels supply the original detail; new lengths are anchored to the same frame.
 for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){const i=idx(x,y);if(!original[i+3]||!isHair(m,i))continue;const lum=.2126*original[i]+.7152*original[i+1]+.0722*original[i+2],k=clamp(lum/85,.30,1.55);paint(i,color.map(v=>v*k),original[i+3]);}
 if(style==='short'&&look.body==='female'){for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){const i=idx(x,y);if(!isHair(m,i))continue;const e=((x-cx)/(rx*1.13))**2+((y-cy)/(ry*1.12))**2;if(e>1.22&&y>cy)p.fill(0,i,i+4);}}
 if(style==='spiky'){for(let x=l;x<=r;x++){let top=-1;for(let y=t;y<=b;y++)if(isHair(m,idx(x,y))&&p[idx(x,y)+3]){top=y;break;}if(top<0||Math.abs(x-mid)>span*.44)continue;const phase=(x-l)%6,raise=Math.max(0,4-Math.abs(phase-2)*2);for(let n=1;n<=raise&&top-n>=0;n++){const i=idx(x,top-n);if(!p[i+3])paint(i,color.map(v=>v*(n===raise?.62:1.03)));}}}
 if(style==='medium'||style==='long'){const extra=style==='long'?Math.round(hh*.75):Math.round(hh*.27);for(let y=cy|0;y<=Math.min(H-1,b+extra);y++){const f=(y-cy)/Math.max(1,b+extra-cy),radius=span*(.47-.18*f);for(let x=Math.max(0,Math.floor(mid-radius));x<=Math.min(W-1,Math.ceil(mid+radius));x++){const i=idx(x,y);if(p[i+3])continue;const edge=Math.abs(x-mid)/Math.max(1,radius);if(edge<.72&&!back)continue;paint(i,color.map(v=>v*(edge>.90?.57:.75+.21*Math.sin(x*1.8+y*.37)**2)));}}}
 return p;
}
const api={apply,styles,palette};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaHairLayers=api;
})(typeof window==='undefined'?globalThis:window);
