"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {patch,parse,validWorld}=require("./native-world.js");
const native="function onGameStart()\n    show()\nend\nfunction onGameEnd()\n    hide()\nend";
const world={player:{x:100,y:200,z:7,id:123},tiles:[{x:100,y:200,stack:[{kind:"item",id:4526},{kind:"creature",id:123,self:true,direction:2,health:100,outfit:{type:128}}]}]};
test("native lifecycle is preserved and injected only once",()=>{
  const p=patch(native);
  assert.match(p,/function onGameStart\(\)\n    ilhamaStartWorld\(\)\n    show\(\)/);
  assert.match(p,/function onGameEnd\(\)\n    ilhamaStopWorld\(\)\n    hide\(\)/);
  assert.match(p,/g_map.getTile/);
  assert.match(p,/thing:getOutfit\(\)/);
  assert.equal(patch(p),p);
  assert.throws(()=>patch("missing hooks"),/incompatible/);
});
test("read real native snapshot contract without inventing objects",()=>{
  assert.equal(validWorld(world),true);
  const msg={kind:"world",seq:1,world};
  assert.deepEqual(parse("[ILHAMA-WORLD-V1] "+JSON.stringify(msg)),msg);
  assert.equal(parse("[ILHAMA-WORLD-V1] invalid"),null);
  assert.equal(parse("[ILHAMA-WORLD-V1] "+JSON.stringify({...msg,world:{...world,tiles:[{x:200,y:200,stack:[]}]}})),null);
  assert.deepEqual(parse('[ILHAMA-WORLD-V1] {"kind":"offline"}'),{kind:"offline"});
});
test("empty native viewport remains empty instead of generating fake tiles",()=>{
  const empty={...world,tiles:[]};
  assert.equal(validWorld(empty),true);
  assert.deepEqual(parse("[ILHAMA-WORLD-V1] "+JSON.stringify({kind:"world",seq:2,world:empty})).world.tiles,[]);
});
