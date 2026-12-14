'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),pub=path.join(root,'public'),read=p=>fs.readFileSync(path.join(pub,p),'utf8');
test('no legacy player art remains in the active tree or browser render paths',()=>{
 for(const p of ['Ilhama_Biblioteca_Completa_GitHub.zip','server/sprite-pack-idle.js','public/assets/characters-v020','public/assets/characters-v3/diagonal','public/assets/characters-v3/collection','public/assets/characters-v3/hq/male-base.webp','public/assets/characters-v3/hq/female-base.webp','public/collection-characters.js','public/assets/packs/pack-7.json','public/assets/packs/pack-8.json','public/assets/packs/pack-9.json'])assert.equal(fs.existsSync(path.join(root,p)),false,p);
 for(const p of ['hd.js','idle-v1.js','new-characters.js','characters-v020.js','diagonal-body.js','game.js','grande-preview.js','index.html','grande-ilhama.html','studio-articulacoes.js'])assert.doesNotMatch(read(p),/assets\/characters-v020\/|assets\/characters-v3\/(diagonal|collection)\/|humanos-base\/v1\/|pics\.get\('human\/|P\.draw\(ctx,x,y,CELL/);
 const h=JSON.parse(read('assets/characters-v3/hq/manifest.json'));for(const b of ['male','female'])assert.ok(h[b].hair&&!h[b].base);
 assert.ok(read('idle-v1.js').includes('/assets/humanos-corrigidos/'));
 for(const [body,count] of [['humanoM',144],['humanoF',144]]){const dir=path.join(pub,'assets/humanos-corrigidos',body),walk=p=>fs.readdirSync(p,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(path.join(p,x.name)):[path.join(p,x.name)]);const all=walk(dir).filter(p=>/\.(webp|png)$/.test(p));assert.equal(all.length,count);assert.equal(all.filter(p=>p.includes(path.sep+'mount'+path.sep)).length,8);assert.equal(all.filter(p=>p.includes(path.sep+'parado'+path.sep)).length,8);}
});
