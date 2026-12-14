'use strict';
// Optional import of the exact, approved stone tool artwork. No character assets are modified.
async function prepareStoneTools({root,zipEntries,sharp,fs,path}){
 const source="sprites/itens/Ilhama_Ferramentas_Pedra_Aprovadas.zip",file=path.join(root,source);
 const dest=path.join(root,'public/assets/stone-tools-v1');
 if(!fs.existsSync(file)){console.info('Ferramentas de pedra: aguardando pacote aprovado.');return false;}
 const entries=zipEntries(file,"a32815df9a1325206678510b9a04f6fc9a4fd548",4);
 const defs=[['axe','Machado_de_Pedra'],['pickaxe','Picareta_de_Pedra']];
 const dirs=['up','upRight','right','downRight','down','downLeft','left','upLeft'];
 fs.mkdirSync(dest,{recursive:true});
 for(const [id,name] of defs){
  const sheet=entries.get(name+'_8_Direcoes.png'),icon=entries.get(name+'_Icone.png');
  if(!sheet||!icon)throw Error('Ferramenta aprovada incompleta '+id);
  const meta=await sharp(sheet).metadata(),im=await sharp(icon).metadata();
  if(meta.width!==1254||meta.height!==1254||!meta.hasAlpha||im.width!==1254||im.height!==1254||!im.hasAlpha)throw Error('Formato invalido '+id);
  const dir=path.join(dest,id);fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'sheet.png'),sheet);
  fs.writeFileSync(path.join(dir,'icon-original.png'),icon);
  // Split the original sheet into cells without redrawing or flipping the art.
  for(let i=0;i<8;i++){const col=i%4,row=Math.floor(i/4),left=Math.floor(col*meta.width/4),top=Math.floor(row*meta.height/2),width=Math.floor((col+1)*meta.width/4)-left,height=Math.floor((row+1)*meta.height/2)-top;await sharp(sheet).extract({left,top,width,height}).png().toFile(path.join(dir,dirs[i]+'.png'));}
  await sharp(icon).resize(120,120,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).png().toFile(path.join(dir,'icon.png'));
 }
 fs.writeFileSync(path.join(dest,'manifest.json'),JSON.stringify({approved:true,source,gitBlob:"a32815df9a1325206678510b9a04f6fc9a4fd548",directions:dirs,items:defs.map(d=>d[0])},null,2)+'\n');
 console.info('Ferramentas de pedra aprovadas: 16 quadros e dois icones importados.');
 return true;
}
module.exports={prepareStoneTools};
