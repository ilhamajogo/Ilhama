'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib'),assert=require('node:assert/strict'),sharp=require('sharp');
const root=path.resolve(__dirname,'..'),prefix='Ilhama_Montanhas_10x10/',dir=path.join(root,'public/assets/ilhama-expansao/montanhas_10x10');
const files=['01_plataforma_rochosa_10x10.png','02_topos_montanha_modulares.png','03_rochas_altas_modulares.png','04_montanha_continua_10x10.png'];
const tops=[[13,9,211,163],[233,9,431,164],[454,9,653,163],[676,9,876,164],[899,9,1098,163],[14,177,211,328],[233,176,432,328],[454,178,654,328],[677,177,877,328],[899,181,1099,328],[13,344,211,468],[233,344,432,467],[455,345,654,467],[677,344,877,467],[900,344,1099,467],[13,487,211,595],[235,486,432,595],[455,486,654,595],[678,487,876,595],[900,487,1100,595],[14,616,105,724],[130,615,213,724],[237,615,320,724],[348,615,436,724],[458,616,540,724],[568,616,651,724],[678,616,764,724],[790,616,877,724],[901,616,988,724],[1016,616,1100,724],[14,745,105,838],[130,745,213,838],[237,745,325,839],[349,746,437,838],[459,745,545,838],[570,745,653,838],[678,745,765,838],[792,745,876,838],[902,744,991,838],[1017,745,1100,838],[14,856,207,1015],[233,854,417,1012],[441,853,609,1015],[631,854,841,1014],[863,851,1070,1015],[1089,853,1301,1010],[1320,854,1525,1015],[1123,11,1525,407],[1122,427,1529,833]],high=[[9,6,440,310],[453,4,1054,310],[1067,10,1528,308],[8,323,560,548],[575,318,957,547],[970,318,1529,547],[9,566,190,762],[211,566,372,757],[396,560,561,762],[586,569,779,755],[799,566,979,761],[1007,570,1180,754],[1207,570,1358,760],[1386,573,1519,759],[8,774,145,941],[176,779,345,942],[369,785,533,935],[558,780,699,931],[721,780,897,931],[917,791,1071,935],[1097,775,1257,933],[1281,784,1400,932],[1431,814,1528,928]];
function unzip(){
 const b=fs.readFileSync(path.join(root,'sprites/itens/Ilhama_Montanhas_10x10.zip'));assert.equal(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),'a97025401c5d7fa7128cf85e9e505c808e435cb5');
 let off=0;const out=new Map();while(off+30<=b.length&&b.readUInt32LE(off)===0x04034b50){
 const flags=b.readUInt16LE(off+6),method=b.readUInt16LE(off+8),packed=b.readUInt32LE(off+18),size=b.readUInt32LE(off+22),nl=b.readUInt16LE(off+26),el=b.readUInt16LE(off+28),start=off+30+nl+el,end=start+packed;
 assert.equal(flags&9,0);assert(end<=b.length&&size<10*1024*1024);const name=b.toString('utf8',off+30,off+30+nl);off=end;assert(name.startsWith(prefix));const n=name.slice(prefix.length);if(!files.includes(n))continue;assert(!out.has(n));const data=method===0?b.subarray(start,end):method===8?zlib.inflateRawSync(b.subarray(start,end),{maxOutputLength:size}):null;assert(data&&data.length===size);out.set(n,data);
 }assert.equal(out.size,4);return out;
}
async function main(){
 fs.mkdirSync(dir,{recursive:true});const zip=unzip(),assets=[],collection='montanhas_10x10',category='Montanhas e Rochas';
 for(const [name,data] of zip)fs.writeFileSync(path.join(dir,'original_'+name),data);
 async function sprite(file,id,label,box,w,depth){
 const source=zip.get(file),meta=await sharp(source).metadata();
 const [l,t,r,b]=box||[0,0,meta.width,meta.height],left=Math.max(0,l-2),top=Math.max(0,t-2),right=Math.min(meta.width,r+2),bottom=Math.min(meta.height,b+2),width=right-left,height=bottom-top;
 const {data,info}=await sharp(source).extract({left,top,width,height}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let visible=0;for(let j=3;j<data.length;j+=4){if(data[j]<32){data[j-3]=data[j-2]=data[j-1]=data[j]=0;}else if(data[j]>100)visible++;}
 assert(visible>width*height*.20,id+' sem pixels úteis');
 const out=path.join(dir,id+'.png');await sharp(data,{raw:{width,height,channels:4}}).png().toFile(out);
 const image='/assets/ilhama-expansao/'+collection+'/'+id+'.png',h=Number((w*height/width).toFixed(4));
 assets.push({id,label,collection,category,kind:'object',image,pixelSize:[width,height],sourceRect:[left,top,width,height],w,h,solid:true,footprintDepth:depth,reviewInGame:true});
 }
 await sprite(files[0],'exp_montanha10_plataforma','Plataforma rochosa · 10 × 10 SQMs',null,10,10);
 for(let i=0;i<tops.length;i++){const w=i>=47?10:i<20?4:i<40?2:4;await sprite(files[1],'exp_montanha10_topo_'+String(i+1).padStart(2,'0'),'Topo de montanha '+String(i+1).padStart(2,'0')+(i>=47?' · 10 × 10 SQMs':''),tops[i],w,i>=47?10:w);}
 for(let i=0;i<high.length;i++){const w=i<6?Math.max(5,Math.round((high[i][2]-high[i][0])/70)):i<14?3:2;await sprite(files[2],'exp_montanha10_rocha_'+String(i+1).padStart(2,'0'),'Rocha alta '+String(i+1).padStart(2,'0'),high[i],w,i<6?3:2);}
 await sprite(files[3],'exp_montanha10_macico','Montanha contínua inacessível · 10 × 10 SQMs',null,10,10);
 assert.equal(assets.length,74);assert.equal(new Set(assets.map(a=>a.id)).size,74);
 const catalog=path.join(root,'public/ilhama-expansao-catalogo.js');let js=fs.readFileSync(catalog,'utf8');const before='const assets=Object.freeze(';assert(js.includes(before));js=js.replace(before,'manifest.assets.push(...'+JSON.stringify(assets)+');\n'+before);
 const obj='expansion:true,...(e.direction?';assert(js.includes(obj));js=js.replace(obj,'expansion:true,...(e.footprintDepth?{footprintDepth:e.footprintDepth}:{}),...(e.direction?');
 const old='return draw(g,o.id,x+cell/2-w/2,y+cell*tilt-h,w,h,now);';assert(js.includes(old));js=js.replace(old,'return draw(g,o.id,e.footprintDepth?x-Math.floor((Math.round(e.w)-1)/2)*cell:x+cell/2-w/2,y+cell*tilt-h,w,h,now);');
 fs.writeFileSync(catalog,js);const E=require(catalog);assert.equal(Object.keys(E.assets).length,591);for(const a of Object.values(E.assets)){for(const url of [a.image,...(a.animation?.frames||[])])assert(fs.existsSync(path.join(root,'public',url)),'Arquivo ausente: '+url);}
 console.log('Montanhas: 4 folhas originais, 74 sprites, catálogo total de 591 itens; arquivos e quadros existentes: OK.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
