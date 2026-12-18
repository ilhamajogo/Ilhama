'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const archives=[
['Ilhama_Expansao_Cidade_Parte_01.zip','3a547bef6c42d862a2f1ccfcd3224bf81ff91be0'],
['sprites/itens/Ilhama_Expansao_Cidade_Parte_02.zip','c8c42aa1dea4197aaedfc153e4a901f133433aa1'],
['sprites/itens/Ilhama_Expansao_Cidade_Parte_03.zip','a594d97607baf6a7e60a4edd5d0c526f7141008a']];
const prefix='Ilhama_Expansao_Cidade/';
const allowed=/^(?:public\/assets\/ilhama-expansao\/[a-z0-9_/-]+\.(?:png|json)|public\/ilhama-expansao-(?:catalogo\.js|preview\.html)|tools\/validar-expansao\.cjs)$/;
const seen=new Set();let bytes=0;
for(const [name,sha] of archives){
 const b=fs.readFileSync(path.join(root,name));assert.equal(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,'ZIP alterado: '+name);
 let off=0;
 while(off+30<=b.length&&b.readUInt32LE(off)===0x04034b50){
 const flags=b.readUInt16LE(off+6),method=b.readUInt16LE(off+8),packed=b.readUInt32LE(off+18),size=b.readUInt32LE(off+22),nl=b.readUInt16LE(off+26),el=b.readUInt16LE(off+28);
 assert.equal(flags&9,0,'ZIP não suportado');const start=off+30+nl+el,end=start+packed;assert(end<=b.length);const raw=b.toString('utf8',off+30,off+30+nl);off=end;
 assert(raw.startsWith(prefix));const rel=raw.slice(prefix.length);if(!allowed.test(rel))continue;assert(!seen.has(rel)&&!rel.split('/').includes('..'));seen.add(rel);bytes+=size;assert(bytes<100*1024*1024);
 const data=method===0?b.subarray(start,end):method===8?zlib.inflateRawSync(b.subarray(start,end),{maxOutputLength:size}):null;assert(data&&data.length===size);
 const file=path.join(root,rel);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,data);
 }
}
assert.equal(seen.size,547,'Quantidade inesperada de arquivos');
require(path.join(root,'tools/validar-expansao.cjs'));
