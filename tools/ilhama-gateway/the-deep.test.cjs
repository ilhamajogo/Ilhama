"use strict";
const fs=require("node:fs"),path=require("node:path"),test=require("node:test"),assert=require("node:assert/strict");
test("The Deep cautious and aggressive rosters retain the reference species",()=>{
 const s=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8").split("\n"),p="const vorvikExtraHuntSpecs=",spec=JSON.parse(s.find(l=>l.startsWith(p)).slice(p.length,-1)).find(x=>x.id==="the-deep");
 if(!spec)return;const f=new Function(s.filter(l=>l.startsWith("const vorvikPullModes=")||l.startsWith("function vorvikPullSpawns(")).join("\n")+"\nreturn vorvikPullSpawns;")();
 const raw=spec.monsters.map(name=>({name}));assert.deepEqual(f(raw,"cautious",spec.tiers).map(x=>x.name),["Shark","Deepling Scout"]);assert.deepEqual(f(raw,"aggressive",spec.tiers).map(x=>x.name),spec.monsters);
});
