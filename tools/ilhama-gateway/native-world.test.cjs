"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {patch,parse,validWorld,createSpriteAssembler,orderedStack,spriteRect}=require("./native-world.js");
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

test("native appearance decoder is used, with bounded exports and no guessed variants",()=>{
  const p=patch(native);
  assert.match(p,/g_things.getThingType\(thing:getId\(\), 0\)/);
  assert.match(p,/g_spriteAppearances.saveSpriteToFile\(id, path\)/);
  assert.match(p,/typeInfo:isStackable\(\)/);
  assert.match(p,/ilhamaCreatureSprite/);
  assert.match(p,/attempted >= 2/);
  assert.match(p,/ilhamaSpriteCount >= 256/);
});
test("bounded chunk reassembly uses actual PNG bytes and rejects invalid headers",()=>{
  const png=Buffer.from("89504e470d0a1a0a0000000d4948445200000020000000200806000000","hex");
  const a=createSpriteAssembler();
  const first={kind:"sprite",id:5,part:1,total:2,hex:png.subarray(0,10).toString("hex")};
  const second={...first,part:2,hex:png.subarray(10).toString("hex")};
  assert.deepEqual(parse("[ILHAMA-WORLD-V1] "+JSON.stringify(first)),first);
  assert.equal(a.push(second),null);
  assert.deepEqual(Buffer.from(a.push(first).bytes),png);
  assert.equal(a.push(first),null);
  assert.equal(parse("[ILHAMA-WORLD-V1] "+JSON.stringify({...first,hex:"gg"})),null);
  a.reset();
  assert.equal(a.push({...first,total:1,hex:"00".repeat(24)}),null);
});

test("native stack order preserves ground, common reverse, creatures and top objects",()=>{
  const objects=[{id:1,kind:"item",order:"ground"},{id:2,kind:"item",order:"top"},{id:3,kind:"item",order:"common"},{id:4,kind:"creature"},{id:5,kind:"item",order:"common"},{id:6,kind:"item",order:"bottom"}];
  assert.deepEqual(orderedStack(objects).map(x=>x.id),[1,6,5,3,4,2]);
});
test("large native sprite is anchored at lower right with native displacement",()=>{
  assert.deepEqual(spriteRect(60,60,64,64),[0,0,120,120]);
  assert.deepEqual(spriteRect(60,60,32,32,8,16,32),[52,44,32,32]);
});
test("visual layers require valid sprite IDs and offsets",()=>{
  const tile=world.tiles[0];
  const make=v=>({...world,tiles:[{...tile,stack:[{kind:"item",id:5,order:"ground",visual:v}]}]});
  assert.equal(validWorld(make({frames:[10,11],dx:0,dy:8})),true);
  assert.equal(validWorld(make({frames:[0],dx:0,dy:0})),false);
  assert.equal(validWorld(make({frames:[1],dx:99999,dy:0})),false);
});
