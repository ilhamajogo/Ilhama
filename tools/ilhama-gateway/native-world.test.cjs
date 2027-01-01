"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {patch,parse,validWorld,createSpriteAssembler,orderedStack,spriteRect,tintPixels}=require("./native-world.js");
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

test("outfit masks multiply the exact native palette without replacing transparency",()=>{
  const base=new Uint8ClampedArray([200,100,50,255, 200,100,50,255, 200,100,50,255, 200,100,50,255, 200,100,50,255, 9,8,7,0]);
  const mask=new Uint8ClampedArray([255,255,0,255,255,0,0,255,0,255,0,255,0,0,255,255,255,0,0,128,255,0,0,255]);
  const colors=[[255,128,0],[0,255,255],[128,0,255],[255,255,128]];
  assert.deepEqual([...tintPixels(base,mask,colors)],[200,50,0,255,0,100,50,255,100,0,50,255,200,100,25,255,200,100,50,255,9,8,7,0]);
  assert.throws(()=>tintPixels(base,new Uint8Array(4),colors),/dimensions/);
});
test("mounted and colored visuals validate each layer and reject invalid palettes",()=>{
  const tile=world.tiles[0],c=tile.stack[1];
  const make=visual=>({...world,tiles:[{...tile,stack:[{...c,visual}]}]});
  const part={frames:[1,2],dx:4,dy:8,palette:[[255,0,0],[0,255,0],[0,0,255],[255,255,0]]};
  assert.equal(validWorld(make({parts:[{frames:[3],dx:8,dy:16},part],pose:"stationary-phase0"})),true);
  assert.equal(validWorld(make({...part,palette:[[300,0,0]]})),false);
  assert.equal(validWorld(make({parts:[part],pose:"invented"})),false);
  assert.match(patch(native),/getOutfitColor\(outfit\[key\] or 0\)/);
});

test("native moving visual accepts exact offsets and phase marker",()=>{
  const tile=world.tiles[0],c=tile.stack[1];
  const part={frames:[8],dx:0,dy:0};
  const visual={pose:"native-phase",parts:[part],ox:-12,oy:4};
  const make=v=>({...world,player:{...world.player,ox:-10,oy:0},tiles:[{...tile,stack:[{...c,x:100,y:200,visual:v}]}]});
  assert.equal(validWorld(make(visual)),true);
  assert.equal(validWorld(make({...visual,ox:600})),false);
});

test("native effect order and missile state are validated",()=>{
  const part={frames:[80],dx:0,dy:0};
  const effect={kind:"effect",id:5,visual:part};
  const tile=world.tiles[0];
  const w={...world,tiles:[{...tile,stack:[{kind:"item",id:2,order:"top"},effect,...tile.stack]}],
    missiles:[{id:9,x:100,y:200,ox:40.5,oy:-16,visual:part}]};
  assert.equal(validWorld(w),true);
  assert.deepEqual(orderedStack(w.tiles[0].stack).map(x=>x.kind),["item","creature","effect","item"]);
  assert.equal(validWorld({...w,missiles:[{...w.missiles[0],ox:99999}]}),false);
  assert.equal(validWorld({...w,tiles:[{...tile,stack:[{kind:"effect",id:1}]}]}),false);
});

test("native numeric combat texts preserve exact value, color and visibility",()=>{
  const txt={x:100,y:200,text:"+42",color:[0,255,0],ox:24,oy:-12,alpha:0.75};
  assert.equal(validWorld({...world,texts:[txt]}),true);
  assert.equal(validWorld({...world,texts:[{...txt,text:"invalid"}]}),false);
  assert.equal(validWorld({...world,texts:[{...txt,alpha:1.2}]}),false);
  assert.equal(validWorld({...world,texts:[{...txt,x:999}]}),false);
  assert.equal(validWorld({...world,texts:[{...txt,color:[0,256,0]}]}),false);
});

test("compact interface activates after native show and keeps the recovery path unmodified",()=>{
  const source="function onGameStart()\n    show()\n    updateSidePanelButtons()\n    applyMobileMargins()\nend\nfunction onGameEnd()\n    hide()\nend\nfunction updateStretchShrink()\nend\nfunction setupViewMode(mode)\nend";
  const compact=patch(source,true);
  assert.match(compact,/scheduleEvent\(ilhamaEnterCompact, 350\)/);
  assert.match(compact,/gameMapPanel:fill\('parent'\)/);
  assert.match(compact,/function setupViewMode\(mode\)\n    if ilhamaCompactActive/);
  assert.match(compact,/gameBottomActionPanel:addAnchor\(AnchorBottom,'ilhamaChatStrip',AnchorTop\)/);
  assert.doesNotMatch(patch(source,false),/ILHAMA_COMPACT_UI_V1/);
  assert.throws(()=>patch(native,true),/incompatible native source/);
});

test("HUD uses native character data and the bounded map viewport",()=>{
  assert.match(patch("function onGameStart()\n    show()\n    updateSidePanelButtons()\n    applyMobileMargins()\nend\nfunction onGameEnd()\n    hide()\nend\nfunction updateStretchShrink()\nend\nfunction setupViewMode(mode)\nend",true),/player:getTotalMoney\(\)/);
  const {compactLua}=require("./native-world.js");
  assert.match(compactLua,/player:getInventoryItem\(entry.slot\)/);
  assert.match(compactLua,/player:getStamina\(\)/);
  assert.match(compactLua,/setLimitVisibleDimension\(true\)/);
  assert.match(compactLua,/setVisibleDimension\(\{width=15,height=13\}\)/);
  assert.match(compactLua,/gameMapPanel:setMarginTop\(headerHeight\)/);
  assert.match(compactLua,/ilhamaChatStrip/);
});

test("custom sprites and menu preserve native actions",()=>{
  const {compactLua}=require("./native-world.js");
  assert.match(compactLua,/\/images\/ilhama-ui\//);
  assert.match(compactLua,/icon:setImageSource\(file,false\)/);
  assert.match(compactLua,/local cols=portrait and 2 or 3/);
  assert.match(compactLua,/nativeMenu\('game_prey','toggle'\)/);
  assert.match(compactLua,/ilhamaOpenDrawer\('inventory'\)/);
});


test("Firewalker Boots protect only from field-origin fire, preserving inactive and expired variants",()=>{
  const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
  const source=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8");
  const assets=fs.readFileSync(path.join(__dirname,"central-assets.js"),"utf8");
  const rows=JSON.parse(assets.split("/* VORVIK_DATA_TIMED_GEAR_BEGIN\n")[1].split("\nVORVIK_DATA_TIMED_GEAR_END */")[0]);
  const row=rows.find(r=>r.inactive===9019&&r.active===9018);
  const gear={9018:row.activeGear,9019:row.inactiveGear,9020:row.decayGear};
  const fn=source.split("\n").find(l=>l.trimStart().startsWith("function nativeFieldDamage("));
  const apply=vm.runInNewContext("("+fn.trim()+")",{gear});
  assert.equal(row.ms,3600000);assert.equal(row.decayTo,9020);
  assert.equal(apply({equipment:{feet:9018}},100,"FIREDAMAGE"),10);
  assert.equal(apply({equipment:{feet:9019}},100,"FIREDAMAGE"),100);
  assert.equal(apply({equipment:{feet:9020}},100,"FIREDAMAGE"),100);
  assert.equal(apply({equipment:{}},100,"FIREDAMAGE"),100);
  assert.equal(apply({equipment:{feet:9018}},100,"ENERGYDAMAGE"),100);
  assert.equal(apply({equipment:{feet:9018}},0,"FIREDAMAGE"),0);
  assert.ok(source.includes("tickFields(now,{hit:(p,amount,at,element)=>absorbHit(p,nativeFieldDamage(p,amount,element),at,element)"));
  assert.equal(source.match(/nativeFieldDamage\(/g).length,2);
});


test("Stag Legs preserve native Fierce Berserk critical extra damage without changing critical chance or other spells",()=>{
  const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
  const source=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8");
  const assets=fs.readFileSync(path.join(__dirname,"central-assets.js"),"utf8");
  const rows=JSON.parse(assets.split("/* VORVIK_DATA_PASSIVE_GEAR_BEGIN\n")[1].split("\nVORVIK_DATA_PASSIVE_GEAR_END */")[0]);
  const [,g]=rows.find(r=>r[0]===52351);assert.equal(g.level,350);assert.deepEqual(g.voc,["Knight","Elite Knight"]);
  assert.deepEqual(g.augments,[{spell:"fierce berserk",type:"criticalextradamage",value:1000}]);
  assert.equal(g.pendingAugments,undefined);
  const line=name=>source.split("\n").find(l=>l.trimStart().startsWith("function "+name+"(")).trim();
  let chance=1000,baseDamage=5000,random=0;
  const ctx={gear:{52351:g},equipmentBonus:(_p,key)=>key==="criticalhitchance"?chance:baseDamage,rng:()=>random};
  const f=vm.runInNewContext("("+line("nativeSpellAugments")+")",ctx),crit=vm.runInNewContext("("+line("equipmentCritical")+")",ctx);
  const p={equipment:{legs:52351}},a=f(p,{name:"Fierce Berserk"});
  assert.equal(a.criticalextradamage,1000);assert.equal(crit(p,a),11.5);
  assert.equal(crit(p,f(p,{name:"Berserk"})),1.5);assert.equal(crit(p,f({equipment:{}},{name:"Fierce Berserk"})),1.5);
  random=0.11;assert.equal(crit(p,a),1);chance=0;random=0;assert.equal(crit(p,a),1);
});


test("native gem restoration is atomic, preserves identity and handles timed equipment",()=>{
  const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
  const source=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8");
  const line=name=>source.split("\n").find(l=>l.trimStart().startsWith("function "+name+"(")).trim();
  const uid="00000000-0000-0000-0000-000000000001",fresh="00000000-0000-0000-0000-000000000002";
  const ctx=vm.createContext({gear:{9020:{slot:"feet"},9019:{slot:"feet",name:"firewalker boots"},3229:{slot:"head"},3230:{slot:"head",name:"full helmet of the ancients",decayMs:1800000}},crypto:{randomUUID:()=>fresh},clock:()=>10000,vorvikExcludedEquipment:new Set(),storageLimit:()=>20});
  for(const name of ["emptyPieceLedger","validPieceUid","clonePieceLedger","takePieceUids","putPieceUids","capacityFits","addStored","rechargeGear"])vm.runInContext(line(name),ctx);
  const apply=ctx.rechargeGear,player=()=>({characterId:1,hp:100,bag:{676:1},loot:{9020:1},itemSerials:{equipped:{},bag:{},backpack:{9020:[uid]},personal:{},ammo:[]}});
  let p=player();assert.equal(apply(p,9020,"backpack"),true);assert.equal(p.loot[9019],1);assert.equal(p.loot[9020],undefined);assert.equal(p.bag[676],undefined);assert.equal(p.itemSerials.backpack[9019][0],uid);
  p=player();p.bag={};const before=JSON.stringify(p.loot);assert.equal(apply(p,9020,"backpack"),false);assert.equal(JSON.stringify(p.loot),before);
  p=player();p.questTrial=true;assert.equal(apply(p,9020,"backpack"),false);assert.equal(p.bag[676],1);
  p=player();p.loot={3229:1,3030:1};p.itemSerials.backpack={3229:[uid]};assert.equal(apply(p,3229,"backpack"),true);assert.equal(p.loot[3230],1);assert.equal(p.loot[3030],undefined);assert.equal(p.itemSerials.backpack[3230][0],uid+"~t1810000");
  p=player();p.loot[9020]=2;for(let i=1;i<=19;i++)p.loot[10000+i]=1;assert.equal(apply(p,9020,"backpack"),false);assert.equal(p.loot[9020],2);assert.equal(p.bag[676],1);
  assert.equal(apply(player(),9019,"backpack"),false);assert.equal(apply(player(),9020,"personal"),false);
});


test("twelve native Basic and Intricate protection imbuements reduce only the matching element",()=>{
  const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
  const source=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),native=fs.readFileSync(path.join(__dirname,"native-world.js"),"utf8");
  const imbuementReference=JSON.parse(native.split("/* VORVIK_DATA_IMBUEMENTS_BEGIN\n")[1].split("\nVORVIK_DATA_IMBUEMENTS_END */")[0]);
  const line=name=>source.split("\n").find(l=>l.trimStart().startsWith("function "+name+"(")).trim();
  const ctx=vm.createContext({imbuementReference,gear:{},nativeEquipmentBonuses:{},originalAmuletCharges:()=>0});
  for(const name of ["imbuementSkillKeys","imbuementProtectionTypes"])vm.runInContext(source.split("\n").find(l=>l.trimStart().startsWith("const "+name+"=")).trim(),ctx);
  for(const name of ["supportedImbuement","activePieceEffects","imbuementProtectionFactor","equipmentResistance"])vm.runInContext(line(name),ctx);
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10, a+" != "+b);
  const rows=imbuementReference.recipes.filter(r=>!r.questStorage&&r.effects[0]?.type==="reduction");assert.equal(rows.length,12);
  for(const r of rows){const id=Number(Object.keys(imbuementReference.compatibility).find(id=>imbuementReference.compatibility[id].types[r.category]>=r.tier));assert.ok(id);ctx.gear[id]={};const effect=r.effects[0],element=effect.combat.toUpperCase()+"DAMAGE",p={equipment:{body:id},itemSerials:{equipped:{body:{id,uid:"piece"}}},itemImbuements:{piece:[{recipeId:r.id,remainingMs:1000}]}};
    assert.equal(ctx.supportedImbuement(r),true);near(ctx.equipmentResistance(p,element),1-effect.value/100);near(ctx.equipmentResistance(p,"PHYSICALDAMAGE"),1);p.itemImbuements.piece[0].remainingMs=0;near(ctx.equipmentResistance(p,element),1);p.itemImbuements.piece[0].remainingMs=1000;delete p.equipment.body;near(ctx.equipmentResistance(p,element),1);}
  const r=rows.find(r=>r.id===32),id=Number(Object.keys(imbuementReference.compatibility).find(id=>imbuementReference.compatibility[id].types[r.category]>=r.tier));ctx.gear[id]={};ctx.nativeEquipmentBonuses[id]={absorbpercentfire:10};const p={equipment:{body:id,head:id},itemSerials:{equipped:{body:{id,uid:"one"},head:{id,uid:"two"}}},itemImbuements:{one:[{recipeId:32,remainingMs:1000}],two:[{recipeId:32,remainingMs:1000}]}};near(ctx.equipmentResistance(p,"FIREDAMAGE"),.92*.9*.92*.9);
  assert.equal(ctx.supportedImbuement(imbuementReference.recipes.find(r=>r.id===33)),false);
});


