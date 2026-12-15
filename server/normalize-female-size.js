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
  try{
   const m=await load(male),f=await load(female),q=fit(m,f);
   if(q.out!==f){let pipe=sharp(Buffer.from(q.out.data),{raw:{width:f.width,height:f.height,channels:4}});pipe=s==='mount'?pipe.png():pipe.webp({lossless:true});const bytes=await pipe.toBuffer();fs.writeFileSync(female,bytes);}
   const check=A.bounds(await load(female));if(Math.abs(check.h-q.reference.h)>2||Math.abs(check.b-q.reference.b)>1)throw Error('Verificação do arquivo final falhou');
   records.push({session:s,direction:d,index:i,maleHeight:q.reference.h,femaleBefore:q.before.h,femaleAfter:check.h,maleWidth:q.reference.w,femaleWidth:check.w,scale:q.plan.s,dx:q.plan.dx,dy:q.plan.dy});
  }catch(e){throw Error('Falha ao alinhar '+s+'/'+d+'/'+i+': '+e.message);}
 }
 if(records.length!==176)throw Error('Esperados 176 pares');
 const file=path.join(pub,'assets/humanos-corrigidos/humanoF/manifest.json'),m=JSON.parse(fs.readFileSync(file));m.sizeNormalization={revision:'size1',count:records.length,maxHeightDelta:Math.max(...records.map(r=>Math.abs(r.maleHeight-r.femaleAfter))),records};fs.writeFileSync(file,JSON.stringify(m,null,2)+'\n');console.info('HumanoF: '+records.length+' pares normalizados; diferença máxima de altura '+m.sizeNormalization.maxHeightDelta+' px; masculino intacto.');
}
module.exports={fit,normalize};
