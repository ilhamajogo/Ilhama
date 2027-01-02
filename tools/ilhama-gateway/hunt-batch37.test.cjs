"use strict";
const fs=require("node:fs"),path=require("node:path"),test=require("node:test"),assert=require("node:assert/strict");
test("Batch 37 retains observed species and native combat metadata",()=>{
 const s=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),parse=p=>JSON.parse(s.find(l=>l.startsWith(p)).slice(p.length,-1)),specs=parse("const vorvikExtraHuntSpecs="),combat=parse("const vorvikPilotCombat="),refs=JSON.parse(fs.readFileSync(path.join(__dirname,"huntera-reference-75.json"),"utf8")).hunts;
 const audit=JSON.parse(fs.readFileSync(path.join(__dirname,"hunt-catalog-reference.json"),"utf8")).nativeMapBatch37;
 for(const [name,d] of Object.entries(audit.meleeFormula)){assert.equal(combat[name].damage,Math.ceil(d.skill*(d.attack*.05)+d.attack*.5));assert.equal(combat[name].minDamage,0);}
 assert.equal(combat["Plaguesmith"].interval,1500);assert.equal(combat["Medusa"].meleePoison.totalDamage,840);
 const f=new Function(s.filter(l=>l.startsWith("const vorvikPullModes=")||l.startsWith("function vorvikPullSpawns(")).join("\n")+"\nreturn vorvikPullSpawns;")();
 for(const id of ["behemoth-quarry","magician-quarter","banuta-ruins","seacrest-caves"]){const ref=refs.find(x=>x.id===id),spec=specs.find(x=>x.id===id);assert.ok(ref);for(const name of ref.monsters){assert.ok(combat[name]?.source?.endsWith(".lua"),name);assert.ok(Number.isInteger(combat[name].raceId));}if(!spec){assert.notEqual(ref.stage,"validated-native-map");continue;}assert.deepEqual(spec.monsters,ref.monsters);assert.deepEqual(f(spec.monsters.map(name=>({name})),"cautious",spec.tiers).map(x=>x.name),ref.observed.cautious);}
});
