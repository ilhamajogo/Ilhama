"use strict";
const fs=require("node:fs"),path=require("node:path"),test=require("node:test"),assert=require("node:assert/strict");
test("Warzone modes exclude cautious, retain observed species and preserve the full extreme roster",()=>{
 const s=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),parse=p=>JSON.parse(s.find(l=>l.startsWith(p)).slice(p.length,-1)),specs=parse("const vorvikExtraHuntSpecs="),combat=parse("const vorvikPilotCombat="),refs=JSON.parse(fs.readFileSync(path.join(__dirname,"huntera-reference-75.json"),"utf8")).hunts;
 const f=new Function(s.filter(l=>l.startsWith("const vorvikPullModes=")||l.startsWith("function vorvikPullSpawns(")).join("\n")+"\nreturn {vorvikPullSpawns,vorvikPullModes};")();
 const synthetic=Array.from({length:4},(_,i)=>({name:"A",i}));
 assert.equal(f.vorvikPullSpawns(synthetic,"cautious",{},true,null,2).length,0);
 assert.deepEqual(["bold","aggressive","extreme"].map(m=>f.vorvikPullSpawns(synthetic,m,{},true,null,2).length),[2,3,4]);
 assert.deepEqual(["cautious","bold","aggressive"].map(m=>f.vorvikPullSpawns(synthetic,m).length),[2,3,4]);
 for(const id of ["draken-walls","inquisition-arcanum","warzone-1","warzone-2"]){const ref=refs.find(x=>x.id===id),spec=specs.find(x=>x.id===id);assert.ok(ref);for(const name of ref.monsters){assert.ok(combat[name]?.source?.endsWith(".lua"),name);assert.ok(Number.isInteger(combat[name].raceId));}if(!spec){assert.notEqual(ref.stage,"validated-native-map");continue;}assert.deepEqual(spec.monsters,ref.monsters);const raw=spec.monsters.map(name=>({name})),modes=f.vorvikPullModes.filter(([m])=>f.vorvikPullSpawns(raw,m,spec.tiers,spec.fourPulls,spec.fixedPull,spec.minPull).length).map(([m])=>m);assert.deepEqual(modes,ref.modes);assert.deepEqual(f.vorvikPullSpawns(raw,ref.modes[0],spec.tiers,spec.fourPulls,spec.fixedPull,spec.minPull).map(x=>x.name),ref.observed[ref.modes[0]]);}
 assert.ok(s.some(l=>l.includes("tier>=(data.minPull||1)")));assert.ok(s.some(l=>l.includes("map.fixedPull,map.minPull")));
});
