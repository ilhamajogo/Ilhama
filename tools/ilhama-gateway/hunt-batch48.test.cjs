"use strict";
const fs=require("node:fs"),path=require("node:path"),test=require("node:test"),assert=require("node:assert/strict");
test("Batch 48 preserves old modes, advanced mode boundaries and source rosters",()=>{
 const read=f=>fs.readFileSync(path.join(__dirname,f),"utf8"),s=read("server.cjs").split("\n"),parse=p=>JSON.parse(s.find(l=>l.startsWith(p)).slice(p.length,-1)),specs=parse("const vorvikExtraHuntSpecs="),combat=parse("const vorvikPilotCombat="),refs=JSON.parse(read("huntera-reference-75.json")).hunts;
 const f=new Function(s.filter(l=>l.startsWith("const vorvikPullModes=")||l.startsWith("function vorvikPullSpawns(")).join("\n")+"\nreturn {vorvikPullSpawns,vorvikPullModes};")(),raw=Array.from({length:20},(_,i)=>({name:"A",i}));
 assert.deepEqual(["cautious","bold","aggressive","extreme","awesome","hardcore"].map(m=>f.vorvikPullSpawns(raw,m,{},true,null,2,"hardcore").length),[0,8,12,16,0,20]);
 assert.deepEqual(["aggressive","extreme","hardcore"].map(m=>f.vorvikPullSpawns(raw,m,{},true,null,3,"hardcore").length),[12,16,20]);
 assert.equal(f.vorvikPullSpawns(raw,"hardcore",{},true).length,0);
 for(const id of ["marapur-naga","netherworld","summer-court","winter-court","catacombs","ice-library","fire-library"]){const ref=refs.find(x=>x.id===id),spec=specs.find(x=>x.id===id);assert.ok(ref);for(const name of ref.monsters)assert.ok(combat[name]?.source?.endsWith(".lua"),name);if(!spec){assert.notEqual(ref.stage,"validated-native-map");continue;}assert.deepEqual(spec.monsters,ref.monsters);const raw=spec.monsters.flatMap(name=>Array.from({length:5},(_,i)=>({name,i}))),pull=m=>f.vorvikPullSpawns(raw,m,spec.tiers,spec.fourPulls,spec.fixedPull,spec.minPull,spec.topMode),modes=f.vorvikPullModes.filter(([m])=>pull(m).length).map(([m])=>m);assert.deepEqual(modes,ref.modes);for(const [mode,names] of Object.entries(ref.observed))assert.deepEqual([...new Set(pull(mode).map(m=>m.name))].sort(),names.slice().sort());assert.equal(pull(ref.modes.at(-1)).length,raw.length);}
 const ui=read("browser-files.cjs");assert.ok(ui.includes('"awesome","hardcore"].includes(m.pull)'));
});
