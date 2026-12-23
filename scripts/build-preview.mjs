import {mkdir,copyFile,rm} from 'node:fs/promises';
const root=new URL('../',import.meta.url),out=new URL('dist-preview/',root);
await rm(out,{recursive:true,force:true});
await mkdir(new URL('modules/',out),{recursive:true});
for(const f of ['index.html','style.css','app.js'])await copyFile(new URL('preview/'+f,root),new URL(f,out));
for(const f of ['web-preview.js','adventures.js','stamina.js','hunt-analyzer.js','inventory.js','hotkeys.js'])await copyFile(new URL('server/'+f,root),new URL('modules/'+f,out));
await copyFile(new URL('engine/runtime/world-layout.json',root),new URL('world-layout.json',out));
console.log('Built isolated static Ilhama preview.');
