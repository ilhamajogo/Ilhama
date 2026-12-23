import {mkdir,copyFile,rm,cp,writeFile,readFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url),out=new URL('dist-preview/',root);
await rm(out,{recursive:true,force:true});
await mkdir(new URL('modules/',out),{recursive:true});
for(const f of ['index.html','style.css','app.js'])await copyFile(new URL('preview/'+f,root),new URL(f,out));
for(const f of ['web-preview.js','adventures.js','stamina.js','hunt-analyzer.js','inventory.js','hotkeys.js','visual-catalog.js','map-preview.js','community-art.js','otsp.js','otsp-renderer.js','town-visual.js'])await copyFile(new URL('server/'+f,root),new URL('modules/'+f,out));
await copyFile(new URL('engine/runtime/world-layout.json',root),new URL('world-layout.json',out));
await cp(new URL('preview/assets/',root),new URL('assets/',out),{recursive:true});
await copyFile(new URL('preview/visual-catalog.json',root),new URL('visual-catalog.json',out));
await copyFile(new URL('90d31c60-fe96-11f1-b874-7b151f5ce02b.png',root),new URL('vorvik-logo.png',out));
// The user's ZIP has exactly these Git blob hashes; pin and verify the upstream copies.
const {createHash}=await import('node:crypto');
const {parseDat,spriteReader,visualIds}=await import('../server/otsp.js');
const source='https://raw.githubusercontent.com/peonso/opentibia_sprite_pack/ae88e1828671b349e729dd21177dde15ea41e123/client_files/';
const packed={};
for(const [name,size,sha] of [['otsp.dat',86625,'5d191e1c11b7a955dccc48c681b70a9e2b68239f'],['otsp.spr',9280502,'38f6d9ecaaf7a2c3d8a0f9becf13fc979e508676']]){
 let data;try{data=await readFile(new URL('preview/assets/community/'+name,root));}catch{const r=await fetch(source+name,{signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('Asset download: '+name+' '+r.status);data=Buffer.from(await r.arrayBuffer());}
 if(data.length!==size||createHash('sha1').update('blob '+size+String.fromCharCode(0)).update(data).digest('hex')!==sha)throw Error('Asset mismatch: '+name);
 packed[name]=data;await writeFile(new URL('assets/community/'+name,out),data);
}
const reader=spriteReader(packed['otsp.spr']),catalog=parseDat(packed['otsp.dat'],reader.count);
if(catalog.defs.size!==2783)throw Error('Unexpected asset count');for(let i=1;i<=reader.count;i++)reader.rgba(i);
for(const [group,entries] of Object.entries(visualIds)){
 const category=group==='outfits'||group==='monsters'?'outfit':'item';
 for(const value of Object.values(entries).flat())if(!catalog.defs.has(category+':'+value))throw Error('Missing mapped visual: '+category+':'+value);
}
console.log('Verified '+reader.count+' sprites and '+catalog.defs.size+' DAT definitions.');
console.log('Built isolated static VorviK preview.');
