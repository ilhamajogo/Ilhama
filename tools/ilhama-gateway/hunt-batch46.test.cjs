"use strict";
const fs=require("node:fs"),path=require("node:path"),test=require("node:test"),assert=require("node:assert/strict");
test("Batch 46 preserves source rosters and separates Falcon regions",()=>{
 const read=f=>fs.readFileSync(path.join(__dirname,f),"utf8"),s=read("server.cjs").split("\n"),parse=p=>JSON.parse(s.find(l=>l.startsWith(p)).slice(p.length,-1)),specs=parse("const vorvikExtraHuntSpecs="),combat=parse("const vorvikPilotCombat="),refs=JSON.parse(read("huntera-reference-75.json")).hunts;
 assert.equal(combat.Spectre.meleePoison.totalDamage,300);assert.equal(combat["Falcon Knight"].armor,86);assert.equal(combat["Falcon Paladin"].ranged.length,3);
 const f=new Function(s.filter(l=>l.startsWith("const vorvikPullModes=")||l.startsWith("function vorvikPullSpawns(")).join("\n")+"\nreturn vorvikPullSpawns;")();
 for(const id of ["grounds-of-despair","falcons-eye","falcon-bastion","grounds-of-plague"]){const ref=refs.find(x=>x.id===id),spec=specs.find(x=>x.id===id);assert.ok(ref);for(const name of ref.monsters)assert.ok(combat[name]?.source?.endsWith(".lua"),name);if(!spec){assert.notEqual(ref.stage,"validated-native-map");continue;}assert.deepEqual(spec.monsters,ref.monsters);const raw=spec.monsters.map(name=>({name}));assert.deepEqual(f(raw,"cautious",spec.tiers).map(x=>x.name),ref.observed.cautious);assert.deepEqual(f(raw,"aggressive",spec.tiers).map(x=>x.name),ref.monsters);}
 const packed=require("./hunt-storage.cjs").mergeMaps(read("central-assets.js"),read("native-world.js")),decode=new Function("require",s.find(l=>l.startsWith("function decodeVorvikHunt("))+"\nreturn decodeVorvikHunt;")(require);
 if(packed["falcon-bastion"]){assert.ok(packed["falcons-eye"]);const a=decode(packed["falcons-eye"]),b=decode(packed["falcon-bastion"]),[x,y,z]=a.origin,[u,v,w]=b.origin;assert.ok(z!==w||x+a.width<=u||u+b.width<=x||y+a.height<=v||v+b.height<=y,"Falcon regions overlap");}
});