test("native elemental weapon imbuements convert physical damage rather than increasing base attack",()=>{
  const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
  const source=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),native=fs.readFileSync(path.join(__dirname,"native-world.js"),"utf8");
  const imbuementReference=JSON.parse(native.split("/* VORVIK_DATA_IMBUEMENTS_BEGIN\n")[1].split("\nVORVIK_DATA_IMBUEMENTS_END */")[0]);
  const line=name=>source.split("\n").find(l=>l.trimStart().startsWith("function "+name+"(")).trim();
  const ctx=vm.createContext({imbuementReference,gear:{3264:{attack:14}}});
  for(const name of ["imbuementSkillKeys","imbuementProtectionTypes"])vm.runInContext(source.split("\n").find(l=>l.trimStart().startsWith("const "+name+"=")).trim(),ctx);
  for(const name of ["supportedImbuement","activePieceEffects","imbuementDamageConversion","convertedPhysicalDamage","weaponDamageSplit","projectileDamage"])vm.runInContext(line(name),ctx);
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+" != "+b);const rows=imbuementReference.recipes.filter(r=>!r.questStorage&&r.effects[0]?.type==="damage");assert.equal(rows.length,10);
  for(const r of rows){const e=r.effects[0],element=e.combat.toUpperCase()+"DAMAGE",p={equipment:{weapon:3264},itemSerials:{equipped:{weapon:{id:3264,uid:"piece"}}},itemImbuements:{piece:[{recipeId:r.id,remainingMs:1000}]}},c=ctx.imbuementDamageConversion(p);assert.equal(c.element,element);assert.equal(c.percent,e.value);near(ctx.weaponDamageSplit(100,ctx.gear[3264],0,{},c),100);near(ctx.weaponDamageSplit(100,ctx.gear[3264],0,{PHYSICALDAMAGE:100},c),e.value);near(ctx.weaponDamageSplit(100,ctx.gear[3264],0,{[element]:100},c),100-e.value);near(ctx.projectileDamage(100,{...ctx.gear[3264],projectileArea:{element:"HOLYDAMAGE"}},{armor:0,elements:{[element]:100}},c),100);p.itemImbuements.piece[0].remainingMs=0;assert.equal(ctx.imbuementDamageConversion(p),null);p.itemImbuements.piece[0].remainingMs=1000;delete p.equipment.weapon;assert.equal(ctx.imbuementDamageConversion(p),null);}
  assert.equal(ctx.supportedImbuement(imbuementReference.recipes.find(r=>r.id===3)),false);near(ctx.weaponDamageSplit(100,ctx.gear[3264],20,{},null),90);
});


test("Vibrancy uses native removal chances on repeated PvE paralysis",()=>{
  const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
  const source=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),native=fs.readFileSync(path.join(__dirname,"native-world.js"),"utf8");
  const imbuementReference=JSON.parse(native.split("/* VORVIK_DATA_IMBUEMENTS_BEGIN\n")[1].split("\nVORVIK_DATA_IMBUEMENTS_END */")[0]);
  const line=name=>source.split("\n").find(l=>l.trimStart().startsWith("function "+name+"(")).trim();
  let random=0;const id=813,ctx=vm.createContext({imbuementReference,gear:{[id]:{slot:"feet"}},rng:()=>random});
  for(const name of ["imbuementSkillKeys","imbuementProtectionTypes"])vm.runInContext(source.split("\n").find(l=>l.trimStart().startsWith("const "+name+"=")).trim(),ctx);
  for(const name of ["supportedImbuement","activePieceEffects","imbuementVibrancyChance","refreshQuestSlow"])vm.runInContext(line(name),ctx);
  for(const [recipeId,chance] of [[46,15],[47,25],[48,50]]){const p={equipment:{feet:id},itemSerials:{equipped:{feet:{id,uid:"piece"}}},itemImbuements:{piece:[{recipeId,remainingMs:1000}]}};assert.equal(ctx.imbuementVibrancyChance(p),chance);random=0;assert.equal(ctx.refreshQuestSlow(p,1000,5000,-200),true);assert.equal(p.questSlowUntil,6000);random=(chance-1)/100;assert.equal(ctx.refreshQuestSlow(p,2000,5000,-200),false);assert.equal(p.questSlowUntil,0);assert.equal(p.questSlowAmount,0);ctx.refreshQuestSlow(p,3000,5000,-200);random=chance/100;assert.equal(ctx.refreshQuestSlow(p,4000,5000,-200),true);assert.equal(p.questSlowUntil,9000);p.itemImbuements.piece[0].remainingMs=0;assert.equal(ctx.imbuementVibrancyChance(p),0);random=0;assert.equal(ctx.refreshQuestSlow(p,5000,5000,-200),true);delete p.equipment.feet;assert.equal(ctx.imbuementVibrancyChance(p),0);}
});


test("War Backpack is a native ornamental back-slot item without invented container capacity",()=>{
  const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
  const source=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),assets=fs.readFileSync(path.join(__dirname,"central-assets.js"),"utf8");
  const rows=JSON.parse(assets.split("/* VORVIK_DATA_PASSIVE_GEAR_BEGIN\n")[1].split("\nVORVIK_DATA_PASSIVE_GEAR_END */")[0]);
  const [,g,bonuses]=rows.find(r=>r[0]===21445);assert.equal(g.slot,"back");assert.equal(g.weight,1800);assert.equal(g.ornamental,true);assert.equal(g.containersize,undefined);assert.equal(g.maxtextlen,99);assert.deepEqual(bonuses,{});
  const fn=source.split("\n").find(l=>l.trimStart().startsWith("function storageLimit("));
  const limit=vm.runInNewContext("("+fn.trim()+")",{gear:{21445:g,2853:{containersize:8}}});
  assert.equal(limit({equipment:{back:21445}},"backpack"),limit({equipment:{}},"backpack"));assert.equal(limit({equipment:{back:2853}},"backpack"),8);assert.equal(limit({equipment:{back:21445}},"bag"),15);
});


