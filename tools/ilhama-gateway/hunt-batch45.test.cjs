"use strict";
const fs=require("node:fs"),path=require("node:path"),test=require("node:test"),assert=require("node:assert/strict");
test("Batch 45 preserves reference rosters and verified melee formulas",()=>{
 const read=f=>fs.readFileSync(path.join(__dirname,f),"utf8"),s=read("server.cjs").split("\n"),parse=p=>JSON.parse(s.find(l=>l.startsWith(p)).slice(p.length,-1)),specs=parse("const vorvikExtraHuntSpecs="),combat=parse("const vorvikPilotCombat="),refs=JSON.parse(read("huntera-reference-75.json")).hunts;
 const audit=JSON.parse(read("hunt-catalog-reference.json")).nativeMapBatch45;
 for(const [name,d] of Object.entries(audit.meleeFormula))assert.equal(combat[name].damage,Math.ceil(d.skill*(d.attack*.05)+d.attack*.5));
 assert.equal(combat.Hellflayer.minDamage,0);assert.equal(combat.Vexclaw.selfHaste.speedChange,320);assert.equal(combat.Grimeleech.selfHaste.duration,4000);
 const f=new Function(s.filter(l=>l.startsWith("const vorvikPullModes=")||l.startsWith("function vorvikPullSpawns(")).join("\n")+"\nreturn vorvikPullSpawns;")();
 for(const id of ["grounds-of-deceit","grounds-of-damnation","halls-of-the-reaper","grounds-of-fire"]){const ref=refs.find(x=>x.id===id),spec=specs.find(x=>x.id===id);assert.ok(ref);for(const name of ref.monsters)assert.ok(combat[name]?.source?.endsWith(".lua"),name);if(!spec){assert.notEqual(ref.stage,"validated-native-map");continue;}assert.deepEqual(spec.monsters,ref.monsters);const raw=spec.monsters.map(name=>({name}));assert.deepEqual(f(raw,"cautious",spec.tiers).map(x=>x.name),ref.observed.cautious);assert.deepEqual(f(raw,"aggressive",spec.tiers).map(x=>x.name),ref.monsters);}
});
