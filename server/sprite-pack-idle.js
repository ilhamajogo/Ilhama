'use strict';
// Serve only the selected idle sprites from the versioned ZIP. No archive paths are written to disk.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const directions=['S','SE','L','NE','N','NO','O','SO'], bodies=['humanoM','humanoF'];
function readPack(file){
 const zip=fs.readFileSync(file);
 if(zip.length>32*1024*1024)throw Error('Pacote excede limite');
 let end=-1;for(let i=zip.length-22;i>=Math.max(0,zip.length-65557);i--)if(zip.readUInt32LE(i)===0x06054b50&&i+22+zip.readUInt16LE(i+20)===zip.length){end=i;break;}
 if(end<0)throw Error('ZIP sem diretorio central');
 const count=zip.readUInt16LE(end+10),entries=new Map();let p=zip.readUInt32LE(end+16);
 if(count>1000)throw Error('ZIP com entradas demais');
 for(let i=0;i<count;i++){
  if(p+46>end||zip.readUInt32LE(p)!==0x02014b50)throw Error('Diretorio invalido');
  const n=zip.readUInt16LE(p+28),e=zip.readUInt16LE(p+30),c=zip.readUInt16LE(p+32),name=zip.toString('utf8',p+46,p+46+n);
  if(p+46+n+e+c>end||entries.has(name))throw Error('Entrada invalida');
  entries.set(name,{flags:zip.readUInt16LE(p+8),method:zip.readUInt16LE(p+10),packed:zip.readUInt32LE(p+20),size:zip.readUInt32LE(p+24),offset:zip.readUInt32LE(p+42)});p+=46+n+e+c;
 }
 function entry(name){
  const x=entries.get(name);if(!x||x.size>1024*1024||x.flags&1||![0,8].includes(x.method))throw Error('Entrada indisponivel '+name);
  const i=x.offset;if(i+30>zip.length||zip.readUInt32LE(i)!==0x04034b50)throw Error('Cabecalho invalido');
  const start=i+30+zip.readUInt16LE(i+26)+zip.readUInt16LE(i+28);
  if(start+x.packed>zip.length)throw Error('Entrada truncada');
  const packed=zip.subarray(start,start+x.packed),data=x.method===0?packed:zlib.inflateRawSync(packed,{maxOutputLength:1024*1024});
  if(data.length!==x.size)throw Error('Tamanho invalido '+name);return data;
 }
 const manifest=JSON.parse(entry('manifest.json')),records=new Map(manifest.quadros.map(x=>[x.arquivo,x])),assets=new Map();
 for(const body of bodies)for(const dir of directions){
  const relative=body+'/parado/'+dir+'/00.webp',name='base_para_integracao/'+relative,record=records.get(name),data=entry(name);
  if(record?.status!=='base_para_integracao'||record.dimensoes?.join('x')!=='512x640'||crypto.createHash('sha256').update(data).digest('hex')!==record.sha256_arquivo||data.toString('ascii',0,4)!=='RIFF'||data.toString('ascii',8,12)!=='WEBP')throw Error('Sprite invalida '+relative);
  assets.set(relative,data);
 }
 return assets;
}
function install(app,file=path.join(__dirname,'../Ilhama_Biblioteca_Completa_GitHub.zip')){
 let assets;try{assets=readPack(file);console.info('Sprites oficiais: '+assets.size+' poses paradas verificadas');}catch(e){console.warn('Sprites novas indisponiveis; mantendo atlas anterior:',e.message);return false;}
 app.get('/assets/humanos-base/v1/:body/parado/:dir/00.webp',(req,res)=>{
  const data=assets.get(req.params.body+'/parado/'+req.params.dir+'/00.webp');if(!data)return res.sendStatus(404);
  res.type('image/webp').set('Cache-Control','public, max-age=86400').send(data);
 });return true;
}
module.exports={readPack,install};