test("six original writable wearables preserve per-piece inscriptions and UTF-8 limits",()=>{
  const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
  const source=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),assets=fs.readFileSync(path.join(__dirname,"central-assets.js"),"utf8");
  const rows=JSON.parse(assets.split("/* VORVIK_DATA_PASSIVE_GEAR_BEGIN\n")[1].split("\nVORVIK_DATA_PASSIVE_GEAR_END */")[0]),gear=Object.fromEntries(rows.map(([id,g])=>[id,g]));
  const ctx=vm.createContext({gear,Buffer,slots:["head","neck","back"]});for(const name of ["validPieceUid","validEquipmentText","restoreEquipmentTexts","writeEquipmentText"])vm.runInContext(source.split("\n").find(l=>l.trimStart().startsWith("function "+name+"(")).trim(),ctx);
  const uid="00000000-0000-0000-0000-000000000001",other="00000000-0000-0000-0000-000000000002";for(const id of [9215,9216,9217,9221,21445,31268]){const slot=gear[id].slot,limit=gear[id].maxtextlen,p={characterId:1,hp:100,equipment:{[slot]:id},itemSerials:{equipped:{[slot]:{id,uid}},bag:{},backpack:{},personal:{}}};assert.equal(ctx.writeEquipmentText(p,{slot,uid,text:"x".repeat(limit)}),true);assert.equal(p.itemTexts[uid].length,limit);assert.equal(ctx.writeEquipmentText(p,{slot,uid,text:"é".repeat(Math.ceil((limit+1)/2))}),false);assert.equal(ctx.writeEquipmentText(p,{slot,uid:other,text:"fake"}),false);assert.equal(ctx.writeEquipmentText(p,{slot,uid,text:"<b>literal</b>"}),true);delete p.itemSerials.equipped[slot];p.itemSerials.personal[id]=[uid];ctx.restoreEquipmentTexts(p,{[uid]:"<b>literal</b>",[other]:"forged"});assert.equal(p.itemTexts[uid],"<b>literal</b>");assert.equal(p.itemTexts[other],undefined);p.itemSerials.equipped[slot]={id,uid};delete p.itemSerials.personal[id];assert.equal(ctx.writeEquipmentText(p,{slot,uid,text:""}),true);assert.equal(p.itemTexts[uid],undefined);}
});


test("Ring of Ending repair consumes native materials atomically for either outcome",()=>{
 const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");const src=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8");let random=.49;const uid="00000000-0000-0000-0000-000000000001",ctx=vm.createContext({gear:{12737:{slot:"ring"},20182:{slot:"ring"}},rng:()=>random,crypto:{randomUUID:()=>uid},storageLimit:()=>20,vorvikExcludedEquipment:new Set()});for(const name of ["validPieceUid","emptyPieceLedger","clonePieceLedger","takePieceUids","putPieceUids","capacityFits","addStored","mendEndingRing"])vm.runInContext(src.split("\n").find(l=>l.trimStart().startsWith("function "+name+"(")).trim(),ctx);const player=()=>({characterId:1,hp:100,bag:{20208:1},loot:{12737:1},itemSerials:{equipped:{},bag:{},backpack:{12737:[uid]},personal:{},ammo:[]}});let p=player();assert.equal(ctx.mendEndingRing(p,"backpack"),true);assert.equal(p.loot[20182],1);assert.equal(p.loot[12737],undefined);assert.equal(p.bag[20208],undefined);assert.equal(p.itemSerials.backpack[20182][0],uid);random=.5;p=player();assert.equal(ctx.mendEndingRing(p,"backpack"),true);assert.equal(p.loot[20182],undefined);assert.equal(p.loot[12737],undefined);assert.equal(p.bag[20208],undefined);p=player();p.bag={};assert.equal(ctx.mendEndingRing(p,"backpack"),false);assert.equal(p.loot[12737],1);p=player();p.loot[12737]=2;for(let i=0;i<19;i++)p.loot[10000+i]=1;assert.equal(ctx.mendEndingRing(p,"backpack"),false);assert.equal(p.bag[20208],1);assert.equal(p.loot[12737],2);
});


test("native gem enchantment batch creates exactly 1000 charges for 60 original variants",()=>{
 const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");const src=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),lines=src.split("\n"),nativeGemWeaponRecipes={"3271":[660,679,779,794],"3279":[674,693,793,810],"3311":[670,689,789,806],"3317":[665,684,784,801],"3318":[666,685,785,802],"3333":[671,690,790,807],"3342":[669,688,788,805],"7380":[668,687,787,804],"7383":[661,680,780,795],"7384":[662,681,781,796],"7389":[667,686,786,803],"7392":[673,692,792,809],"7402":[664,683,783,798],"7406":[663,682,782,797],"7415":[672,691,791,808]},nativeGemMaterials=[676,675,677,678],gear={};for(const [id,ids] of Object.entries(nativeGemWeaponRecipes)){gear[id]={slot:"weapon"};for(const r of ids)gear[r]={slot:"weapon",name:String(r),nativeGemChargeMax:1000};}const uid="00000000-0000-0000-0000-000000000001",ctx=vm.createContext({gear,nativeGemWeaponRecipes,nativeGemMaterials,crypto:{randomUUID:()=>uid},storageLimit:()=>20,vorvikExcludedEquipment:new Set()});for(const name of ["validPieceUid","emptyPieceLedger","clonePieceLedger","takePieceUids","putPieceUids","capacityFits","addStored","remainingAmuletCharges","enchantGemWeapon","consumeWeaponCharge"])vm.runInContext(lines.find(l=>l.trimStart().startsWith("function "+name+"(")).trim(),ctx);
 for(const [id,ids] of Object.entries(nativeGemWeaponRecipes))for(let i=0;i<4;i++){const material=nativeGemMaterials[i],result=ids[i],p={characterId:1,hp:100,bag:{[material]:1},loot:{[id]:1},itemSerials:{equipped:{},bag:{},backpack:{[id]:[uid]},personal:{},ammo:[]}};assert.equal(ctx.enchantGemWeapon(p,+id,material,"backpack"),true);assert.equal(p.bag[material],undefined);assert.equal(p.loot[id],undefined);assert.equal(p.loot[result],1);assert.equal(p.itemSerials.backpack[result][0],uid+"~1000");p.equipment={weapon:result};p.itemSerials.equipped.weapon={id:result,uid:uid+"~2"};assert.equal(ctx.consumeWeaponCharge(p,gear[result]),true);assert.equal(p.itemSerials.equipped.weapon.uid,uid+"~1");assert.equal(ctx.consumeWeaponCharge(p,gear[result]),true);assert.equal(p.equipment.weapon,undefined);p.equipment.weapon=result;p.itemSerials.equipped.weapon={id:result,uid};assert.equal(ctx.consumeWeaponCharge(p,gear[result]),false);}
 const p={characterId:1,hp:100,bag:{},loot:{3271:1},itemSerials:{equipped:{},bag:{},backpack:{3271:[uid]},personal:{},ammo:[]}};assert.equal(ctx.enchantGemWeapon(p,3271,676,"backpack"),false);assert.equal(p.loot[3271],1);
});


test("all eight native arrow and rainbow shield gem recipes preserve stack quantity and decay",()=>{const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),src=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),lines=src.split("\n"),nativeGemExtraRecipes={"3447":[763,762,774,761],"8077":[8078,8079,8081,8080]},nativeGemMaterials=[676,675,677,678],gear={3447:{slot:"ammo"},8077:{slot:"shield"}};for(const [id,ids] of Object.entries(nativeGemExtraRecipes))for(const r of ids)gear[r]=id==="3447"?{slot:"ammo",ammotype:"arrow",name:String(r)}:{slot:"shield",decayMs:1200000,decayTo:8077,name:String(r)};const uid="00000000-0000-0000-0000-000000000001",ctx=vm.createContext({gear,nativeGemExtraRecipes,nativeGemMaterials,crypto:{randomUUID:()=>uid},storageLimit:()=>20,vorvikExcludedEquipment:new Set()});for(const name of ["validPieceUid","emptyPieceLedger","clonePieceLedger","takePieceUids","putPieceUids","capacityFits","addStored","enchantGemExtra","decayDeadline","expireStorage"])vm.runInContext(lines.find(l=>l.trimStart().startsWith("function "+name+"(")).trim(),ctx);for(const [id,ids] of Object.entries(nativeGemExtraRecipes))for(let i=0;i<4;i++){const material=nativeGemMaterials[i],result=ids[i],qty=id==="3447"?100:1,p={characterId:1,hp:100,bag:{[material]:1},loot:{[id]:qty},itemSerials:{equipped:{},bag:{},backpack:{},personal:{},ammo:[]}};assert.equal(ctx.enchantGemExtra(p,+id,material,"backpack",qty,1000),true);assert.equal(p.loot[result],qty);assert.equal(p.loot[id],undefined);assert.equal(p.bag[material],undefined);if(id==="8077"){assert.equal(p.itemSerials.backpack[result][0],uid+"~t1201000");ctx.expireStorage(p.loot,p.itemSerials.backpack,1201000);assert.equal(p.loot[8077],1);assert.equal(p.loot[result],undefined);}}});


test("native inactive augments and empty spellbook compatibility remain explicitly nonfunctional",()=>{const fs=require("node:fs"),path=require("node:path"),read=name=>fs.readFileSync(path.join(__dirname,name),"utf8"),block=(source,key)=>JSON.parse(source.split("/* VORVIK_DATA_"+key+"_BEGIN\n")[1].split("\nVORVIK_DATA_"+key+"_END */")[0]),gear=Object.fromEntries(block(read("central-assets.js"),"PASSIVE_GEAR").map(([id,g])=>[id,g])),reference=block(read("native-world.js"),"IMBUEMENTS");for(const id of [51260,51263,51264,52348,52353,52355,52356,52357,52649]){assert.ok(gear[id].sourceInactiveAugments.every(x=>x.type==="criticalhitchance"));assert.ok(!gear[id].pendingAugments);assert.ok(!(gear[id].augments||[]).some(x=>x.type==="criticalhitchance"));}assert.equal(gear[3101].imbuementslot,1);assert.deepEqual(reference.compatibility[3101],{slots:1,types:{}});assert.equal(reference.recipes.filter(r=>reference.compatibility[3101].types[r.category]>=r.tier).length,0);assert.equal(gear[8096].nativeChainDisabled,true);assert.equal(gear[8096].nativeChainValue,.9);assert.equal(gear[8096].chainPending,undefined);assert.ok(gear[47371].pendingAugments.length);for(const id of [52350,52352])assert.ok(gear[id].sourceInactiveAugments.length);});


test("equipment timers expose native paused, running and absolute durations without changing identities",()=>{const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),src=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),lines=src.split("\n"),gear={1:{},2:{},3:{decayMs:1200000},4:{}},row={inactive:1,active:2,ms:1800000},timedRings=new Map([[1,row],[2,row]]),ctx=vm.createContext({gear,timedRings});for(const name of ["ringRemaining","decayDeadline","equipmentTimeState"])vm.runInContext(lines.find(l=>l.trimStart().startsWith("function "+name+"(")).trim(),ctx);const uid="00000000-0000-0000-0000-000000000001",check=(id,count,uids,equipped,now,mode,min,max)=>assert.equal(JSON.stringify(ctx.equipmentTimeState(id,count,uids,equipped,now)),JSON.stringify({mode,minSeconds:min,maxSeconds:max}));check(1,1,[uid+"~r30001"],false,1000,"paused",31,31);check(2,1,[uid+"~r30001"],true,2000,"active",31,31);check(1,2,[uid+"~r30001"],false,2000,"paused",31,1800);check(3,1,[uid+"~t20000"],false,10000,"absolute",10,10);check(3,1,[uid+"~t20000"],true,20000,"absolute",0,0);check(3,2,[uid+"~t20000"],false,10000,"absolute",10,1200);check(3,1,[],false,10000,"absolute",1200,1200);assert.equal(ctx.equipmentTimeState(4,1,[],false,0),null);assert.equal(ctx.equipmentTimeState(1,0,[],false,0),null);});


