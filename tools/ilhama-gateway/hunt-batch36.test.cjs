"use strict";
const fs=require("node:fs"),path=require("node:path"),test=require("node:test"),assert=require("node:assert/strict");
test("Batch 36 retains observed species and native combat timing and chances",()=>{
 const s=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),parse=p=>JSON.parse(s.find(l=>l.startsWith(p)).slice(p.length,-1)),specs=parse("const vorvikExtraHuntSpecs="),combat=parse("const vorvikPilotCombat="),refs=JSON.parse(fs.readFileSync(path.join(__dirname,"huntera-reference-75.json"),"utf8")).hunts;
 for(const name of ["Werehyaena","Werehyaena Shaman"]){assert.equal(combat[name].interval,2000);assert.ok(combat[name].ranged.every(a=>a.interval===2000));}
 const lion=combat["White Lion"];assert.equal(lion.meleeChance,0);assert.equal(lion.ranged.filter(a=>a.chance===0).length,2);assert.equal(lion.ranged.filter(a=>a.chance===100).length,1);assert.ok(s.some(l=>l.includes("(d.meleeChance??100)>0")));
 const f=new Function(s.filter(l=>l.startsWith("const vorvikPullModes=")||l.startsWith("function vorvikPullSpawns(")).join("\n")+"\nreturn vorvikPullSpawns;")();
 for(const id of ["factory-quarter","corrupted-terraces","hyaena-lairs","lion-sanctum"]){const ref=refs.find(x=>x.id===id),spec=specs.find(x=>x.id===id);assert.ok(ref);for(const name of ref.monsters){assert.ok(combat[name]?.source?.endsWith(".lua"),name);assert.ok(Number.isInteger(combat[name].raceId));}if(!spec){assert.notEqual(ref.stage,"validated-native-map");continue;}assert.deepEqual(spec.monsters,ref.monsters);assert.deepEqual(f(spec.monsters.map(name=>({name})),"cautious",spec.tiers).map(x=>x.name),ref.observed.cautious);}
});
