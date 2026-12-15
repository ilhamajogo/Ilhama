'use strict';
// Executar após obter a branch molde-helmet: node server/export-helmet-matrix.js [diretorio-molde]
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp'),A=require('./sprite-align/core');
async function main(){
 const folder=path.resolve(process.argv[2]||'molde-helmet'),idx=JSON.parse(fs.readFileSync(path.join(folder,'index.json'),'utf8')),seq=A.sequence(),dirs=Object.keys(A.directions),keys=seq.map(p=>['male',p.s,p.d,p.i].join('/'));
 if(keys.length!==176||keys.some(k=>!idx.records[k]))throw Error('A matriz deve ter todas as 176 aprovações oficiais.');
 const cellW=512,cellH=640,rows=Object.values(A.sessions).reduce((a,b)=>a+b,0),composite=[],frames=[];let row=0;
 for(const [session,n] of Object.entries(A.sessions))for(let i=0;i<n;i++,row++)for(let col=0;col<dirs.length;col++){
  const k=['male',session,dirs[col],i].join('/'),r=idx.records[k],file=path.join(folder,k+'.png'),buf=fs.readFileSync(file),m=await sharp(buf).metadata();
  if(m.format!=='png'||!m.hasAlpha||m.width!==r.width||m.height!==r.height||m.width>cellW||m.height>cellH)throw Error('PNG incompatível: '+k);
  const x=col*cellW,y=row*cellH;composite.push({input:buf,left:x,top:y});frames.push({key:k,x,y,width:m.width,height:m.height,cellWidth:cellW,cellHeight:cellH,sourceSha:r.sourceSha});
 }
 await sharp({create:{width:dirs.length*cellW,height:rows*cellH,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite(composite).png().toFile(path.join(folder,'helmet-matriz.png'));
 fs.writeFileSync(path.join(folder,'helmet-matriz.json'),JSON.stringify({version:1,projectHash:idx.projectHash,columns:8,rows,frames},null,2));
 console.log('Matriz gerada: '+frames.length+' quadros em '+dirs.length+' x '+rows+' células, sem redimensionar as camadas originais.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