test("timer snapshots handle empty equipment slots and both personal and account storage",()=>{const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),lines=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),gear={1:{},2:{},3:{decayMs:1200000}},row={inactive:1,active:2,ms:1800000},ctx=vm.createContext({gear,timedRings:new Map([[1,row],[2,row]])});for(const name of ["ringRemaining","decayDeadline","equipmentTimeState","storedEquipmentTimeState","equippedTimeState","equipCount"])vm.runInContext(lines.find(l=>l.trimStart().startsWith("function "+name+"(")).trim(),ctx);const uid="00000000-0000-0000-0000-000000000001",p={equipment:{ring:2},bag:{1:1},loot:{},depot:{1:1},accountDepot:{items:{3:1},serials:{3:[uid+"~t20000"]}},itemSerials:{equipped:{ring:{id:2,uid:uid+"~r5000"}},bag:{1:[uid+"~r10000"]},backpack:{},personal:{1:[uid+"~r15000"]}}};assert.equal(ctx.equippedTimeState(p,"head",10000),null);assert.equal(ctx.equippedTimeState(p,"ammo",10000),null);assert.equal(ctx.equippedTimeState(p,"ring",10000).minSeconds,5);assert.equal(ctx.storedEquipmentTimeState(p,p.bag,1,1,10000).minSeconds,10);assert.equal(ctx.storedEquipmentTimeState(p,p.depot,1,1,10000).minSeconds,15);assert.equal(ctx.storedEquipmentTimeState(p,p.accountDepot.items,3,1,10000).minSeconds,10);});


test("native item lighting parses actual protobuf flag fields and ignores invalid data",()=>{const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),s=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),a=s.indexOf("function vorvikFields("),b=s.indexOf("function vorvikAppearanceCatalog(",a),ctx=vm.createContext({});vm.runInContext(s.slice(a,b),ctx);const flag=(brightness,color)=>Uint8Array.from([26,7,186,1,4,8,brightness,16,color]);assert.equal(JSON.stringify(ctx.vorvikNativeItemLight(flag(5,100))),JSON.stringify({brightness:5,color:100}));assert.equal(ctx.vorvikNativeItemLight(flag(0,100)),null);assert.equal(ctx.vorvikNativeItemLight(Uint8Array.from([8,1])),null);assert.equal(ctx.vorvikNativeItemLight(null),null);assert.equal(JSON.stringify(ctx.vorvikEquipmentLightIds({ammo:34016,head:52830,body:123,ring:34016})),JSON.stringify([34016,52830]));assert.equal(JSON.stringify(ctx.vorvikEquipmentLightIds({ammo:3447})),JSON.stringify([]));});


test("Featherweight uses native weight capacity instead of container slots",()=>{const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),lines=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),gear={2854:{slot:"back",weight:1800},1:{weight:999}},imbuementReference={compatibility:{2854:{slots:1,types:{17:3}}},recipes:[3,8,15].map((value,i)=>({id:70+i,category:17,tier:i+1,questStorage:0,effects:[{type:"capacity",value}]}))},vorvikSourceItems=new Map([[2854,[2854,2854,"backpack","containers",{weight:1800}]],[2,[2,2,"item","",{weight:10000}]],[3,[3,3,"zero","",null]]]),ctx=vm.createContext({gear,imbuementReference,vorvikSourceItems,weightAlpha:true,imbuementSkillKeys:{},imbuementProtectionTypes:{}});for(const name of ["supportedImbuement","activePieceEffects","nativeBaseCapacity","featherweightPercent","nativeItemWeight","carriedWeightState","canAcquireWeight"])vm.runInContext(lines.find(l=>l.trimStart().startsWith("function "+name+"(")).trim(),ctx);assert.equal(ctx.nativeBaseCapacity({vocation:"Knight",level:8}),47000);assert.equal(ctx.nativeBaseCapacity({vocation:"Knight",level:9}),49500);assert.equal(ctx.nativeBaseCapacity({vocation:"Paladin",level:9}),49000);assert.equal(ctx.nativeBaseCapacity({vocation:"Sorcerer",level:9}),48000);const p={vocation:"Knight",level:8,equipment:{back:2854},itemSerials:{equipped:{back:{id:2854,uid:"piece"}}},bag:{2:4},loot:{},depot:{2:100},itemImbuements:{piece:[]}};assert.equal(ctx.carriedWeightState(p).knownWeight,41800);assert.equal(ctx.carriedWeightState(p).free,5200);assert.equal(ctx.canAcquireWeight(p,2,1),false);for(const [id,percent] of [[70,3],[71,8],[72,15]]){p.itemImbuements.piece=[{recipeId:id,remainingMs:1000}];assert.equal(ctx.featherweightPercent(p),percent);assert.equal(ctx.carriedWeightState(p).maximum,47000+Math.floor(47000*percent/100));assert.equal(ctx.carriedWeightState(p).free,5200+Math.floor(47000*percent/100));}assert.equal(ctx.canAcquireWeight(p,2,1),true);p.itemImbuements.piece[0].remainingMs=0;assert.equal(ctx.canAcquireWeight(p,2,1),false);assert.equal(ctx.canAcquireWeight(p,3,1),true);p.loot[999999]=1;assert.equal(ctx.carriedWeightState(p).complete,false);assert.equal(ctx.carriedWeightState(p).free,null);assert.equal(ctx.canAcquireWeight(p,2,1),true);});


test("Transcendent Bo remains excluded from the current Monk-free playable catalogue",()=>{const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),read=n=>fs.readFileSync(path.join(__dirname,n),"utf8"),src=read("server.cjs"),asset=read("central-assets.js"),excluded=JSON.parse(asset.split("/* VORVIK_DATA_EXCLUDED_EQUIPMENT_BEGIN\n")[1].split("\nVORVIK_DATA_EXCLUDED_EQUIPMENT_END */")[0]);assert.ok(excluded.includes(51308));assert.equal(new Set(excluded).size,excluded.length);const audit=JSON.parse(read("passive-gear-audit.json"));assert.equal(audit.gameplayReviewRemaining,0);assert.ok(audit.userExcluded.some(x=>x.id===51308));const lines=src.split("\n"),ctx=vm.createContext({vorvikExcludedEquipment:new Set(excluded),gear:{51308:{slot:"weapon"}},originalEquipmentRequirements:new Map(),vocationTitle:p=>p.vocation});for(const name of ["equipmentRequirement","addStored","transferStack"])vm.runInContext(lines.find(l=>l.trimStart().startsWith("function "+name+"(")).trim(),ctx);for(const vocation of ["Knight","Paladin","Druid","Sorcerer"])assert.equal(ctx.equipmentRequirement({level:1000,vocation},51308),false);const items={};assert.equal(ctx.addStored(items,51308,1),false);assert.equal(items[51308],undefined);assert.throws(()=>ctx.transferStack({51308:1},{},51308,1),/indisponível/);});


test("Noxious Claw native equipment lifecycle preserves the stored variant and piece identity",()=>{const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),read=n=>fs.readFileSync(path.join(__dirname,n),"utf8"),src=read("server.cjs"),lines=src.split("\n"),rows=JSON.parse(read("central-assets.js").split("/* VORVIK_DATA_PASSIVE_GEAR_BEGIN\n")[1].split("\nVORVIK_DATA_PASSIVE_GEAR_END */")[0]),gear=Object.fromEntries(rows.filter(r=>[9392,9393,9394].includes(r[0])).map(([id,g])=>[id,g]));gear[1]={name:"test ring",slot:"ring"};const uid="00000000-0000-0000-0000-000000000001",other="00000000-0000-0000-0000-000000000002",ctx=vm.createContext({gear,originalEquipmentRequirements:new Map(),vocationTitle:p=>p.vocation,vorvikExcludedEquipment:new Set(),timedRings:new Map(),slots:["ring"],clock:()=>1000,advanceTimedRing:()=>{},advancePassiveRegeneration:()=>{},crypto:{randomUUID:()=>other}});for(const name of ["validPieceUid","emptyPieceLedger","clonePieceLedger","takePieceUids","putPieceUids","addStored","capacityFits","storageLimit","equipmentStackSize","equipCount","equipmentRequirement","allowed","nativeStoredEquipmentId","equippedVariant","equipPieceUid","returnPieceUid","unequip"])vm.runInContext(lines.find(l=>l.trimStart().startsWith("function "+name+"(")).trim(),ctx);vm.runInContext(src.slice(src.indexOf(" function equip(p,id,source){"),src.indexOf(" function mendEndingRing(")),ctx);const player=()=>({level:100,vocation:"Knight",equipment:{},loot:{9393:1},bag:{},ammoCount:0,itemSerials:{equipped:{},bag:{},backpack:{9393:[uid]},personal:{},ammo:[]}});let p=player();assert.equal(ctx.equip(p,9393,"backpack"),true);assert.equal(p.equipment.ring,9392);assert.equal(p.itemSerials.equipped.ring.uid,uid);assert.equal(p.loot[9393],undefined);assert.equal(ctx.unequip(p,"ring"),true);assert.equal(p.loot[9393],1);assert.equal(p.loot[9392],undefined);assert.equal(p.itemSerials.backpack[9393][0],uid);p=player();p.level=99;assert.equal(ctx.equip(p,9393,"backpack"),false);assert.equal(p.loot[9393],1);p=player();p.loot={};p.bag={1:1};p.equipment={ring:9394};p.itemSerials={equipped:{ring:{id:9394,uid:uid+"~t20000"}},bag:{1:[other]},backpack:{},personal:{},ammo:[]};assert.equal(ctx.equip(p,1,"bag"),true);assert.equal(p.equipment.ring,1);assert.equal(p.bag[9393],1);assert.equal(p.bag[9394],undefined);assert.equal(p.itemSerials.bag[9393][0],uid);assert.equal(p.itemSerials.equipped.ring.uid,other);});


