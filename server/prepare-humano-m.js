'use strict';
// Build both approved humanoid packs. Original horse artwork stays unchanged.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto'),sharp=require('sharp');
const root=path.resolve(__dirname,'..'),out=path.join(root,'public/assets/humanos-corrigidos/humanoM');
const dirs=['S','SE','L','NE','N','NO','O','SO'];
const mountDirs=['down','downRight','right','upRight','up','upLeft','left','downLeft'];
// Saddle anchors measured from the previous canvas; no obsolete rider PNGs required.
const mountAnchors={"down":{"left":91,"top":57,"width":75,"height":140},"downRight":{"left":78,"top":78,"width":62,"height":140},"right":{"left":86,"top":81,"width":53,"height":142},"upRight":{"left":83,"top":72,"width":68,"height":140},"up":{"left":80,"top":52,"width":97,"height":140},"upLeft":{"left":100,"top":72,"width":68,"height":140},"left":{"left":116,"top":78,"width":56,"height":142},"downLeft":{"left":106,"top":68,"width":69,"height":144}};
const spec=[
 // Walking is unchanged; resting poses use the newly approved separate sheet.
 ['02_Caminhada.png','caminhada',4,8,4,380],
 ['04_Pescaria.png','pescaria',3,8,3,367],
 ['05_Coleta_e_agachamento.png','coleta_agachamento',4,4,2,298],
 ['06_Ataques.png','ataques',3,8,3,360],
 ['07_Uso_de_ferramentas.png','uso_ferramentas',3,8,3,350],
 ['08_Reacao_ao_dano.png','reacao_dano',4,2,1,355],
 ['09_Montaria_parada.png','montaria_parada',4,2,1,0]
];
function zipEntries(file,expected='2d365f6f07915d45a79fb610b4ef1a0cb6b1e133',entryCount=7){
 const z=fs.readFileSync(file);
 const hash=crypto.createHash('sha1').update('blob '+z.length+'\0').update(z).digest('hex');
 if(hash!==expected)throw Error('ZIP diferente do pacote aprovado: '+file);
 let end=-1;for(let i=z.length-22;i>=Math.max(0,z.length-65557);i--)if(z.readUInt32LE(i)===0x06054b50&&i+22+z.readUInt16LE(i+20)===z.length){end=i;break;}
 if(end<0)throw Error('ZIP invalido');
 const count=z.readUInt16LE(end+10),map=new Map();let p=z.readUInt32LE(end+16);
 for(let i=0;i<count;i++){
  if(z.readUInt32LE(p)!==0x02014b50)throw Error('Diretorio ZIP invalido');
  const n=z.readUInt16LE(p+28),e=z.readUInt16LE(p+30),c=z.readUInt16LE(p+32),name=z.toString('utf8',p+46,p+46+n),method=z.readUInt16LE(p+10),packed=z.readUInt32LE(p+20),size=z.readUInt32LE(p+24),o=z.readUInt32LE(p+42);
  if(size>8*1024*1024||![0,8].includes(method)||z.readUInt32LE(o)!==0x04034b50)throw Error('Entrada ZIP invalida');
  const start=o+30+z.readUInt16LE(o+26)+z.readUInt16LE(o+28),b=z.subarray(start,start+packed),data=method===0?b:zlib.inflateRawSync(b,{maxOutputLength:8*1024*1024});
  if(data.length!==size||map.has(name))throw Error('Entrada ZIP incompleta');map.set(name,data);p+=46+n+e+c;
 }
 if(map.size!==entryCount)throw Error('Numero de entradas ZIP inesperado: '+map.size);return map;
}
function morph(a,w,h,dilate){
 const b=new Uint8Array(a.length);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let v=dilate?0:1;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy,t=xx>=0&&xx<w&&yy>=0&&yy<h?a[yy*w+xx]:0;v=dilate?(v|t):(v&t);}
  b[y*w+x]=v;
 }return b;
}
function biggest(a,w,h){
 const seen=new Uint8Array(a.length),q=new Int32Array(a.length);let best=[];
 for(let s=0;s<a.length;s++){if(!a[s]||seen[s])continue;let i=0,n=1;q[0]=s;seen[s]=1;
  while(i<n){const p=q[i++],x=p%w,y=Math.floor(p/w);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx<0||xx>=w||yy<0||yy>=h)continue;const t=yy*w+xx;if(a[t]&&!seen[t]){seen[t]=1;q[n++]=t;}}}
  if(n>best.length)best=Array.from(q.subarray(0,n));
 }
 const mask=new Uint8Array(a.length);for(const p of best)mask[p]=1;return mask;
}
function fill(mask,w,h){
 const seen=new Uint8Array(mask.length),q=new Int32Array(mask.length);let n=0,i=0;
 function push(p){if(!mask[p]&&!seen[p]){seen[p]=1;q[n++]=p;}}
 for(let x=0;x<w;x++){push(x);push((h-1)*w+x);}for(let y=0;y<h;y++){push(y*w);push(y*w+w-1);}
 while(i<n){const p=q[i++],x=p%w,y=Math.floor(p/w);if(x)push(p-1);if(x+1<w)push(p+1);if(y)push(p-w);if(y+1<h)push(p+w);}
 return Uint8Array.from(seen,v=>1-v);
}
function bounds(data,w,h){let l=w,t=h,r=-1,b=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>128){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}if(r<l)throw Error('Sprite vazia');return {left:l,top:t,width:r-l+1,height:b-t+1};}
function isolate(data,w,h,opaque){
 let a=new Uint8Array(w*h);
 for(let i=0;i<a.length;i++){const j=i*4,r=data[j],g=data[j+1];a[i]=opaque?(r<62||(r>190&&r-g>45)?1:0):(data[j+3]>128?1:0);}
 if(opaque)a=morph(morph(a,w,h,true),w,h,false);
 a=biggest(a,w,h);if(opaque)a=fill(a,w,h);else a=morph(a,w,h,true);
 for(let i=0;i<a.length;i++){const j=i*4;if(!a[i])data[j+3]=0;else if(opaque)data[j+3]=255;}
 const box=bounds(data,w,h);if(box.height<h*.40||box.width<w*.12||box.width>w*.96||box.height>h)throw Error('Recorte suspeito '+JSON.stringify(box));
 return box;
}
function median(a){a=[...a].sort((x,y)=>x-y);return a[Math.floor(a.length/2)];}
async function crop(data,w,h,c,r,cols,rows,opaque,flip){
 const x=Math.round(c*w/cols),y=Math.round(r*h/rows),cw=Math.round((c+1)*w/cols)-x,ch=Math.round((r+1)*h/rows)-y;
 const b=Buffer.alloc(cw*ch*4);for(let j=0;j<ch;j++)data.copy(b,j*cw*4,((y+j)*w+x)*4,((y+j)*w+x+cw)*4);
 const box=isolate(b,cw,ch,opaque);
 let p=sharp(b,{raw:{width:cw,height:ch,channels:4}}).extract(box);
 const png=await p.png().toBuffer();return {png,w:box.width,h:box.height,flip};
}
async function place(f,scale,W,H,cx,foot,target,webp){
 const width=Math.max(1,Math.round(f.w*scale)),height=Math.max(1,Math.round(f.h*scale));
 const left=Math.round(cx-width/2),top=Math.round(foot-height);
 if(left<0||top<0||left+width>W||top+height>H)throw Error('Quadro fora do canvas '+target);
 let p=sharp(f.png).resize(width,height,{fit:'fill',kernel:'lanczos3'});if(f.flip)p=p.flop();
 const tile=await p.png().toBuffer();fs.mkdirSync(path.dirname(target),{recursive:true});
 const canvas=sharp({create:{width:W,height:H,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite([{input:tile,left,top}]);
 if(webp)await canvas.webp({lossless:true}).toFile(target);else await canvas.png().toFile(target);
}
const femaleSpec=[["01_Matriz_Feminina_Parada_8_Direcoes.png","parado",4,2,1,380],["02_Caminhada_Feminina_Aprovada.png","caminhada",4,8,4,380],["03_Pescaria_Feminina_Aprovada.png","pescaria",3,8,3,367],["04_Coleta_e_Agachamento_Feminina_Aprovada.png","coleta_agachamento",4,4,2,298],["05_Ataques_Feminina_Aprovada.png","ataques",3,8,3,360],["06_Uso_de_Ferramentas_Feminina_Aprovada.png","uso_ferramentas",3,8,3,350],["07_Reacao_ao_Dano_Feminina_Aprovada.png","reacao_dano",4,2,1,355],["08_Montaria_Parada_Feminina_Aprovada.png","montaria_parada",4,2,1,0]];
const femaleRestSource='sprites/itens/0c5bf1b0-f8b4-11f1-ba8e-23a1f70dd96b.png',femaleRestGitBlob='1c3d6776dd4980c3be2603ebbe1a1dc0dcd9f544';
const femaleWalkSource='sprites/itens/file_0000000052a0820ea13a3278d0c37a82.png',femaleWalkGitBlob='0fefe39af44ce8ca1792c88daa835f58ffda9664';
const femaleFishSource='sprites/itens/33ec87d0-f8be-11f1-ba8e-23a1f70dd96b.png',femaleFishGitBlob='5d2a1b02397803a46d673ad9bab329998a20c0fe';
const femaleCollectSource='sprites/itens/file_0000000037b081f6baf923782298853c.png',femaleCollectGitBlob='9ff0af6a2928fc6557a97e2fa3d2559702f46931';
const femaleAttackSource='sprites/itens/file_00000000525c820e89ca22c13c3e5d5c.png',femaleAttackGitBlob='a78fc84639b78dd6b6ad4b2d4e59fe499a1a2284';
const femaleToolsSource='sprites/itens/file_000000002dc0820e838566acba7a799f.png',femaleToolsGitBlob='b1201c568f8bf44a3fa462592b88a4d0f2457d42';
const femaleDamageSource='sprites/itens/reacao_de_dano_feminina_previa-1.png',femaleDamageGitBlob='bdb1f92090248a253d34a9f939c309ad484f7bb3';
const femaleMountSource='sprites/itens/file_00000000c824820eac28f4ffb0d4a325.png',femaleMountGitBlob='03fcb7c45c33d28df35341f167059416e06d240b';
async function buildFemale(pack){
 const dest=path.join(root,'public/assets/humanos-corrigidos/humanoF');
 fs.rmSync(dest,{recursive:true,force:true});
 let count=0;
 for(const [name,session,cols,rows,frames,desired] of femaleSpec){
  const raw=session==='parado'?fs.readFileSync(path.join(root,femaleRestSource)):session==='caminhada'?fs.readFileSync(path.join(root,femaleWalkSource)):session==='pescaria'?fs.readFileSync(path.join(root,femaleFishSource)):session==='coleta_agachamento'?fs.readFileSync(path.join(root,femaleCollectSource)):session==='ataques'?fs.readFileSync(path.join(root,femaleAttackSource)):session==='uso_ferramentas'?fs.readFileSync(path.join(root,femaleToolsSource)):session==='reacao_dano'?fs.readFileSync(path.join(root,femaleDamageSource)):session==='montaria_parada'?fs.readFileSync(path.join(root,femaleMountSource)):pack.get(name);if(!raw)throw Error('Folha feminina ausente '+name);
  if(session==='parado'&&crypto.createHash('sha1').update('blob '+raw.length).update(Buffer.from([0])).update(raw).digest('hex')!==femaleRestGitBlob)throw Error('Folha parada feminina diferente da aprovada');
  if(session==='caminhada'&&crypto.createHash('sha1').update('blob '+raw.length).update(Buffer.from([0])).update(raw).digest('hex')!==femaleWalkGitBlob)throw Error('Folha caminhada feminina diferente da aprovada');
  if(session==='pescaria'&&crypto.createHash('sha1').update('blob '+raw.length).update(Buffer.from([0])).update(raw).digest('hex')!==femaleFishGitBlob)throw Error('Folha pescaria feminina diferente da aprovada');
  if(session==='coleta_agachamento'&&crypto.createHash('sha1').update('blob '+raw.length).update(Buffer.from([0])).update(raw).digest('hex')!==femaleCollectGitBlob)throw Error('Folha coleta feminina diferente da aprovada');
  if(session==='ataques'&&crypto.createHash('sha1').update('blob '+raw.length).update(Buffer.from([0])).update(raw).digest('hex')!==femaleAttackGitBlob)throw Error('Folha ataque feminina diferente da aprovada');
  if(session==='uso_ferramentas'&&crypto.createHash('sha1').update('blob '+raw.length).update(Buffer.from([0])).update(raw).digest('hex')!==femaleToolsGitBlob)throw Error('Folha ferramentas feminina diferente da aprovada');
  if(session==='reacao_dano'&&crypto.createHash('sha1').update('blob '+raw.length).update(Buffer.from([0])).update(raw).digest('hex')!==femaleDamageGitBlob)throw Error('Folha reacao feminina diferente da aprovada');
  if(session==='montaria_parada'&&crypto.createHash('sha1').update('blob '+raw.length).update(Buffer.from([0])).update(raw).digest('hex')!==femaleMountGitBlob)throw Error('Folha montaria feminina diferente da aprovada');
  const meta=await sharp(raw).metadata();if(session==='reacao_dano'&&(meta.width!==1774||meta.height!==887))throw Error('Dimensao inesperada da reacao feminina');if(session==='montaria_parada'&&(meta.width!==1586||meta.height!==992))throw Error('Dimensao inesperada da montaria feminina');if(session==='uso_ferramentas'&&(meta.width!==768||meta.height!==2048))throw Error('Dimensao inesperada das ferramentas femininas');if(session==='ataques'&&(meta.width!==768||meta.height!==2048))throw Error('Dimensao inesperada do ataque feminino');if(session==='coleta_agachamento'&&(meta.width!==1254||meta.height!==1254))throw Error('Dimensao inesperada da nova coleta feminina');if(!meta.hasAlpha)throw Error('Folha feminina sem alpha '+name);if(session==='parado'&&(meta.width!==1774||meta.height!==887))throw Error('Dimensao inesperada da nova folha parada feminina');if(session==='caminhada'&&(meta.width!==887||meta.height!==1774))throw Error('Dimensao inesperada da nova caminhada feminina');if(session==='pescaria'&&(meta.width!==1248||meta.height!==3328))throw Error('Dimensao inesperada da nova pescaria feminina');
  const {data,info:{width:w,height:h}}=await sharp(raw).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const group=[];
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   const i=r*cols+c,d=Math.floor(i/frames),f=i%frames;
   group.push({d,f,...await crop(data,w,h,c,r,cols,rows,false,session==='pescaria'&&d===5)});
  }
  if(group.length!==8*frames)throw Error('Quadros femininos incompletos '+session);
  const scale=desired?desired/median(group.map(f=>f.h)):0;
  for(const f of group){
   if(session==='montaria_parada'){
    const direction=mountDirs[f.d],b=mountAnchors[direction],s=Math.min(b.height/f.h,(b.width+12)/f.w,252/f.w);
    await place(f,s,256,320,b.left+b.width/2,b.top+b.height,path.join(dest,'mount',direction+'-0.png'),false);
   }else{
    const s=Math.min(scale,500/f.w,530/f.h);
    await place(f,s,512,640,256,561,path.join(dest,session,dirs[f.d],String(f.f).padStart(2,'0')+'.webp'),true);
   }
   count++;
  }
  console.info('HumanoF '+session+': '+group.length+' quadros');
 }
 if(count!==144)throw Error('Esperados 144 quadros femininos; recebidos '+count);
 fs.writeFileSync(path.join(dest,'manifest.json'),JSON.stringify({approved:true,source:"sprites/itens/Ilhama_Sprites_Feminina_Aprovadas_mais_Masculino_Ferramentas_Transparente.zip",gitBlob:"067dcd14c1998e81060be7e916ae88ef1344418a",restSource:femaleRestSource,restGitBlob:femaleRestGitBlob,walkSource:femaleWalkSource,walkGitBlob:femaleWalkGitBlob,fishSource:femaleFishSource,fishGitBlob:femaleFishGitBlob,collectSource:femaleCollectSource,collectGitBlob:femaleCollectGitBlob,attackSource:femaleAttackSource,attackGitBlob:femaleAttackGitBlob,toolsSource:femaleToolsSource,toolsGitBlob:femaleToolsGitBlob,damageSource:femaleDamageSource,damageGitBlob:femaleDamageGitBlob,mountSource:femaleMountSource,mountGitBlob:femaleMountGitBlob,frames:count,directions:dirs,sessions:Object.fromEntries(femaleSpec.map(x=>[x[1],x[4]])),cell:[512,640],mountedCell:[256,320]},null,2)+'\n');
 console.info('HumanoF aprovado: 144 quadros; matriz parada, montaria fixa, cavalo preservado.');
}
async function main(){
 fs.rmSync(out,{recursive:true,force:true});
 const zip=zipEntries(path.join(root,'Ilhama_HumanoM_Corrigido.zip'));
 const approved=zipEntries(path.join(root,"sprites/itens/Ilhama_Sprites_Feminina_Aprovadas_mais_Masculino_Ferramentas_Transparente.zip"),"067dcd14c1998e81060be7e916ae88ef1344418a",10);
 const toolName='Uso_de_Ferramentas_Masculino_Transparente_Aprovado.png';
 if(!approved.has(toolName))throw Error('Folha masculina transparente ausente');
 zip.set('07_Uso_de_ferramentas.png',approved.get(toolName));
 let count=0;
 for(const [name,session,cols,rows,frames,desired] of spec){
  const raw=zip.get(name);if(!raw)throw Error('Folha ausente '+name);
  const meta=await sharp(raw).metadata(),opaque=!meta.hasAlpha;
  const {data,info:{width:w,height:h}}=await sharp(raw).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const group=[];
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   const i=r*cols+c,d=Math.floor(i/frames),f=i%frames;
   const flip=session==='pescaria'&&d===5;
   group.push({d,f,...await crop(data,w,h,c,r,cols,rows,opaque,flip)});
  }
  if(group.length!==8*frames)throw Error('Quadros incompletos '+session);
  const scale=desired?desired/median(group.map(f=>f.h)):0;
  for(const f of group){
   if(session.startsWith('montaria')){
    const direction=mountDirs[f.d],index=0,ri={width:256,height:320},b=mountAnchors[direction];
    const s=Math.min(b.height/f.h,(b.width+12)/f.w, (ri.width-4)/f.w);
    await place(f,s,ri.width,ri.height,b.left+b.width/2,b.top+b.height,path.join(out,'mount',direction+'-'+index+'.png'),false);
   }else{
    const s=Math.min(scale,500/f.w,530/f.h);
    await place(f,s,512,640,256,561,path.join(out,session,dirs[f.d],String(f.f).padStart(2,'0')+'.webp'),true);
   }count++;
  }
  console.info('HumanoM '+session+': '+group.length+' quadros');
 }
 if(count!==136)throw Error('Esperados 136 quadros ativos; recebidos '+count);
 console.info('HumanoM aprovado: '+count+' quadros; ferramentas transparentes atualizadas.');
 const restPath="sprites/itens/file_0000000048f4820e964b6d08849f2b0d.png",rest=fs.readFileSync(path.join(root,restPath));
 if(crypto.createHash('sha1').update('blob '+rest.length+'\0').update(rest).digest('hex')!=="ecc535fc1ab0ff15b4a815577a5c72906c58e09e")throw Error('Folha parada HumanoM diferente da aprovada');
 const rm=await sharp(rest).metadata();
 if(rm.width!==1774||rm.height!==887||!rm.hasAlpha)throw Error('Formato da nova matriz parada masculina invalido');
 const {data:rd,info:{width:rw,height:rh}}=await sharp(rest).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const neutral=[];
 for(let r=0;r<2;r++)for(let col=0;col<4;col++)neutral.push(await crop(rd,rw,rh,col,r,4,2,false,false));
 const restScale=380/median(neutral.map(f=>f.h));
 for(const [i,f] of neutral.entries())await place(f,Math.min(restScale,500/f.w,530/f.h),512,640,256,561,path.join(out,'parado',dirs[i],'00.webp'),true);
 count+=neutral.length;
 if(count!==144)throw Error('Esperados 144 quadros masculinos incluindo repouso');
 fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({approved:true,frames:count,directions:dirs,sessions:{...Object.fromEntries(spec.map(x=>[x[1],x[4]])),parado:1},restSource:restPath,restGitBlob:"ecc535fc1ab0ff15b4a815577a5c72906c58e09e",cell:[512,640],mountedCell:[256,320]},null,2)+'\n');
 console.info('HumanoM parado: 8 quadros da nova folha aprovada; total 144; caminhada intacta.');
 await buildFemale(approved);
 await require('./prepare-bow-poses').prepare({root,zipEntries,sharp,fs,path,place});
 await require('./normalize-female-size').normalize({root,sharp,fs,path});
 await require('./prepare-stone-tools').prepareStoneTools({root,zipEntries,sharp,fs,path});
 await require('./prepare-wood-gear').prepare({root,zipEntries,sharp,fs,path});
 await require('./prepare-quiver').prepare({root,sharp,fs,path});
 // Generate the cloth hood inventory icon from the exact approved frontal layer stored in Git.
 const hoodSource=path.join(root,'sprites','itens','Capuz_Tecido_Frontal_Aprovado.png');
 const hoodBytes=fs.readFileSync(hoodSource);
 if(crypto.createHash('sha256').update(hoodBytes).digest('hex')!=='4f973c9e4d20ce31a4c2b8421c29cf76207283875eb70fa47b99c01db18573ba')throw Error('Capuz frontal diferente do aprovado');
 const {data:hoodPixels,info:hoodInfo}=await sharp(hoodBytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const hoodBox=bounds(hoodPixels,hoodInfo.width,hoodInfo.height);
 const iconDir=path.join(root,'public','assets','item-icons');fs.mkdirSync(iconDir,{recursive:true});
 await sharp(hoodBytes).extract(hoodBox).resize(120,120,{fit:'contain',kernel:'nearest',background:{r:0,g:0,b:0,alpha:0}}).extend({top:4,bottom:4,left:4,right:4,background:{r:0,g:0,b:0,alpha:0}}).png().toFile(path.join(iconDir,'cloth_head.png'));
 console.info('Icone estatico do capuz de tecido gerado da pose frontal aprovada.');
 const rodFile=path.join(root,'sprites','itens','Ilhama_Vara_Pesca_8_Direcoes.png');
 if(fs.existsSync(rodFile)){
  const metadata=await sharp(rodFile).metadata();
  if(metadata.width===2048&&metadata.height===2048&&metadata.hasAlpha){
   const folder=path.join(root,'public/assets/fishing-rod-v2');fs.mkdirSync(folder,{recursive:true});
   fs.copyFileSync(rodFile,path.join(folder,'sheet.png'));
   await sharp(rodFile).extract({left:1102,top:615,width:363,height:205}).resize(120,120,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).png().toFile(path.join(folder,'icon.png'));
   console.info('Vara de pesca v2: oito direcoes, folha original e icone disponiveis.');
  }else console.warn('Vara de pesca v2: formato invalido; arte anterior preservada.');
 }

}
main().catch(e=>{console.error(e);process.exitCode=1;});
