'use strict';
async function prepareStoneTools({root,zipEntries,sharp,fs,path}){
 const source="sprites/itens/Ilhama_Itens_Aprovados.zip",file=path.join(root,source),gitBlob="45ad116cd7d934a6c04814447d3a8fc58ec8e405";
 const dest=path.join(root,'public/assets/stone-tools-v1'),entries=zipEntries(file,gitBlob,10);
 const defs=[['axe','Machado_de_Pedra'],['pickaxe','Picareta_de_Pedra']];
 const dirs=['up','upRight','right','downRight','down','downLeft','left','upLeft'];
 const grips={"axe":[[151,480],[404,478],[700,405],[1040,351],[151,720],[500,737],[850,812],[1143,850]],"pickaxe":[[150,487],[395,481],[689,393],[1030,332],[150,724],[505,731],[851,815],[1148,875]]},tips={"axe":[[151,333],[495,337],[835,409],[1140,468],[151,870],[407,861],[708,811],[1050,730]],"pickaxe":[[150,315],[488,320],[835,398],[1152,465],[151,905],[414,870],[704,814],[1050,735]]},frames={};
 fs.rmSync(dest,{recursive:true,force:true});fs.mkdirSync(dest,{recursive:true});
 for(const [id,name] of defs){
  const sheet=entries.get(name+'_8_Direcoes.png'),icon=entries.get(name+'_Icone.png');
  if(!sheet||!icon)throw Error('Ferramenta aprovada incompleta '+id);
  const meta=await sharp(sheet).metadata(),im=await sharp(icon).metadata();
  if(meta.width!==1254||meta.height!==1254||!meta.hasAlpha||im.width!==1254||im.height!==1254||!im.hasAlpha)throw Error('Formato invalido '+id);
  const dir=path.join(dest,id);fs.mkdirSync(dir,{recursive:true});frames[id]={};
  fs.writeFileSync(path.join(dir,'sheet.png'),sheet);
  fs.writeFileSync(path.join(dir,'icon-original.png'),icon);
  for(let i=0;i<8;i++){
   const col=i%4,row=Math.floor(i/4),left=Math.floor(col*meta.width/4),top=Math.floor(row*meta.height/2),width=Math.floor((col+1)*meta.width/4)-left,height=Math.floor((row+1)*meta.height/2)-top;
   const {data}=await sharp(sheet).extract({left,top,width,height}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
   let l=width,t=height,r=-1,b=-1;for(let y=0;y<height;y++)for(let x=0;x<width;x++){let p=(y*width+x)*4;if(data[p+3]>128){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);}else if(data[p+3]<32)data[p+3]=0;}
   if(r<l||b<t)throw Error('Direcao vazia '+id+'/'+dirs[i]);
   l=Math.max(0,l-2);t=Math.max(0,t-2);r=Math.min(width-1,r+2);b=Math.min(height-1,b+2);
   const w=r-l+1,h=b-t+1,g=[grips[id][i][0]-left-l,grips[id][i][1]-top-t],end=[tips[id][i][0]-left-l,tips[id][i][1]-top-t];
   if(g[0]<0||g[1]<0||g[0]>=w||g[1]>=h)throw Error('Encaixe fora do recorte '+id+'/'+dirs[i]+' '+JSON.stringify({g,w,h}));
   await sharp(data,{raw:{width,height,channels:4}}).extract({left:l,top:t,width:w,height:h}).png().toFile(path.join(dir,dirs[i]+'.png'));
   frames[id][dirs[i]]={width:w,height:h,grip:g,tip:end};
  }
  await sharp(icon).resize(120,120,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).png().toFile(path.join(dir,'icon.png'));
 }
 fs.writeFileSync(path.join(dest,'manifest.json'),JSON.stringify({approved:true,source,gitBlob,directions:dirs,items:defs.map(d=>d[0]),frames},null,2)+'\n');
 console.info('Ferramentas de pedra aprovadas: 16 quadros e dois icones importados.');
 return true;
}
module.exports={prepareStoneTools};