test("Noxious Claw activation preserves native chance, cooldowns, and bounded curse persistence",()=>{const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),src=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),lines=src.split("\n"),gear={9394:{decayMs:10000},9395:{decayMs:86400000}};let r=[.05],hits=0,deaths=0;const ctx=vm.createContext({gear,clock:()=>1000,rng:()=>r.shift(),isHunt:z=>z==="hunt",absorbHit:(_p,n)=>n,emit:()=>hits++,returnToTemple:()=>deaths++});for(const name of ["validPieceUid","restoreClawCurse","useNoxiousClaw","advanceClawCurse"])vm.runInContext(lines.find(l=>l.trimStart().startsWith("function "+name+"(")).trim(),ctx);const uid="00000000-0000-0000-0000-000000000001",player=()=>({characterId:1,hp:100,zone:"hunt",equipment:{ring:9392},itemSerials:{equipped:{ring:{id:9392,uid}}}});let p=player();assert.equal(ctx.useNoxiousClaw(p,uid),true);assert.equal(p.equipment.ring,9394);assert.equal(p.itemSerials.equipped.ring.uid,uid+"~t11000");assert.equal(ctx.useNoxiousClaw(p,uid),false);r=[.049,0];p=player();assert.equal(ctx.useNoxiousClaw(p,uid),true);assert.equal(p.equipment.ring,9395);assert.equal(p.itemSerials.equipped.ring.uid,uid+"~t86401000");assert.equal(p.clawCurse.remaining,800);assert.equal(ctx.advanceClawCurse(p,4999),false);assert.equal(ctx.advanceClawCurse(p,5000),true);assert.equal(p.hp,99);assert.equal(p.clawCurse.remaining,799);p.zone="city";ctx.advanceClawCurse(p,9000);assert.equal(p.hp,99);assert.equal(p.clawCurse.remaining,798);assert.equal(hits,1);p.zone="hunt";p.hp=1;ctx.advanceClawCurse(p,13000);assert.equal(deaths,1);assert.equal(p.clawCurse,null);assert.equal(ctx.restoreClawCurse({remaining:1201,next:1},1000),null);assert.equal(ctx.restoreClawCurse({remaining:800,next:100000},1000).next,5000);assert.equal(ctx.restoreClawCurse({remaining:800,next:1},1000).next,1000);p=player();p.questTrial=true;assert.equal(ctx.useNoxiousClaw(p,uid),false);});


test("remaining equipment charge display matches runtime consumption and distinguishes untracked gem weapons",()=>{const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),src=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),lines=src.split("\n"),gear={3054:{},3057:{charges:1},1:{chargeResistance:true,charges:5},2:{attackCharges:true,charges:20},3:{nativeGemChargeMax:1000},4:{}};const ctx=vm.createContext({gear});for(const name of ["originalAmuletCharges","remainingAmuletCharges","equipmentChargeState","storedEquipmentSerials","equippedChargeState","equipCount"])vm.runInContext(lines.find(l=>l.trimStart().startsWith("function "+name+"(")).trim(),ctx);const uid="00000000-0000-0000-0000-000000000001",check=(id,count,uids,max,minRemaining,maxRemaining,untrackedCount)=>assert.equal(JSON.stringify(ctx.equipmentChargeState(id,count,uids)),JSON.stringify({max,minRemaining,maxRemaining,untrackedCount}));check(3054,2,[uid+"~15"],200,15,200,0);check(1,1,[uid+"~3"],5,3,3,0);check(2,1,[],20,20,20,0);check(3,3,[uid+"~999",uid],1000,999,999,2);check(3,1,[],1000,null,null,1);check(1,1,[uid+"~99"],5,0,0,0);assert.equal(ctx.equipmentChargeState(3057,1,[uid]),null);assert.equal(ctx.equipmentChargeState(4,1,[uid]),null);assert.equal(ctx.equipmentChargeState(1,0,[]),null);const p={equipment:{ring:1},itemSerials:{equipped:{ring:{id:1,uid:uid+"~2"}},bag:{1:[uid+"~4"]}},bag:{1:1},accountDepot:{items:{2:1},serials:{2:[uid+"~7"]}}};assert.equal(ctx.equippedChargeState(p,"ring").minRemaining,2);assert.equal(ctx.equippedChargeState(p,"head"),null);assert.equal(ctx.storedEquipmentSerials(p,p.bag,1)[0],uid+"~4");assert.equal(ctx.storedEquipmentSerials(p,p.accountDepot.items,2)[0],uid+"~7");});


test("verified torch and candlestick lights use native colors and distinct radii on the canvas",()=>{const fs=require("node:fs"),path=require("node:path"),src=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),line=src.split("\n").find(l=>l.startsWith("const vorvikClient=")),client=new Function(line+"\nreturn vorvikClient;")(),start=client.indexOf("function drawEquipmentLight("),end=client.indexOf("\nfunction render()",start),values=new Function(src.split("\n").find(l=>l.startsWith("function vorvikReferenceItemLights("))+"\nreturn vorvikReferenceItemLights();")();assert.deepEqual(values,{"34016":{"brightness":7,"color":206},"52830":{"brightness":4,"color":206}});let calls=[],ctx={save:()=>calls.push("save"),restore:()=>calls.push("restore"),createRadialGradient:(...v)=>{calls.push(v);return {addColorStop:(...p)=>calls.push(p)}},fillRect:(...v)=>calls.push(v)};const draw=new Function("ctx","artCatalog",client.slice(start,end)+"\nreturn drawEquipmentLight;")(ctx,{itemLights:values});draw({lightItems:[34016,52830]},0,0,32);assert.deepEqual(calls.filter(x=>Array.isArray(x)&&x.length===6).map(x=>x[5]),[224,128]);assert.deepEqual(calls.filter(x=>Array.isArray(x)&&x.length===2&&typeof x[1]==="string").map(x=>x[1]),["rgba(255,204,102,0.30)","rgba(255,204,102,0)","rgba(255,204,102,0.30)","rgba(255,204,102,0)"]);assert.equal(calls.filter(x=>x==="save").length,2);assert.equal(calls.filter(x=>x==="restore").length,2);draw({lightItems:[123]},0,0,32);assert.equal(calls.filter(x=>x==="save").length,2);});


test("four original Silver Token recharge recipes preserve prices, identities and merchant restriction",()=>{const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),src=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),lines=src.split("\n"),silverRechargeRecipes={"30401":{"result":30403,"cost":2},"32636":{"result":32621,"cost":2},"39182":{"result":39180,"cost":5},"39185":{"result":39183,"cost":5}},gear={};for(const [id,r] of Object.entries(silverRechargeRecipes)){gear[id]={slot:"ring"};gear[r.result]={slot:"ring",name:String(r.result)};}const uid="00000000-0000-0000-0000-000000000001",ctx=vm.createContext({gear,silverRechargeRecipes,nearMerchant:p=>p.zone==="city",crypto:{randomUUID:()=>uid},vorvikExcludedEquipment:new Set()});for(const name of ["validPieceUid","emptyPieceLedger","clonePieceLedger","takePieceUids","putPieceUids","capacityFits","addStored","storageLimit","rechargeSilverAccessory"])vm.runInContext(lines.find(l=>l.trimStart().startsWith("function "+name+"(")).trim(),ctx);for(const [id,r] of Object.entries(silverRechargeRecipes)){const player=()=>({characterId:1,hp:100,zone:"city",equipment:{},bag:{22516:r.cost-1},loot:{[id]:1,22516:1},itemSerials:{equipped:{},bag:{},backpack:{[id]:[uid]},personal:{},ammo:[]}});let p=player();assert.equal(ctx.rechargeSilverAccessory(p,+id,"backpack"),true);assert.equal(p.loot[r.result],1);assert.equal(p.loot[id],undefined);assert.equal(p.loot[22516],undefined);assert.equal(p.bag[22516],undefined);assert.equal(p.itemSerials.backpack[r.result][0],uid);p=player();p.zone="hunt";assert.equal(ctx.rechargeSilverAccessory(p,+id,"backpack"),false);assert.equal(p.loot[id],1);p=player();delete p.bag[22516];assert.equal(ctx.rechargeSilverAccessory(p,+id,"backpack"),false);assert.equal(p.loot[id],1);assert.equal(p.loot[22516],1);}});


test("Divine Grenade critical chance augments are inactive independently of Wheel revelation",()=>{const fs=require("node:fs"),path=require("node:path"),src=fs.readFileSync(path.join(__dirname,"central-assets.js"),"utf8"),rows=JSON.parse(src.split("/* VORVIK_DATA_PASSIVE_GEAR_BEGIN\n")[1].split("\nVORVIK_DATA_PASSIVE_GEAR_END */")[0]),g=Object.fromEntries(rows.map(([id,v])=>[id,v]));for(const [id,value] of [[52350,1000],[52352,800]]){assert.equal(g[id].pendingAugments,undefined);assert.deepEqual(g[id].sourceInactiveAugments,[{spell:"divine grenade",type:"criticalhitchance",value,reason:"native critical chance application not implemented in source"}]);assert.ok(!(g[id].augments||[]).some(a=>a.type==="criticalhitchance"));}assert.equal(g[47371].pendingAugments[0].type,"criticalextradamage");assert.equal(g[47371].pendingAugments[0].value,8);});


test("Bestiary permanent EXP uses four cumulative kill milestones for every playable creature",()=>{const fs=require("node:fs"),path=require("node:path"),src=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),lines=src.split("\n"),fn=["hunterPhases","hunterProgress","hunterBonuses","restoreBestiaryCounts"].map(n=>lines.find(l=>l.trimStart().startsWith("function "+n+"("))).join("\n"),f=new Function("bestiaryCatalog",fn+"\nreturn {hunterPhases,hunterProgress,hunterBonuses,restoreBestiaryCounts};")({Wolf:{},Slime:{},Troll:{}});assert.deepEqual(f.hunterPhases(0).map(x=>x.end),[2500,5000,10000,40000]);assert.deepEqual(f.hunterPhases(0).map(x=>x.goal),[2500,2500,5000,30000]);for(const [kills,expected] of [[0,0],[2499,0],[2500,1],[4999,1],[5000,2],[9999,2],[10000,3],[39999,3],[40000,4],[999999,4]]){const p={bestiary:{Wolf:kills}};assert.equal(f.hunterProgress(p,"Wolf").stage,expected);assert.deepEqual(f.hunterBonuses(p),{xp:expected,damage:0,bossLoot:0});}const p={bestiary:{Wolf:40000,Slime:5000,Troll:2500,Fake:40000}};assert.deepEqual(f.hunterBonuses(p),{xp:7,damage:0,bossLoot:0});const restored={bestiary:{}};f.restoreBestiaryCounts(restored,p.bestiary);assert.equal(f.hunterBonuses(restored).xp,7);assert.equal(f.hunterProgress({bestiary:{Wolf:40000}},"Wolf").progress,1);assert.equal(f.hunterProgress({bestiary:{Wolf:2500}},"Wolf").progress,0);const client=new Function(lines.find(l=>l.startsWith("const vorvikClient="))+"\nreturn vorvikClient;")();new Function(client);assert.ok(client.includes("Até +4% de EXP por criatura"));assert.doesNotMatch(client,/stage===6|stage===3/);});


