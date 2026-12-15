'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),sharp=require('sharp'),A=require('./sprite-align/core'),R=require('./sprite-align/rig-core');
const root=path.resolve(__dirname,'..'),out=path.join(__dirname,'sprite-align/generated');
async function build(){
 fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});const frames=[];
 for(const p of A.sequence())for(const body of ['male','female']){
  const key=[body,p.s,p.d,p.i].join('/'),file=path.join(root,'public',A.url(body,p.s,p.d,p.i).split('?')[0].slice(1)),bytes=fs.readFileSync(file),{data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true}),im={data,width:info.width,height:info.height},m=R.inspect(im);
  const raw=Buffer.alloc(info.width*info.height*4);for(let i=0;i<m.alpha.length;i++){raw[i*4]=raw[i*4+1]=raw[i*4+2]=255;raw[i*4+3]=m.alpha[i];}
  const mask=await sharp(raw,{raw:{width:info.width,height:info.height,channels:4}}).png().toBuffer(),read=await sharp(mask).ensureAlpha().raw().toBuffer({resolveWithObject:true}),check=R.compare(m.alpha,R.inspect({data:read.data,width:info.width,height:info.height}).alpha);
  if(check.changed)throw Error('Máscara alterou pixels: '+key);
  const id=key.replaceAll('/','_');fs.writeFileSync(path.join(out,id+'.png'),mask);
  frames.push({key,id,body,session:p.s,dir:p.d,index:p.i,width:info.width,height:info.height,sourceSha:crypto.createHash('sha256').update(bytes).digest('hex'),alphaSha:crypto.createHash('sha256').update(m.alpha).digest('hex'),visible:m.visible,partial:m.partial,opaque:m.opaque,bounds:m.bounds,touchesEdge:m.edge,points:R.seed(im,p.s,p.d,m),reviewed:false,coverage:check});
 }
 if(frames.length!==352||new Set(frames.map(f=>f.key)).size!==352)throw Error('Atlas incompleto');
 fs.writeFileSync(path.join(out,'rig-atlas.json'),JSON.stringify({version:1,pairs:176,frames},null,0));console.info('Moldes corporais: 352 máscaras integrais verificadas, nenhuma diferença de alpha; articulações iniciais aguardam revisão.');
}
if(require.main===module)build().catch(e=>{console.error(e);process.exitCode=1;});module.exports={build};