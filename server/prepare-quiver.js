'use strict';
const crypto=require('node:crypto');
const source="sprites/itens/file_000000006090820eb834a6663fa01a44.png",gitBlob="87eae53908e39e70722855c4686712fbb569f6a3",dirs=['down','downRight','right','upRight','up','upLeft','left','downLeft'];
async function prepare({root,sharp,fs,path}){
 const raw=fs.readFileSync(path.join(root,source)),hash=crypto.createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex');
 if(hash!==gitBlob)throw Error('Bolsa de municao diferente da matriz aprovada');
 const {width:w,height:h,hasAlpha}=await sharp(raw).metadata();if(w!==1774||h!==887||!hasAlpha)throw Error('Formato da bolsa de municao invalido');
 const dest=path.join(root,'public/assets/quiver-v1');fs.rmSync(dest,{recursive:true,force:true});fs.mkdirSync(dest,{recursive:true});fs.writeFileSync(path.join(dest,'sheet.png'),raw);
 for(let r=0;r<2;r++)for(let i=0;i<8;i++){
  const x=Math.round(i*w/8),y=Math.round(r*h/2),width=Math.round((i+1)*w/8)-x,height=Math.round((r+1)*h/2)-y;
  const {data}=await sharp(raw).extract({left:x,top:y,width,height}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  let l=width,t=height,rr=-1,b=-1;for(let yy=0;yy<height;yy++)for(let xx=0;xx<width;xx++)if(data[(yy*width+xx)*4+3]>128){l=Math.min(l,xx);t=Math.min(t,yy);rr=Math.max(rr,xx);b=Math.max(b,yy);}
  if(rr<l||b-t<100)throw Error('Quadro vazio '+dirs[i]);l=Math.max(0,l-3);t=Math.max(0,t-3);rr=Math.min(width-1,rr+3);b=Math.min(height-1,b+3);
  await sharp(data,{raw:{width,height,channels:4}}).extract({left:l,top:t,width:rr-l+1,height:b-t+1}).png().toFile(path.join(dest,(r?'walk':'idle')+'-'+dirs[i]+'.png'));
 }
 fs.writeFileSync(path.join(dest,'manifest.json'),JSON.stringify({approved:true,gitBlob,source,directions:dirs,frames:16},null,2));console.info('Bolsa de municao aprovada: 16 quadros originais.');
}
module.exports={prepare};
