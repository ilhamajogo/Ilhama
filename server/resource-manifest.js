'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const supported=/\.(?:webp|png|jpe?g|gif|svg|avif|mp3|ogg|wav|m4a|woff2?|json|js)$/i;
const excluded=/^(?:backup(?:s)?|archive(?:s)?|draft(?:s)?|rascunho(?:s)?|\.git)$/i;
const sha=data=>crypto.createHash('sha256').update(data).digest('hex');
function build(root){
 const entries=[];
 function visit(dir){for(const ent of fs.readdirSync(dir,{withFileTypes:true})){if(excluded.test(ent.name)||ent.name==='ilhama-expansao')continue;const absolute=path.join(dir,ent.name);const relative=path.relative(root,absolute).split(path.sep).join('/');if(relative==='assets/humanos-corrigidos'||relative==='assets/characters-v3/hq')continue;if(ent.isDirectory()){visit(absolute);continue;}if(!ent.isFile()||!supported.test(ent.name))continue;const rel=path.relative(root,absolute).split(path.sep).map(encodeURIComponent).join('/');const content=fs.readFileSync(absolute);entries.push({url:'/'+rel,bytes:content.length,hash:sha(content)});}}
 const assets=path.join(root,'assets');if(fs.existsSync(assets))visit(assets);
 entries.sort((a,b)=>a.url.localeCompare(b.url));return {version:sha(JSON.stringify(entries)),total:entries.reduce((n,e)=>n+e.bytes,0),entries};
}
function create(root){let result;return ()=>result??=build(root);}
module.exports={build,create};
