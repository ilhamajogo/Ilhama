"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),test=require("node:test"),dir=__dirname;
test("Lizard Steppe uses a complete single catalogue group with all five reference species",()=>{
 const read=f=>fs.readFileSync(path.join(dir,f),"utf8"),server=read("server.cjs"),parse=k=>JSON.parse(server.split("\n").find(l=>l.startsWith(k)).slice(k.length,-1)),specs=parse("const vorvikExtraHuntSpecs="),groups=parse("const vorvikHuntGroups="),group=groups.find(g=>g.id==="lizard-steppe"),ref=JSON.parse(read("huntera-reference-75.json")).hunts.find(r=>r.id==="lizard-steppe");
 assert.ok(group);assert.equal(group.areas.length,3);assert.equal(group.areas[0].id,group.id);assert.deepEqual(group.areas.map(a=>a.id),ref.areas.map(a=>a.id));
 const members=group.areas.map(a=>specs.find(s=>s.id===a.id));assert.ok(members.every(Boolean));assert.deepEqual([...new Set(members.flatMap(s=>s.monsters))].sort(),ref.monsters.slice().sort());assert.ok(members.every(s=>s.recommended===null));
});
