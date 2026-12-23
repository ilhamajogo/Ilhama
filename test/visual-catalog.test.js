import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateVisualCatalog,frameRect} from '../server/visual-catalog.js';
const data=JSON.parse(readFileSync(new URL('../preview/visual-catalog.json',import.meta.url),'utf8'));
test('visual ids unique and dimensions match original asset sheets',()=>{
 const m=validateVisualCatalog(data);
 for(const a of m.values()){
  const svg=readFileSync(new URL('../preview/'+a.src,import.meta.url),'utf8');
  assert.ok(svg.includes('width="'+a.frames*32+'" height="'+a.rows*32+'"'));
 }
 assert.equal(m.get('item-fireblade').category,'item');
});
test('frame rectangle selects column and direction independently',()=>{
 const a=validateVisualCatalog(data).get('outfit-knight');
 assert.deepEqual(frameRect(a,1,3),{sx:32,sy:96,sw:32,sh:32});
});
test('visual metadata rejects gameplay attributes, external urls and duplicate ids',()=>{
 for(const change of [{attack:35},{src:'https://example.com/a.png'}]){
  const copy=JSON.parse(JSON.stringify(data));Object.assign(copy.assets[0],change);assert.throws(()=>validateVisualCatalog(copy));
 }
 const duplicate=JSON.parse(JSON.stringify(data));duplicate.assets.push(duplicate.assets[0]);assert.throws(()=>validateVisualCatalog(duplicate));
});
