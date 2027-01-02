"use strict";
const fs=require("node:fs"),path=require("node:path"),test=require("node:test"),assert=require("node:assert/strict");
test("Batch 35 uses native melee skill formula and retains observed cautious species",()=>{
 const s=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),parse=p=>JSON.parse(s.find(l=>l.startsWith(p)).slice(p.length,-1)),specs=parse("const vorvikExtraHuntSpecs="),combat=parse("const vorvikPilotCombat="),refs=JSON.parse(fs.readFileSync(path.join(__dirname,"huntera-reference-75.json"),"utf8")).hunts;
 const audit=JSON.parse(fs.readFileSync(path.join(__dirname,"hunt-catalog-reference.json"),"utf8")).nativeMapBatch35;
 for(const [name,d] of Object.entries(audit.meleeFormula)){assert.equal(combat[name].damage,Math.ceil(d.skill*(d.attack*.05)+d.attack*.5));assert.equal(combat[name].minDamage,0);}
 const f=new Function(s.filter(l=>l.startsWith("const vorvikPullModes=")||l.startsWith("function vorvikPullSpawns(")).join("\n")+"\nreturn vorvikPullSpawns;")();
 for(const id of ["grimvale-warrens","rathleton-minotaur-camp","grimvale-dens","dragon-lord-peak"]){const ref=refs.find(x=>x.id===id),spec=specs.find(x=>x.id===id);assert.ok(ref);for(const name of ref.monsters){assert.ok(combat[name]?.source?.endsWith(".lua"),name);assert.ok(Number.isInteger(combat[name].raceId));}if(!spec){assert.notEqual(ref.stage,"validated-native-map");continue;}assert.deepEqual(spec.monsters,ref.monsters);assert.deepEqual(f(spec.monsters.map(name=>({name})),"cautious",spec.tiers).map(x=>x.name),ref.observed.cautious);}
});
