'use strict';
const A=require('./core'),H=require('./head-map'),Fidelity=require('./fidelity-top');
function validate(matrix,out,mask){
 if(matrix.width!==out.width||matrix.height!==out.height||matrix.data.length!==out.data.length||mask.length!==matrix.width*matrix.height)throw Error('Dimensões divergentes');
 let alpha=0,protectedPixels=0,face=0,top=0,changedFace=0,changedTop=0;
 for(let p=0;p<mask.length;p++){const i=p*4,k=mask[p],diff=matrix.data[i]!==out.data[i]||matrix.data[i+1]!==out.data[i+1]||matrix.data[i+2]!==out.data[i+2];if(matrix.data[i+3]!==out.data[i+3])alpha++;if(k===1){face++;if(diff)changedFace++;}else if(k===2){top++;if(diff)changedTop++;}else if(diff)protectedPixels++;}
 return {alpha,protectedPixels,face,top,changedFace,changedTop,exact:alpha===0&&protectedPixels===0};
}
const valid=a=>a&&[a.cx,a.top,a.span,a.angle].every(Number.isFinite)&&a.span>=6;
const inside=(im,x,y)=>x>=0&&y>=0&&x<im.width&&y<im.height;
function local(a,x,y){const c=Math.cos(a.angle),s=Math.sin(a.angle),u=x-a.cx,v=y-a.top;return [(c*u+s*v)/a.span,(-s*u+c*v)/a.span];}
function world(a,x,y){const c=Math.cos(a.angle),s=Math.sin(a.angle);return [Math.round(a.cx+a.span*(c*x-s*y)),Math.round(a.top+a.span*(s*x+c*y))];}
function compose(matrix,donor,me,fe,pose){
 const w=matrix.width,h=matrix.height;if(donor.width!==w||donor.height!==h)throw Error('Canvas incompatível');
 const out={width:w,height:h,data:new Uint8ClampedArray(matrix.data)},mask=new Uint8Array(w*h),issues=['Conferir visualmente rosto, tecido e braços antes de aprovar.'];
 const ma=H.anchor(me?.headMap,w,h),fa=H.anchor(fe?.headMap,w,h);
 function copy(x,y,u,v,kind){if(!inside(donor,u,v))return false;const p=y*w+x,i=p*4,j=(v*w+u)*4;if(matrix.data[i+3]<129||donor.data[j+3]<129||mask[p])return false;for(let c=0;c<3;c++)out.data[i+c]=donor.data[j+c];mask[p]=kind;return true;}
 let faceMiss=0,faceTotal=0;
 if(valid(ma)&&valid(fa)&&fa.span/ma.span>=.65&&fa.span/ma.span<=1.55&&Math.abs(ma.angle-fa.angle)<.6){
  if((me.headMap.score??0)<.78||(fe.headMap.score??0)<.78)issues.push('Reconhecimento da cabeça com baixa confiança');
  // Conservative interior head region; keep alpha, edge and neck of the reference.
  for(let y=Math.max(0,Math.floor(ma.top-ma.span*.4));y<Math.min(h,Math.ceil(ma.top+ma.span*1.25));y++)for(let x=Math.max(0,Math.floor(ma.cx-ma.span));x<Math.min(w,Math.ceil(ma.cx+ma.span));x++){
   const [u,v]=local(ma,x,y);if((u/.44)**2+((v-.47)/.46)**2>1||matrix.data[(y*w+x)*4+3]<129)continue;
   faceTotal++;const [sx,sy]=world(fa,u,v);if(!copy(x,y,sx,sy,1))faceMiss++;
  }
  if(faceMiss>faceTotal*.12)issues.push('Cobertura parcial da cabeça');
 }else issues.push('Cabeça não localizada ou geometria divergente');
 let topFidelity=null;
 if(pose.s==='parado'&&pose.d==='down'&&pose.i===0){
  topFidelity=Fidelity.front(matrix,donor,out,mask);
  if(!topFidelity.complete)issues.push('Contorno frontal incompleto: revisar antes de publicar.');
  issues.push('Top fiel: contorno frontal experimental; conferir alças, decote e bainha.');
 }else{
 const g=A.garmentMask(donor);
 if(g&&valid(ma)&&valid(fa)){
  const m=A.torsoGeometry(matrix,pose.s,pose.d),f=A.torsoGeometry(donor,pose.s,pose.d),mh=m.waist-m.neck,fh=f.waist-f.neck;
  if(mh>0&&fh>0&&m.headW>0&&f.headW>0){
   const sx=m.headW/f.headW,sy=mh/fh;let topMiss=0,topTotal=0;
   if(sx<.65||sx>1.55||sy<.65||sy>1.55)issues.push('Top com escala divergente');
   else{
    // Transfer only the detected fabric component, restricted to the torso;
    // existing visible skin pixels outside it (including arms) remain unchanged.
    for(let y=Math.max(0,Math.floor(m.neck-m.headW*.12));y<=Math.min(h-1,Math.ceil(m.waist));y++)for(let x=Math.max(0,Math.floor(m.x-m.headW*.53));x<=Math.min(w-1,Math.ceil(m.x+m.headW*.53));x++){
     const u=Math.round(f.x+(x-m.x)/sx),v=Math.round(f.neck+(y-m.neck)/sy);
     if(!inside(donor,u,v)||!g.data[v*w+u])continue;
     const j=(v*w+u)*4,r=donor.data[j],gg=donor.data[j+1],b=donor.data[j+2];
     // Exclude the dilated skin margin of the garment detector.
     if(!(r>=70&&gg>=r*.74&&b>=r*.53&&r-gg<=Math.max(16,r*.20)&&gg-b<=r*.22&&r>=b))continue;
     topTotal++;if(!copy(x,y,u,v,2))topMiss++;
    }
    if(!m.confidence||!f.confidence||topMiss>topTotal*.12)issues.push('Contorno do top exige ajuste');
   }
  }else issues.push('Tronco não localizado');
 }else issues.push('Tecido não identificado com segurança');
 }
 if(pose.s!=='parado'&&pose.s!=='caminhada')issues.push('Pose complexa: conferir oclusão das mãos e braços');
 const check=validate(matrix,out,mask);if(!check.exact)throw Error('Matriz protegida alterada');
 if(!check.changedFace)issues.push('Rosto não transferido');
 if(!check.changedTop)issues.push('Top não transferido');
 return {out,mask,check,issues,topFidelity};
}
module.exports={compose,validate};
