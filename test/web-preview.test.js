import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPreview} from '../server/web-preview.js';
const layout=JSON.parse(readFileSync(new URL('../engine/runtime/world-layout.json',import.meta.url),'utf8'));
test('preview connects existing modules and returns to city',()=>{
 const p=createPreview(layout);
 p.start('floresta',0);
 for(let t=1000;t<=7000;t+=1000)p.tick(t);
 let s=p.snapshot();
 assert.equal(s.analyzer.kills,1);assert.equal(s.xp,20);assert.equal(s.inventory.bag[0].item,'leaf');assert.equal(s.stamina.remainingMs,43200000-7000);
 p.dispatch(7000);assert.equal(p.snapshot().inventory.gold,53);
 p.stop(8000);assert.equal(p.snapshot().adventure.phase,'city');assert.equal(p.snapshot().analyzer.closed,true);
 p.trade('buy',8000);assert.equal(p.snapshot().inventory.gold,48);
});
test('preview sessions are independent and city cannot dispatch',()=>{
 const a=createPreview(layout),b=createPreview(layout);
 a.start('ruinas',0);assert.equal(b.snapshot().adventure.phase,'city');assert.throws(()=>b.dispatch(0));
});
