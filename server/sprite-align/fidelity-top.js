'use strict';
const A=require('./core');
// Front idle only. Contour estimated from the supplied comparison, normalized
// to the visible female reference box. It includes straps, neck opening, dark
// outline and hem. No colour-keying, no synthetic fabric, no new body pixels.
const FRONT_OUTLINE=Object.freeze([[.275,.248],[.351,.248],[.351,.278],[.366,.297],[.391,.315],[.43,.328],[.477,.335],[.524,.335],[.571,.329],[.613,.315],[.64,.297],[.653,.278],[.653,.248],[.725,.248],[.73,.295],[.75,.326],[.763,.353],[.758,.383],[.743,.416],[.723,.444],[.291,.444],[.27,.416],[.253,.383],[.24,.354],[.251,.327],[.27,.299]].map(Object.freeze));
function front(matrix,donor,out,mask){
 const a=A.bounds(matrix),b=A.bounds(donor),w=matrix.width,h=matrix.height,s=(a.h-1)/(b.h-1),dx=a.cx-s*b.cx,dy=a.t-s*b.t;
 if(matrix.width!==donor.width||matrix.height!==donor.height||s<.90||s>1.10)throw Error('Top frontal: escala da referência fora do intervalo de teste.');
 const poly=FRONT_OUTLINE.map(([x,y])=>[b.l+x*(b.w-1),b.t+y*(b.h-1)]);
 let total=0,copied=0,blocked=0;
 // Apply the same uniform registration to every part of the garment. Never
 // stretch individual strips or remove the dark pixels that define the shape.
 const minX=Math.max(0,Math.floor(s*Math.min(...poly.map(p=>p[0]))+dx)),maxX=Math.min(w-1,Math.ceil(s*Math.max(...poly.map(p=>p[0]))+dx));
 const minY=Math.max(0,Math.floor(s*Math.min(...poly.map(p=>p[1]))+dy)),maxY=Math.min(h-1,Math.ceil(s*Math.max(...poly.map(p=>p[1]))+dy));
 for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
  const u=Math.round((x-dx)/s),v=Math.round((y-dy)/s);
  if(u<0||v<0||u>=w||v>=h||!A.polygonContains(u+.5,v+.5,poly))continue;
  const p=y*w+x,i=p*4,j=(v*w+u)*4;
  if(donor.data[j+3]<129)continue;
  total++;
  if(matrix.data[i+3]<129||mask[p]){blocked++;continue;}
  for(let k=0;k<3;k++)out.data[i+k]=donor.data[j+k];
  mask[p]=2;copied++;
 }
 const coverage=total?copied/total:0;
 return {mode:'front-contour-v1',copied,total,blocked,coverage,scale:s,dx,dy,sourcePolygon:poly,complete:copied>=Math.max(20,a.n*.015)&&coverage>=.97};
}
module.exports={front,FRONT_OUTLINE};