test("native hunt pilot rejects invalid or disconnected maps and keeps original spawn data",()=>{const fs=require("node:fs"),path=require("node:path"),s=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),lines=s.split("\n"),f=new Function(lines.find(l=>l.startsWith("const vorvikPilotCombat="))+"\n"+lines.find(l=>l.startsWith("function validateVorvikHuntPilot("))+"\nreturn validateVorvikHuntPilot;")(),fixture={"schema":1,"status":"validated-static-preview","valid":true,"mapSha256":"a80de1dda6a9aca3956a9d5b7fb2e0caebb451570d26853fc21beb40d5f31da2","width":29,"height":22,"origin":[32573,31983,8],"unknownIds":[],"entry":{"x":14,"y":15},"tiles":[],"connectedWalkableTiles":638,"spawns":[{"name":"Bat","localX":11,"localY":1,"x":32584,"y":31984,"z":8,"respawnSeconds":90},{"name":"Bug","localX":23,"localY":1,"x":32596,"y":31984,"z":8,"respawnSeconds":90},{"name":"Bug","localX":12,"localY":3,"x":32585,"y":31986,"z":8,"respawnSeconds":90},{"name":"Bat","localX":28,"localY":2,"x":32601,"y":31985,"z":8,"respawnSeconds":90}]};fixture.tiles=Array.from({length:638},(_,i)=>({x:i%29,y:Math.floor(i/29),stack:[100],walk:true,flags:null}));assert.equal(f(fixture).walk(14,15),true);assert.equal(f(fixture).walk(29,0),false);assert.equal(f({...fixture,unknownIds:[3]}),null);assert.equal(f({...fixture,spawns:fixture.spawns.map((m,i)=>i===0?{...m,name:"Unknown"}:m)}),null);assert.equal(f({...fixture,spawns:fixture.spawns.map((m,i)=>i===0?{...m,respawnSeconds:0}:m)}),null);assert.equal(f({...fixture,connectedWalkableTiles:1}),null);assert.equal(f(null),null);});


test("hunt exit waits five server seconds and cannot be restarted or used in quests",()=>{const fs=require("node:fs"),path=require("node:path"),s=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),fn=s.split("\n").filter(l=>/^\s*function (requestHuntExit|advanceHuntExit)\(/.test(l)).join("\n");let now=1000,entries=0,room=true;const f=new Function("clock","isAutoHunt","enter",fn+"\nreturn {requestHuntExit,advanceHuntExit};")(()=>now,z=>z==="hunt",(p,z)=>{if(!room)return false;entries++;p.zone=z;return true;});const p={zone:"hunt",hp:100,travel:"city"};assert.equal(f.requestHuntExit(p),true);assert.equal(p.huntExitAt,6000);assert.equal(p.travel,false);now=4000;assert.equal(f.requestHuntExit(p),true);assert.equal(p.huntExitAt,6000);assert.equal(f.advanceHuntExit(p,5999),false);assert.equal(entries,0);room=false;assert.equal(f.advanceHuntExit(p,6000),false);assert.equal(p.huntExitAt,6000);room=true;assert.equal(f.advanceHuntExit(p,6100),true);assert.equal(p.zone,"city");assert.equal(p.huntExitAt,0);assert.equal(entries,1);assert.equal(f.requestHuntExit(p),false);assert.equal(f.requestHuntExit({zone:"quest-annihilator",hp:100}),false);assert.equal(f.requestHuntExit({zone:"hunt",hp:0}),false);});


test("native hunt pull modes retain original spawn records in isolated mode zones",()=>{const fs=require("node:fs"),path=require("node:path"),lines=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),fn=["const vorvikPullModes=","function vorvikPullSpawns(","function vorvikPullZone("].map(q=>lines.find(l=>l.startsWith(q))).join("\n"),f=new Function(fn+"\nreturn {vorvikPullSpawns,vorvikPullZone};")();const rats=Array.from({length:30},(_,i)=>({name:"Rat",i})),mix=Array.from({length:26},(_,i)=>({name:i<16?"Bug":"Bat",i}));for(const [mode,n,m] of [["cautious",10,10],["bold",20,18],["aggressive",30,26]]){assert.equal(f.vorvikPullSpawns(rats,mode).length,n);assert.equal(f.vorvikPullSpawns(mix,mode).length,m);assert.equal(new Set(f.vorvikPullSpawns(mix,mode)).size,m);assert.equal(f.vorvikPullZone("hunt-rat-cellars",mode),mode==="aggressive"?"hunt-rat-cellars":"hunt-rat-cellars-"+mode);}assert.equal(f.vorvikPullSpawns(rats,"invalid").length,0);assert.equal(rats.length,30);});


test("hunt rooms enforce privacy, invitation, readiness, capacity and distinct entry slots",()=>{const {createHuntRooms}=require("./browser-files.cjs"),players=new Map(),placed=[],parties=[];let now=1000;const actor=id=>({id,name:id,accountId:id,characterId:id,zone:"city",hp:100,vocation:"Knight",level:8});const [a,b,c,d,e]=["a","b","c","d","e"].map(actor);for(const p of [a,b,c,d,e])players.set(p.id,p);const r=createHuntRooms({players,clock:()=>now,destination:(region,mode)=>region==="rat-cellars"&&mode==="bold"?"hunt-rat-bold":null,partyOf:p=>p.partyId,spawn:(p,z,res)=>{for(let x=0;x<4;x++)if(!res.has(x+",0"))return {x,y:0};return null;},enter:(p,z,pos)=>{p.zone=z;placed.push([p.id,z,pos.x]);return true;},makeParty:(p,ms)=>{parties.push(ms.map(x=>x.id));for(const m of ms)m.partyId="party-1";}});assert.equal(r.command(a,{type:"hunt_room_create",region:"rat-cellars",pull:"bold"}),true);const id=r.snapshot(a).current.id;assert.equal(r.snapshot(b).open.length,0);assert.equal(r.command(b,{type:"hunt_room_join",id}),false);assert.equal(r.command(a,{type:"hunt_room_invite",name:"b"}),true);assert.equal(r.snapshot(b).invite.id,id);assert.equal(r.command(b,{type:"hunt_room_join",id}),true);assert.equal(r.command(a,{type:"hunt_room_start"}),false);assert.equal(r.command(b,{type:"hunt_room_start"}),false);assert.equal(r.command(a,{type:"hunt_room_public",on:true}),true);assert.equal(r.command(c,{type:"hunt_room_join",id}),true);assert.equal(r.command(d,{type:"hunt_room_join",id}),true);assert.equal(r.command(e,{type:"hunt_room_join",id}),false);for(const p of [b,c,d])assert.equal(r.command(p,{type:"hunt_room_ready",ready:true}),true);assert.equal(r.command(a,{type:"hunt_room_start"}),true);assert.deepEqual(placed,[["a","hunt-rat-bold",0],["b","hunt-rat-bold",1],["c","hunt-rat-bold",2],["d","hunt-rat-bold",3]]);assert.deepEqual(parties,[["a","b","c","d"]]);assert.equal(r.snapshot(a).current,null);});


test("retired forest is no longer reachable and compact hunt cards retain independent actions",()=>{const fs=require("node:fs"),path=require("node:path"),src=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),regions=new Function(src.split("\n").find(l=>l.includes("const huntRegions="))+"\nreturn huntRegions;")(),ui=require("./browser-files.cjs").huntClient;assert.ok(!regions.some(r=>r.id==="forest"||r.zone==="hunt"));assert.ok(!src.split("\n").some(l=>l.includes("mobs.set(")&&l.includes('zone:"hunt"')));assert.equal(regions.length,0);assert.ok(ui.includes('open.onclick=()=>select(h)'));assert.ok(ui.includes('fav.onclick=()=>toggleHuntPref("favorites",h.id)'));assert.ok(ui.includes("width:32px!important"));assert.ok(ui.includes("hunt_room_create"));assert.ok(ui.includes('type:"portal",region:hunt.id,pull:selectedPull'));assert.ok(src.includes('region??(vorvikRatCellars?"rat-cellars":huntRegions[0]?.id)'));});


test("native hunt cleanup removes unsupported map transitions and keeps collisions and spawns",()=>{const fs=require("node:fs"),path=require("node:path"),s=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),n=fs.readFileSync(path.join(__dirname,"native-world.js"),"utf8"),lines=s.split("\n"),f=new Function(lines.find(l=>l.startsWith("const vorvikPilotCombat="))+"\n"+lines.find(l=>l.startsWith("function validateVorvikHuntPilot("))+"\n"+lines.find(l=>l.startsWith("function vorvikHuntTerrain("))+"\n"+lines.find(l=>l.startsWith("function cleanVorvikHuntTransitions("))+"\nreturn {validateVorvikHuntPilot,cleanVorvikHuntTransitions};")();for(const k of ["HUNT_PILOT","HUNT_RAT_CELLARS"]){const raw=JSON.parse(n.split("/* VORVIK_DATA_"+k+"_BEGIN\n")[1].split("\nVORVIK_DATA_"+k+"_END */")[0]);const cleaned=f.cleanVorvikHuntTransitions(f.validateVorvikHuntPilot(raw));assert.ok(f.validateVorvikHuntPilot(cleaned.map));assert.deepEqual(cleaned.map.spawns,raw.spawns);assert.deepEqual(cleaned.map.tiles.map(t=>[t.walk,t.flags]),raw.tiles.map(t=>[t.walk,t.flags]));assert.ok(cleaned.map.tiles.every(t=>!t.stack.some(id=>[369,1948,2772,10145].includes(id))));}const fixture={map:{tiles:[{stack:[369],walk:false},{stack:[355,2772],walk:true},{stack:[355],walk:true}]},walk:()=>true};assert.deepEqual(f.cleanVorvikHuntTransitions(fixture).map.tiles.map(t=>t.stack),[[356],[355],[355]]);assert.equal(fixture.map.tiles[0].stack[0],369);assert.equal(f.cleanVorvikHuntTransitions(null),null);const portals=new Function("huntRegions",lines.find(l=>l.includes("const portals="))+"\nreturn portals;")([{zone:"hunt-rat-cellars",name:"Rat Cellars"}]);assert.ok(portals.every(p=>p.zone==="city"&&p.to!=="city"));assert.ok(s.includes("p.huntExitAt=now+5000"));});


test("compact native hunt data round trips without altering collisions",()=>{const fs=require("node:fs"),path=require("node:path"),s=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),decode=new Function(s.split("\n").find(l=>l.startsWith("function decodeVorvikHunt("))+"\nreturn decodeVorvikHunt;")(),{pack}=require("./extract-native-hunts.cjs"),raw={id:"spider-nest",tiles:[{x:2,y:3,walk:true,flags:null,stack:[355,1857]},{x:4,y:5,walk:false,flags:8,stack:[356]}]};assert.deepEqual(decode(pack(raw)),raw);assert.equal(decode({tiles:[[0,0,2,null,[355]]]}),null);assert.equal(decode(null),null);});


