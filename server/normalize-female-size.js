'use strict';
// Regenerate all female game frames from the approved sources, then register
// each against its corresponding untouched male frame. No local deformation.
const A=require('./sprite-align/core');
function fit(m,f){
 const a=A.bounds(m),b=A.bounds(f),s=(a.h-1)/(b.h-1),w=m.width,h=m.height;
 if(w!==f.width||h!==f.height||!Number.isFinite(s)||s<=0)throw Error('Quadros incompatíveis');
 const lo=2-s*b.l,hi=w-3-s*b.r;
 if(lo>hi)throw Error('Largura não cabe sem deformação');
 // Keep the center of the rider on the original male saddle and feet on the same baseline.
 const dx=Math.max(lo,Math.min(hi,a.cx-s*b.cx)),dy=a.b-s*b.b;
 const plan={s,dx,dy};
 if(b.t*s+dy<2||b.b*s+dy>h-3)throw Error('Altura não cabe sem corte');
 if(s===1&&dx===0&&dy===0)return {out:f,plan,before:b,reference:a,after:b};
 let out=A.render(f,w,h,plan,[],false),after=A.bounds(out);
 if(Math.abs(after.h-a.h)>2||Math.abs(after.b-a.b)>1){out=A.render(f,w,h,plan,[],true);after=A.bounds(out);}
 if(Math.abs(after.h-a.h)>2||Math.abs(after.b-a.b)>1||after.l<=0||after.r>=w-1||after.t<=0||after.b>=h-1)throw Error('Resultado não corresponde à altura e base da matriz');
 return {out,plan,before:b,reference:a,after};
}
async function normalize({root,sharp,fs,path}){
 const pub=path.join(root,'public'),records=[];
 const load=async p=>{const {data,info}=await sharp(p).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {data:new Uint8ClampedArray(data),width:info.width,height:info.height};};
 for(const p of A.sequence()){
  const {s,d,i}=p,loc=body=>path.join(pub,A.url(body,s,d,i).split('?')[0].slice(1));
  const male=loc('male'),female=loc('female');
  const m=await load(male),f=await load(female),a=A.bounds(m),b=A.bounds(f);
  let check=b,plan={s:1,dx:0,dy:0},issue=null;
  try{
   const q=fit(m,f);plan=q.plan;
   if(q.out!==f){
    let verified=null;
    for(const candidate of [q.out,A.render(f,m.width,m.height,plan,[],true)]){
     let pipe=sharp(Buffer.from(candidate.data),{raw:{width:f.width,height:f.height,channels:4}});
     pipe=s==='mount'?pipe.png():pipe.webp({lossless:true,alphaQuality:100,effort:4});
     const bytes=await pipe.toBuffer(),{data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true}),box=A.bounds({data,width:info.width,height:info.height});
     if(Math.abs(box.h-a.h)<=2&&Math.abs(box.b-a.b)<=1&&box.l>0&&box.t>0&&box.r<m.width-1&&box.b<m.height-1){verified={bytes,box};break;}
    }
    if(!verified)throw Error('Codificação não preservou as medidas; original mantido');
    fs.writeFileSync(female,verified.bytes);check=verified.box;
   }
   if(Math.abs(check.h-a.h)>2||Math.abs(check.b-a.b)>1)throw Error('Medidas fora da tolerância');
  }catch(e){issue=e.message;console.warn('Revisão necessária '+s+'/'+d+'/'+i+': '+issue);}
  records.push({session:s,direction:d,index:i,maleHeight:a.h,femaleBefore:b.h,femaleAfter:check.h,maleWidth:a.w,femaleWidth:check.w,maleBase:a.b,femaleBase:check.b,scale:plan.s,dx:plan.dx,dy:plan.dy,status:issue?'review':'matched',issue});
 }
 if(records.length!==176)throw Error('Esperados 176 pares');
 const file=path.join(pub,'assets/humanos-corrigidos/humanoF/manifest.json'),m=JSON.parse(fs.readFileSync(file));m.sizeNormalization={revision:'size1',count:records.length,matched:records.filter(r=>r.status==='matched').length,review:records.filter(r=>r.status==='review').length,maxHeightDelta:Math.max(...records.map(r=>Math.abs(r.maleHeight-r.femaleAfter))),records};fs.writeFileSync(file,JSON.stringify(m,null,2)+'\n');console.info('HumanoF: '+records.length+' pares processados; diferença máxima de altura '+m.sizeNormalization.maxHeightDelta+' px; masculino intacto.');
}
module.exports={fit,normalize};
