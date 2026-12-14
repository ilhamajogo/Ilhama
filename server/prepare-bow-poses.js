'use strict';
const crypto=require('node:crypto');
const source="sprites/itens/Ilhama_Ataque_Arco_Aprovado.zip",gitBlob="7d3ceae5fe5aa6bc7d530d9bba7ca7059802137f",dirs=['S','SE','L','NE','N','NO','O','SO'];
async function prepare({root,zipEntries,sharp,fs,path,place}){
 const entries=zipEntries(path.join(root,source),gitBlob,3),cal=JSON.parse(entries.get('Calibracao_Ataque_Arco.json'));
 if(cal.session!=='ataque_arco'||cal.framesPerDirection!==4||cal.targetMedianHeight!==360||cal.footY!==561||cal.centerX!==256||JSON.stringify(cal.directions)!==JSON.stringify(dirs))throw Error('Calibracao do arco invalida');
 for(const body of ['humanoM','humanoF']){
  const name=body==='humanoM'?'HumanoM_Ataque_Arco.png':'HumanoF_Ataque_Arco.png',raw=entries.get(name),spec=cal.bodies[name],meta=await sharp(raw).metadata(),sha=crypto.createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex');
  if(sha!==spec.gitBlob||!meta.hasAlpha||meta.width!==spec.sourceDimensions[0]||meta.height!==spec.sourceDimensions[1]||spec.frames.length!==32)throw Error('Matriz de arco invalida '+body);
  const dest=path.join(root,'public/assets/humanos-corrigidos',body);
  for(const [i,f] of spec.frames.entries()){
   if(f.direction!==dirs[Math.floor(i/4)]||f.index!==i%4)throw Error('Ordem dos quadros de arco invalida');
   const [left,top,width,height]=f.bodyBounds;
   const png=await sharp(raw).extract({left,top,width,height}).png().toBuffer();
   const scale=Math.min(spec.scale,500/width,530/height);
   await place({png,w:width,h:height,flip:false},scale,512,640,256,561,path.join(dest,'ataque_arco',f.direction,String(f.index).padStart(2,'0')+'.webp'),true);
  }
  const p=path.join(dest,'manifest.json'),m=JSON.parse(fs.readFileSync(p));m.frames+=32;m.sessions.ataque_arco=4;m.bowSource=source;m.bowGitBlob=gitBlob;m.bowSheetGitBlob=sha;fs.writeFileSync(p,JSON.stringify(m,null,2)+'\n');
  console.info(body+' ataque_arco: 32 quadros aprovados; 176 quadros no total.');
 }
}
module.exports={prepare};