test("native hunt compression preserves terrain and rejects invalid payloads",()=>{const fs=require("node:fs"),path=require("node:path"),s=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),decode=new Function("require",s.split("\n").find(l=>l.startsWith("function decodeVorvikHunt("))+"\nreturn decodeVorvikHunt;")(require),{pack,compress}=require("./extract-native-hunts.cjs"),raw={id:"orc-camp",tiles:[{x:2,y:3,walk:true,flags:null,stack:[355]},{x:4,y:5,walk:false,flags:8,stack:[356]}]};assert.deepEqual(decode(compress(pack(raw))),raw);assert.deepEqual(decode(pack(raw)),raw);assert.equal(decode({gzip:"!"}),null);});
test("Swamp Troll poison applies once after original interval and does not stack",()=>{const fs=require("node:fs"),path=require("node:path"),s=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),lines=s.split("\n"),f=new Function("absorbHit","emit","mobs","returnToTemple",lines.filter(l=>/^ function (applyNativeMonsterPoison|advanceNativeMonsterPoison)\(/.test(l)).join("\n")+"\nreturn {applyNativeMonsterPoison,advanceNativeMonsterPoison};")((p,n)=>n,()=>{},new Map(),p=>{p.died=true;}),p={hp:10,zone:"hunt-swamp"},m={id:"troll"},d={meleePoison:{damage:1,interval:4000}};assert.equal(f.applyNativeMonsterPoison(p,m,d,1000,1),true);assert.equal(f.applyNativeMonsterPoison(p,m,d,2000,1),false);f.advanceNativeMonsterPoison(p,4999);assert.equal(p.hp,10);f.advanceNativeMonsterPoison(p,5000);assert.equal(p.hp,9);assert.equal(p.monsterPoison,null);});


test("hunt extraction rejects unsupported spawn timers and requires all configured species",()=>{const {eligibleSpawns}=require("./extract-native-hunts.cjs"),spec={monsters:["Swamp Troll"]},swarm=Array.from({length:24},()=>({name:"Swamp Troll",respawnSeconds:90}));assert.ok(eligibleSpawns(swarm,spec));assert.ok(!eligibleSpawns(swarm.concat({name:"Swamp Troll",respawnSeconds:14219}),spec));assert.ok(!eligibleSpawns(swarm.concat({name:"Orc",respawnSeconds:90}),spec));const names=["Frost Troll","Winter Wolf","Polar Bear"],mixed=Array.from({length:12},(_,i)=>({name:names[i%3],respawnSeconds:90}));assert.ok(eligibleSpawns(mixed,{monsters:names}));assert.ok(!eligibleSpawns(mixed.filter(x=>x.name!=="Polar Bear"),{monsters:names}));});


test("first nine native hunts retain unique ids and final pair source combat definitions",()=>{const fs=require("node:fs"),path=require("node:path"),s=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),lines=s.split("\n"),f=new Function(lines.find(l=>l.startsWith("const vorvikPilotCombat="))+"\n"+lines.find(l=>l.startsWith("const vorvikExtraHuntSpecs="))+"\nreturn {vorvikPilotCombat,vorvikExtraHuntSpecs};")();assert.ok(f.vorvikExtraHuntSpecs.length>=8);assert.equal(new Set(f.vorvikExtraHuntSpecs.map(x=>x.id)).size,f.vorvikExtraHuntSpecs.length);assert.deepEqual(f.vorvikExtraHuntSpecs.slice(6,8).map(x=>x.id),["rotworm-caves","dwarf-mines"]);assert.equal(f.vorvikPilotCombat.Rotworm.damage,40);assert.equal(f.vorvikPilotCombat.Rotworm.corpse,5967);assert.equal(f.vorvikPilotCombat.Dwarf.damage,30);assert.equal(f.vorvikPilotCombat.Dwarf.corpse,6007);});


test("Folda native hunt uses verified ice and snow borders without changing collision",()=>{const fs=require("node:fs"),path=require("node:path"),lines=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),clean=new Function(lines.find(l=>l.startsWith("function vorvikHuntTerrain("))+"\n"+lines.find(l=>l.startsWith("function cleanVorvikHuntTransitions("))+"\nreturn cleanVorvikHuntTransitions;")(),fixture={map:{id:"folda-icefields",tiles:[{stack:[369],walk:false},{stack:[2772],walk:true},{stack:[799,6728],walk:false}],spawns:[],entry:{x:1,y:0}},ids:[],walk:()=>false},map=clean(fixture);assert.deepEqual(map.map.tiles.map(t=>t.stack),[[6869],[799],[799,6728]]);assert.equal(map.map.border.snowWall,6838);assert.ok([799,6838,6869].every(id=>map.ids.includes(id)));assert.equal(map.walk,fixture.walk);assert.equal(map.map.spawns,fixture.map.spawns);assert.equal(clean({...fixture,map:{...fixture.map,id:"rat-cellars"}}).map.tiles[0].stack[0],356);});


test("native-only hunt catalog retires generated areas without deleting historic bestiary counters",()=>{const fs=require("node:fs"),path=require("node:path"),s=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),lines=s.split("\n"),regions=lines.filter(l=>l.includes("const huntRegions=")||l.includes("huntRegions.unshift")||l.includes("if(vorvikNativeHunt)huntRegions.push")||l.includes("for(const r of huntRegions.slice())if(vorvikNativeHunts.has(r.zone)")),specs=new Function(lines.find(l=>l.startsWith("const vorvikExtraHuntSpecs="))+"\nreturn vorvikExtraHuntSpecs;")(),pull=lines.find(l=>l.startsWith("const vorvikPullModes="))+"\n"+lines.find(l=>l.startsWith("function vorvikPullZone(")),maps=new Map(["hunt-rat-cellars","hunt-canary-pilot",...specs.map(x=>"hunt-"+x.id)].map(z=>[z,{}])),f=new Function("vorvikNativeHunts","vorvikExtraHuntSpecs","vorvikRatCellars","vorvikNativeHunt","vorvikNativeHuntZone",pull+"\n"+regions.join("\n")+"\nreturn huntRegions;"),out=f(maps,specs,true,true,"hunt-canary-pilot");assert.equal(out.filter(r=>!r.variant).length,specs.length+2);assert.equal(out.length,(specs.length+2)*3);assert.ok(out.every(r=>!["hunt-hills","hunt-mines","hunt-wilds"].includes(r.zone)));assert.equal(out.find(r=>r.id==="canary-pilot").name,"Bug & Bat Cave");assert.ok(s.includes("huntAvailable:available.has(name)"));assert.ok(s.includes("p.huntExitAt=now+5000"));const restore=new Function("bestiaryCatalog",lines.find(l=>l.trimStart().startsWith("function restoreBestiaryCounts("))+"\nreturn restoreBestiaryCounts;")({Bear:{},Cyclops:{}}),p={bestiary:{}};restore(p,{Bear:5000,Cyclops:40000});assert.deepEqual(p.bestiary,{Bear:5000,Cyclops:40000});});


test("curated native hunts preserve target spawn positions, require all species and use matching surface boundaries",()=>{const {selectSourceSpawns,eligibleSpawns}=require("./extract-native-hunts.cjs"),spec={monsters:["Bear","Boar"],curated:true,minSpawns:4},region={minX:1,maxX:20,minY:1,maxY:20,z:7},all=["Bear","Boar","Boar","Bear","Wolf"].map((name,i)=>({name,x:i+1,y:1,z:7,respawnSeconds:90})),selected=selectSourceSpawns(all,region,spec);assert.deepEqual(selected.spawns,all.slice(0,4));assert.equal(selected.omittedOtherSpecies,1);assert.ok(eligibleSpawns(selected.spawns,spec));assert.ok(!eligibleSpawns(selected.spawns.map(m=>({...m,name:"Bear"})),spec));assert.ok(!eligibleSpawns(selected.spawns,{...spec,minSpawns:8}));assert.ok(!eligibleSpawns(selected.spawns.map((m,i)=>({...m,respawnSeconds:i?90:9999})),spec));const fs=require("node:fs"),path=require("node:path"),lines=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),terrain=new Function(lines.find(l=>l.startsWith("function vorvikHuntTerrain("))+"\nreturn vorvikHuntTerrain;")();assert.deepEqual(terrain({id:"bear-boar-woods",origin:[1,1,7]}),{floor:106,wall:3614,color:"#526c32",fill:true});assert.equal(terrain({id:"nomad-hideout",origin:[1,1,7]}).wall,1305);assert.equal(terrain({id:"nomad-hideout",origin:[1,1,10]}).wall,356);assert.equal(terrain({id:"folda-icefields",origin:[1,1,4]}).wall,6869);});


test("intermediate native hunts register verified creatures and surface borders",()=>{const fs=require("node:fs"),path=require("node:path"),lines=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),f=new Function(lines.find(l=>l.startsWith("const vorvikPilotCombat="))+"\n"+lines.find(l=>l.startsWith("const vorvikExtraHuntSpecs="))+"\n"+lines.find(l=>l.startsWith("function vorvikHuntTerrain("))+"\nreturn {vorvikPilotCombat,vorvikExtraHuntSpecs,vorvikHuntTerrain};")();const batch=f.vorvikExtraHuntSpecs.filter(h=>["orc-warrior-stronghold","amazon-camp","elven-settlement"].includes(h.id));assert.deepEqual(batch.map(h=>h.id),["orc-warrior-stronghold","amazon-camp","elven-settlement"]);for(const h of batch){assert.ok(h.monsters.every(n=>f.vorvikPilotCombat[n]));assert.equal(f.vorvikHuntTerrain({id:h.id,origin:[1,1,7]}).wall,3614);}assert.equal(f.vorvikPilotCombat.Amazon.targetDistance,4);assert.equal(f.vorvikPilotCombat.Elf.raceId,62);assert.equal(f.vorvikPilotCombat["Orc Warrior"].corpse,5979);});


test("lion and minotaur native hunts use source combat attributes and correct borders",()=>{const fs=require("node:fs"),path=require("node:path"),lines=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),f=new Function(lines.find(l=>l.startsWith("const vorvikPilotCombat="))+"\n"+lines.find(l=>l.startsWith("const vorvikExtraHuntSpecs="))+"\n"+lines.find(l=>l.startsWith("function vorvikHuntTerrain("))+"\nreturn {vorvikPilotCombat,vorvikExtraHuntSpecs,vorvikHuntTerrain};")();assert.deepEqual(f.vorvikExtraHuntSpecs.filter(h=>["lion-plains","minotaur-fortress"].includes(h.id)).map(h=>h.id),["lion-plains","minotaur-fortress"]);assert.deepEqual(f.vorvikExtraHuntSpecs.find(h=>h.id==="minotaur-fortress").monsters,["Minotaur","Minotaur Guard","Minotaur Archer"]);assert.equal(f.vorvikPilotCombat.Minotaur.damage,45);assert.equal(f.vorvikPilotCombat["Minotaur Guard"].damage,100);assert.deepEqual(f.vorvikPilotCombat["Minotaur Archer"].ranged,[{interval:2000,chance:40,min:0,max:80,range:7}]);assert.equal(f.vorvikPilotCombat["Minotaur Archer"].targetDistance,4);assert.equal(f.vorvikHuntTerrain({id:"lion-plains",origin:[1,1,7]}).wall,3614);assert.equal(f.vorvikHuntTerrain({id:"minotaur-fortress",origin:[1,1,15]}).wall,356);});


