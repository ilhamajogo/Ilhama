'use strict';
// Normalize the user-uploaded, irregular transparent sheet at deployment time.
// No synthetic background, color-keying, or redraw. Components are cut from the original alpha.
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto'),sharp=require('sharp'),A=require('./sprite-align/core');
const root=path.resolve(__dirname,'..'),source=path.join(root,'sprites/itens/file_00000000d780821280105e0ee1990915.png'),target=path.join(root,'public/assets/sprite-layers/tops-official-v4.png');
const SOURCE_SHA='54e58f896111568d003419039e11e27375d26145';
function components(data,w,h){
 const visited=new Uint8Array(w*h),q=new Int32Array(w*h),groups=Array.from({length:12},()=>[]);
 for(let p=0;p<w*h;p++){if(visited[p]||data[p*4+3]<128)continue;let a=0,z=1,l=w,r=-1,t=h,b=-1;q[0]=p;visited[p]=1;
  while(a<z){const j=q[a++],x=j%w,y=Math.floor(j/w);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx<0||xx>=w||yy<0||yy>=h)continue;const k=yy*w+xx;if(!visited[k]&&data[k*4+3]>=128){visited[k]=1;q[z++]=k;}}}
  if(z<=250)continue;const row=Math.round(((t+b+1)/2-62)/98);if(row<0||row>=groups.length)throw Error('Recorte fora das linhas esperadas');const ww=r-l+1,hh=b-t+1,pixels=Buffer.alloc(ww*hh*4);for(let k=0;k<z;k++){const j=q[k],x=j%w,y=Math.floor(j/w),i=((y-t)*ww+x-l)*4;pixels[i]=data[j*4];pixels[i+1]=data[j*4+1];pixels[i+2]=data[j*4+2];pixels[i+3]=255;}groups[row].push({l,t,w:ww,h:hh,pixels});
 }
 groups.forEach(g=>g.sort((a,b)=>a.l-b.l));const expected=[12,14,14,14,14,14,14,14,14,14,14,7];if(groups.some((g,i)=>g.length!==expected[i]))throw Error('Quantidade inesperada de recortes: '+groups.map(g=>g.length).join(','));return groups;
}
// The sheet is unlabeled: select visually corresponding families, not raw column order.
// The rear and profile angles are approximations; no claim of exact matching poses.
// F=frontal, R=front-right facing, L=front-left facing, B=nearest symmetric rear substitute.
const families={
 0:{F:[0,1],R:[2,9,10,11],L:[4,5],B:[3,6,7,8]},
 1:{F:[7,8,9,10],R:[0,1,2],L:[3,4,5,6,11,12,13],B:[9,10,7,8]},
 2:{F:[5,6,7,8],R:[11,12,13],L:[0,1,2,3,4],B:[9,10]},
 3:{F:[7,8,9,10],R:[0,1,2],L:[3,4,5,6,11,12,13],B:[9,10,7,8]},
 4:{F:[7,8,9,10],R:[0,1,2],L:[3,4,5,6,11,12,13],B:[9,10,7,8]},
 5:{F:[7,8,9],R:[10,11,12,13],L:[0,1,2,3,4,5,6],B:[8,9]},
 6:{F:[0,1,2],R:[7,8,9],L:[6,10,11,12,13],B:[3,4,5]},
 7:{F:[0,1,2],R:[4,5,6],L:[3,10,11,12,13],B:[7,8,9]},
 8:{F:[0,1,2],R:[],L:[3,4,5,6,10,11,12,13],B:[7,8,9]},
 9:{F:[0,1,2],R:[],L:[3,4,5,6,10,11,12,13],B:[7,8,9]},
 10:{F:[7,8,9,10],R:[0,1,2],L:[3,4,5,6,11,12,13],B:[9,10,7,8]},
 11:{F:[],R:[0,1,2],L:[3,4,5,6],B:[]}
};
const layout=[{base:0,n:1,row:0},{base:8,n:4,row:1},{base:40,n:4,row:2},{base:72,n:4,row:3},{base:104,n:3,row:8},{base:128,n:4,row:7},{base:160,n:3,row:6},{base:184,n:4,row:10}];
const directions=['down','downRight','right','upRight','up','upLeft','left','downLeft'];
function sourceChoice(row,dir,i){const family=dir==='down'?'F':dir==='up'?'B':dir==='downRight'||dir==='right'||dir==='upRight'?'R':'L',offset=dir==='right'||dir==='left'?1:dir==='upRight'||dir==='upLeft'?2:0;let list=families[row][family],flip=false;if(!list.length&&(family==='R'||family==='L')){list=families[row][family==='R'?'L':'R'];flip=true;}if(!list.length)throw Error('Sem variante');return {row,col:list[(i+offset)%list.length],flip};}
async function build(){
 const bytes=fs.readFileSync(source),hash=crypto.createHash('sha1').update('blob '+bytes.length+String.fromCharCode(0)).update(bytes).digest('hex');
 if(hash!==SOURCE_SHA)throw Error('Folha oficial mudou; revise o mapeamento antes de gerar.');
 const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});if(info.width!==1341||info.height!==1173)throw Error('Dimensão da folha oficial diferente.');
 const groups=components(data,info.width,info.height),atlas=Buffer.alloc(1024*896*4),manifest=[];
 for(const group of layout)for(let dir=0;dir<8;dir++)for(let i=0;i<group.n;i++){const id=group.base+dir*group.n+i,c=sourceChoice(group.row,directions[dir],i),p=groups[c.row][c.col];let art=sharp(p.pixels,{raw:{width:p.w,height:p.h,channels:4}});if(c.flip)art=art.flop();const scaled=await art.resize({width:62,height:62,fit:'inside',kernel:'nearest'}).raw().toBuffer({resolveWithObject:true});const ww=scaled.info.width,hh=scaled.info.height,ox=(id%16)*64+Math.floor((64-ww)/2),oy=Math.floor(id/16)*64+Math.floor((64-hh)/2);for(let y=0;y<hh;y++)scaled.data.copy(atlas,((oy+y)*1024+ox)*4,y*ww*4,(y+1)*ww*4);manifest[id]={...c,direction:directions[dir],frame:i};}
 if(manifest.length!==216||manifest.some(x=>!x))throw Error('Atlas incompleto');
 for(const p of A.sequence())if(!manifest[A.poseTopIndex(p.s,p.d,p.i)])throw Error('Quadro sem top: '+JSON.stringify(p));
 fs.mkdirSync(path.dirname(target),{recursive:true});await sharp(atlas,{raw:{width:1024,height:896,channels:4}}).png().toFile(target);fs.writeFileSync(target.replace('.png','.json'),JSON.stringify({source:'sprites/itens/file_00000000d780821280105e0ee1990915.png',sourceSha:SOURCE_SHA,sourceComponents:159,manifest}));const newSource=path.join(root,'sprites/itens/Ilhama_Top_8_Direcoes_Original.png'),newBytes=fs.readFileSync(newSource),newHash=crypto.createHash('sha1').update('blob '+newBytes.length+String.fromCharCode(0)).update(newBytes).digest('hex');if(newHash!=='af0b9ac7cec7516f89a5f831ccb9f0d6eaca3d54')throw Error('Nova folha de oito direções diferente da aprovada');const newMeta=await sharp(newBytes).metadata();if(newMeta.width!==1774||newMeta.height!==887||!newMeta.hasAlpha)throw Error('Nova folha inválida');fs.copyFileSync(newSource,path.join(root,'public/assets/sprite-layers/top-8-direcoes-original.png'));console.log('Top original: oito direções copiadas sem redimensionar.');console.log('Top oficial: 159 recortes, 216 posições no atlas, 176 quadros associados.');
}
if(require.main===module)build().catch(e=>{console.error(e);process.exitCode=1;});module.exports={components,sourceChoice,build};
