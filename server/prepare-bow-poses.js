'use strict';
const crypto=require('node:crypto');
const source="sprites/itens/Ilhama_Ataque_Arco_Aprovado.zip",gitBlob="7d3ceae5fe5aa6bc7d530d9bba7ca7059802137f",dirs=['S','SE','L','NE','N','NO','O','SO'];
const femaleSource='sprites/itens/file_00000000a4b8820ea55c13deae6327a5.png',femaleGitBlob='5633a590dab704ace29439aa16eabae0e02e0bc3';
// Individually measured alpha bounds, in the original 8-direction, 4-frame order.
const femaleBounds=[[150,19,101,170],[364,19,107,170],[572,19,109,170],[779,19,141,170],[155,203,89,166],[364,203,107,166],[577,203,111,166],[790,203,130,166],[166,381,67,168],[381,381,64,167],[592,381,75,167],[808,381,104,167],[161,560,82,157],[375,560,86,157],[576,559,108,158],[787,559,122,158],[147,731,103,163],[353,731,109,163],[559,731,123,163],[776,731,130,164],[151,909,83,163],[353,909,98,163],[565,909,98,163],[779,909,107,163],[167,1085,58,167],[370,1085,73,166],[580,1085,78,167],[783,1085,91,167],[151,1268,92,179],[364,1267,99,180],[575,1267,96,180],[778,1268,118,179]];
async function prepare({root,zipEntries,sharp,fs,path,place}){
 const entries=zipEntries(path.join(root,source),gitBlob,3),cal=JSON.parse(entries.get('Calibracao_Ataque_Arco.json'));
 if(cal.session!=='ataque_arco'||cal.framesPerDirection!==4||cal.targetMedianHeight!==360||cal.footY!==561||cal.centerX!==256||JSON.stringify(cal.directions)!==JSON.stringify(dirs))throw Error('Calibracao do arco invalida');
 for(const body of ['humanoM','humanoF']){
  const name=body==='humanoM'?'HumanoM_Ataque_Arco.png':'HumanoF_Ataque_Arco.png',raw=body==='humanoF'?fs.readFileSync(path.join(root,femaleSource)):entries.get(name),spec=body==='humanoF'?{gitBlob:femaleGitBlob,sourceDimensions:[1037,1517],scale:360/167,frames:femaleBounds.map((bodyBounds,i)=>({bodyBounds,direction:dirs[Math.floor(i/4)],index:i%4}))}:cal.bodies[name],meta=await sharp(raw).metadata(),sha=crypto.createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex');
  if(sha!==spec.gitBlob||!meta.hasAlpha||meta.width!==spec.sourceDimensions[0]||meta.height!==spec.sourceDimensions[1]||spec.frames.length!==32)throw Error('Matriz de arco invalida '+body);
  const dest=path.join(root,'public/assets/humanos-corrigidos',body);
  for(const [i,f] of spec.frames.entries()){
   if(f.direction!==dirs[Math.floor(i/4)]||f.index!==i%4)throw Error('Ordem dos quadros de arco invalida');
   const [left,top,width,height]=f.bodyBounds;
   const png=await sharp(raw).extract({left,top,width,height}).png().toBuffer();
   const scale=Math.min(spec.scale,500/width,530/height);
   await place({png,w:width,h:height,flip:false},scale,512,640,256,561,path.join(dest,'ataque_arco',f.direction,String(f.index).padStart(2,'0')+'.webp'),true);
  }
  const p=path.join(dest,'manifest.json'),m=JSON.parse(fs.readFileSync(p));m.frames+=32;m.sessions.ataque_arco=4;m.bowSource=body==='humanoF'?femaleSource:source;m.bowGitBlob=body==='humanoF'?femaleGitBlob:gitBlob;m.bowSheetGitBlob=sha;fs.writeFileSync(p,JSON.stringify(m,null,2)+'\n');
  console.info(body+' ataque_arco: 32 quadros aprovados; 168 quadros no total.');
 }
}
module.exports={prepare};