test("undead native hunts preserve source elemental damage and healing",()=>{const fs=require("node:fs"),path=require("node:path"),lines=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),f=new Function("dist","line","rng","roll","emit",lines.filter(l=>/^\s*function (nativeMonsterAttackTargets|advanceNativeMonsterHealing)\(/.test(l)).join("\n")+"\n"+lines.find(l=>l.startsWith("const vorvikPilotCombat="))+"\nreturn {nativeMonsterAttackTargets,advanceNativeMonsterHealing,vorvikPilotCombat};")((a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y)),(a,b)=>!b.blocked,()=>0,(a,b)=>a,()=>{}),m={x:1,y:1,zone:"crypt",hp:70,maxHp:100},p={x:2,y:1,zone:"crypt",hp:100},other={x:3,y:2,zone:"crypt",hp:100};assert.deepEqual(f.nativeMonsterAttackTargets(m,p,{radius:1},[p,other,{...other,blocked:true},{...other,zone:"city"},{...other,x:5}]),[p,other]);assert.deepEqual(f.nativeMonsterAttackTargets(m,p,{},[p,other]),[p]);assert.equal(f.vorvikPilotCombat["Demon Skeleton"].ranged[0].element,"DEATHDAMAGE");assert.equal(f.vorvikPilotCombat.Ghoul.ranged[0].min,15);assert.equal(f.advanceNativeMonsterHealing(m,f.vorvikPilotCombat.Ghoul,1000),true);assert.equal(m.hp,79);assert.equal(f.advanceNativeMonsterHealing(m,f.vorvikPilotCombat.Ghoul,1500),false);assert.equal(f.advanceNativeMonsterHealing(m,f.vorvikPilotCombat.Ghoul,3000),true);assert.equal(m.hp,88);});


test("advanced native hunts use source poison sequence, cone, field and haste rules",()=>{const fs=require("node:fs"),path=require("node:path"),lines=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),fields=new Map(),m={id:"mage",zone:"hunt",x:1,y:1,hp:100},p={zone:"hunt",x:3,y:1,hp:100},f=new Function("dist","line","rng","emit","vorvikNativeHunts","nativeEnergyFields","absorbHit","mobs","returnToTemple",lines.filter(l=>/^\s*function (nativePoisonTicks|nativeMonsterAttackTargets|advanceNativeMonsterHaste|castNativeEnergyField|advanceNativeEnergyField|applyNativeMonsterPoison|advanceNativeMonsterPoison)\(/.test(l)).join("\n")+"\nreturn {nativePoisonTicks,nativeMonsterAttackTargets,advanceNativeMonsterHaste,castNativeEnergyField,advanceNativeEnergyField,applyNativeMonsterPoison,advanceNativeMonsterPoison};")((a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y)),(a,b)=>!b.blocked,()=>0,()=>{},new Map([["hunt",{walk:(x,y)=>x>=0&&y>=0}]]),fields,(p,n)=>n,new Map(),()=>{});assert.equal(f.nativePoisonTicks(40).reduce((a,b)=>a+b,0),40);assert.ok(f.nativePoisonTicks(40).every(n=>n===1||n===2));const cone={length:8,spread:3};assert.deepEqual(f.nativeMonsterAttackTargets(m,p,cone,[p,{...p,x:0},{...p,x:20},{...p,zone:"city"}]),[p]);assert.equal(f.castNativeEnergyField(m,p,1000),9);assert.equal(f.advanceNativeEnergyField(p,1000),false);f.advanceNativeEnergyField(p,10999);assert.equal(p.hp,100);f.advanceNativeEnergyField(p,11000);assert.equal(p.hp,75);assert.equal(f.advanceNativeMonsterHaste(m,{speed:107,selfHaste:{interval:2000,chance:15,speedChange:220,duration:5000}},1000),true);assert.equal(m.nativeHasteUntil,6000);assert.equal(f.applyNativeMonsterPoison(p,m,{meleePoison:{totalDamage:40,interval:4000}},12000,1),true);for(let now=16000;p.monsterPoison;now+=4000)f.advanceNativeMonsterPoison(p,now);assert.equal(p.hp,35);});


test("Huntera composition pulls separate stronger species and preserve spawn positions",()=>{const fs=require("node:fs"),path=require("node:path"),lines=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),f=new Function(lines.find(l=>l.startsWith("const vorvikPullModes="))+"\n"+lines.find(l=>l.startsWith("function vorvikPullSpawns("))+"\n"+lines.find(l=>l.startsWith("const vorvikExtraHuntSpecs="))+"\nreturn {vorvikPullSpawns,vorvikExtraHuntSpecs};")(),r=f.vorvikExtraHuntSpecs.find(h=>h.id==="elven-settlement"),spawns=r.monsters.flatMap(name=>Array.from({length:6},(_,i)=>({name,i})));assert.equal(r.name,"Yalahar Elf Quarter");assert.deepEqual([...new Set(f.vorvikPullSpawns(spawns,"cautious",r.tiers).map(m=>m.name))],["Elf"]);assert.deepEqual([...new Set(f.vorvikPullSpawns(spawns,"bold",r.tiers).map(m=>m.name))],["Elf","Elf Scout"]);assert.deepEqual(f.vorvikPullSpawns(spawns,"aggressive",r.tiers),spawns);assert.ok(f.vorvikPullSpawns(spawns,"cautious",r.tiers).every(m=>spawns.includes(m)));const ui=require("./browser-files.cjs").huntClient;assert.ok(ui.includes("Outros monstros"));assert.ok(ui.includes("grayscale(1)"));assert.ok(ui.includes("mode.counts?.[m.name]||0"));});


test("dark cathedral native hunts preserve source stats and delayed ranged poison",()=>{const fs=require("node:fs"),path=require("node:path"),lines=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),f=new Function("roll",lines.filter(l=>/^\s*function (nativePoisonTicks|applyNativeMonsterPoison|applyNativeRangedPoison)\(/.test(l)).join("\n")+"\n"+lines.find(l=>l.startsWith("const vorvikPilotCombat="))+"\n"+lines.find(l=>l.startsWith("const vorvikExtraHuntSpecs="))+"\nreturn {applyNativeRangedPoison,vorvikPilotCombat,vorvikExtraHuntSpecs};")((a,b)=>a),c=f.vorvikPilotCombat,assassin=c.Assassin.ranged[1],p={hp:200,zone:"crypt"},m={id:"assassin"};assert.equal(c.Smuggler.damage,60);assert.equal(c["Wild Warrior"].selfHaste.speedChange,200);assert.equal(c.Bandit.runHealth,25);assert.equal(c["Dark Monk"].ranged[0].element,"LIFEDRAIN");assert.equal(c["Dark Monk"].selfHeal.max,49);assert.equal(c["Gloom Wolf"].damage,92);assert.equal(c["Ghost Wolf"].raceId,1148);assert.equal(f.applyNativeRangedPoison(p,m,assassin,1000),true);assert.equal(p.monsterPoison.at,3000);assert.equal(p.monsterPoison.ticks.reduce((a,b)=>a+b,0),120);assert.equal(f.applyNativeRangedPoison(p,m,assassin,2000),false);assert.equal(f.applyNativeRangedPoison({...p,owner:"x",monsterPoison:null},m,assassin,2000),false);assert.equal(new Set(f.vorvikExtraHuntSpecs.filter(h=>h.id.startsWith("dark-cathedral")).flatMap(h=>h.monsters)).size,5);assert.deepEqual(f.vorvikExtraHuntSpecs.find(h=>h.id==="gloomy-poacher-caves").monsters,["Gloom Wolf","Ghost Wolf"]);});


test("mammoth native hunts use snow borders and passive creature behavior",()=>{const fs=require("node:fs"),path=require("node:path"),lines=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),adjacent=[[1,0],[-1,0],[0,1],[0,-1]],f=new Function("adjacent","open","dist","moveTo",lines.find(l=>l.startsWith("const vorvikPilotCombat="))+"\n"+lines.find(l=>l.startsWith("const vorvikExtraHuntSpecs="))+"\n"+lines.find(l=>l.startsWith("function vorvikHuntTerrain("))+"\n"+lines.find(l=>l.startsWith(" function nativePassiveFlee("))+"\nreturn {vorvikPilotCombat,vorvikExtraHuntSpecs,vorvikHuntTerrain,nativePassiveFlee};")(adjacent,(zone,x,y)=>x>=0&&y>=0,(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y)),(m,n,now)=>{if(!n)return false;Object.assign(m,n,{nextMove:now+300});return true;}),c=f.vorvikPilotCombat,h=f.vorvikExtraHuntSpecs.find(x=>x.id==="mammoth-hills"),m={zone:"hunt",x:3,y:3,nextMove:0},p={x:2,y:3};assert.equal(h.monsters.length,9);assert.equal(c.Deer.passiveFlee,true);assert.equal(c["Silver Rabbit"].passiveFlee,true);assert.equal(c["Silver Rabbit"].damage,0);assert.equal(c.Mammoth.damage,110);assert.equal(c["Barbarian Headsplitter"].ranged[0].radius,1);assert.equal(c["Barbarian Brutetamer"].selfHeal.max,80);assert.equal(c["Barbarian Bloodwalker"].damage,240);assert.equal(f.vorvikHuntTerrain({id:h.id,origin:[1,1,7]}).wall,6869);assert.equal(f.nativePassiveFlee(m,p,1000),true);assert.equal(m.x,4);assert.equal(f.nativePassiveFlee(m,p,1100),false);});


test("dark cathedral floor separation retains all five original species across two distinct hunts",()=>{const fs=require("node:fs"),path=require("node:path"),lines=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),f=new Function(lines.find(l=>l.startsWith("const vorvikExtraHuntSpecs="))+"\n"+lines.find(l=>l.startsWith("const vorvikPullModes="))+"\n"+lines.find(l=>l.startsWith("function vorvikPullSpawns("))+"\nreturn {vorvikExtraHuntSpecs,vorvikPullSpawns};")(),areas=f.vorvikExtraHuntSpecs.filter(h=>h.id.startsWith("dark-cathedral"));assert.equal(areas.length,2);assert.deepEqual(areas[0].monsters,["Smuggler","Wild Warrior","Bandit"]);assert.deepEqual(areas[1].monsters,["Wild Warrior","Assassin","Dark Monk"]);assert.equal(new Set(areas.flatMap(h=>h.monsters)).size,5);for(const h of areas){const spawns=h.monsters.map(name=>({name}));assert.ok(f.vorvikPullSpawns(spawns,"cautious",h.tiers).every(m=>h.tiers[m.name]===1));assert.deepEqual(f.vorvikPullSpawns(spawns,"aggressive",h.tiers),spawns);}});
