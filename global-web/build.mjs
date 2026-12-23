import {mkdir,copyFile,readFile,writeFile,rm} from 'node:fs/promises';
import {inflateSync} from 'node:zlib';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url),out=new URL('dist-global/',root);
await rm(out,{recursive:true,force:true});await mkdir(new URL('assets/community/',out),{recursive:true});await mkdir(new URL('modules/',out),{recursive:true});
for(const file of ['index.html','style.css','app.js','world.js','zip.js'])await copyFile(new URL(file,import.meta.url),new URL(file,out));
for(const file of ['otsp.js','otsp-renderer.js'])await copyFile(new URL('resources/'+file,import.meta.url),new URL('modules/'+file,out));
for(const file of ['AUTHORS.md','LICENSE.txt'])await copyFile(new URL('resources/'+file,import.meta.url),new URL('assets/community/'+file,out));
const data=Buffer.from((await readFile(new URL('port-hope.b64',import.meta.url),'utf8')).trim(),'base64');
assert.equal(createHash('sha256').update(data).digest('hex'),'01607825ef0870772d269c228ba127c51726e98a53c099a76f05e04d06c47c92');
const sample=JSON.parse(inflateSync(data));assert.equal(sample.size,49);assert.equal(sample.rows.length,49);assert.equal(sample.spawns.length,4);
const {sampleWorld,walkable}=await import('./world.js');const world=sampleWorld(sample);assert.equal(world.towns.length,1);assert.ok(walkable(world,...world.towns[0].slice(2)));let n=0;for(let y=0;y<49;y++)for(let x=0;x<49;x++)if(walkable(world,sample.origin[0]+x,sample.origin[1]+y,sample.origin[2]))n++;assert.equal(n,1924);
await writeFile(new URL('sample.json',out),JSON.stringify(sample));
const source='https://raw.githubusercontent.com/peonso/opentibia_sprite_pack/ae88e1828671b349e729dd21177dde15ea41e123/client_files/';
for(const [name,size,sha] of [['otsp.dat',86625,'5d191e1c11b7a955dccc48c681b70a9e2b68239f'],['otsp.spr',9280502,'38f6d9ecaaf7a2c3d8a0f9becf13fc979e508676']]){
 const r=await fetch(source+name,{signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('Sprite download '+name);
 const b=Buffer.from(await r.arrayBuffer());assert.equal(b.length,size);assert.equal(createHash('sha1').update('blob '+size+String.fromCharCode(0)).update(b).digest('hex'),sha);await writeFile(new URL('assets/community/'+name,out),b);
}
for(const name of ['sql-wasm.js','sql-wasm.wasm'])await copyFile(new URL('global-web/node_modules/sql.js/dist/'+name,root),new URL(name,out));
console.log('Global preview: exact imported 49x49 Port Hope sample, 1924 walkable tiles, 4 spawns, verified licensed sprite pack and local full ZIP import.');
