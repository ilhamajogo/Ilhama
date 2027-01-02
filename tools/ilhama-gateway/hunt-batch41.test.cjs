"use strict";
const fs=require("node:fs"),path=require("node:path"),test=require("node:test"),assert=require("node:assert/strict");
test("Batch 41 retains native timing, defensive haste and Asura reference rosters",()=>{
 const read=f=>fs.readFileSync(path.join(__dirname,f),"utf8"),s=read("server.cjs").split("\n"),parse=p=>JSON.parse(s.find(l=>l.startsWith(p)).slice(p.length,-1)),specs=parse("const vorvikExtraHuntSpecs="),combat=parse("const vorvikPilotCombat="),refs=JSON.parse(read("huntera-reference-75.json")).hunts;
 assert.equal(combat["Ripper Spectre"].ranged[1].interval,2800);assert.equal(combat["Ripper Spectre"].ranged[2].interval,3500);assert.equal(combat["Frost Flower Asura"].minDamage,130);assert.equal(combat["Fury"].selfHaste.speedChange,800);assert.equal(combat["Midnight Asura"].ranged[2].interval,4100);
 const f=new Function(s.filter(l=>l.startsWith("const vorvikPullModes=")||l.startsWith("function vorvikPullSpawns(")).join("\n")+"\nreturn vorvikPullSpawns;")();
 for(const id of ["inquisition-battlefield","haunted-cellar","goroma-serpent-caves","asura-palace"]){const ref=refs.find(x=>x.id===id),spec=specs.find(x=>x.id===id);assert.ok(ref);for(const name of ref.monsters)assert.ok(combat[name]?.source?.endsWith(".lua"),name);if(!spec){assert.notEqual(ref.stage,"validated-native-map");continue;}assert.deepEqual(spec.monsters,ref.monsters);const raw=spec.monsters.map(name=>({name}));assert.deepEqual(f(raw,"cautious",spec.tiers).map(x=>x.name),ref.observed.cautious);assert.deepEqual(f(raw,"aggressive",spec.tiers).map(x=>x.name),ref.monsters);}
});
