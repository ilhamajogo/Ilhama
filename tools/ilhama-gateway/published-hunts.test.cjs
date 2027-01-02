"use strict";
const fs=require("node:fs"),path=require("node:path"),test=require("node:test"),assert=require("node:assert/strict");
const read=name=>fs.readFileSync(path.join(__dirname,name),"utf8");
function block(src,key){const a="/* VORVIK_DATA_"+key+"_BEGIN\n",b="\nVORVIK_DATA_"+key+"_END */";assert.equal(src.split(a).length,2,key);return JSON.parse(src.split(a)[1].split(b)[0]);}
test("published native hunt catalogue validates every actual map and mode",()=>{
 const lines=read("server.cjs").split("\n"),keys=["const vorvikPilotCombat=","function validateVorvikHuntPilot(","function decodeVorvikHunt(","function vorvikHuntTerrain(","function cleanVorvikHuntTransitions(","const vorvikPullModes=","function vorvikPullSpawns(","function vorvikPullZone(","const vorvikExtraHuntSpecs=","const vorvikHuntGroups=","function groupVorvikHuntCatalog("];
 const f=new Function("require",keys.map(k=>{const l=lines.find(v=>v.startsWith(k));assert.ok(l,k);return l;}).join("\n")+"\nreturn {validateVorvikHuntPilot,decodeVorvikHunt,cleanVorvikHuntTransitions,vorvikPullModes,vorvikPullSpawns,vorvikPullZone,vorvikExtraHuntSpecs,vorvikHuntGroups,groupVorvikHuntCatalog};")(require);
 const assets=read("central-assets.js"),native=read("native-world.js"),packed=require("./hunt-storage.cjs").mergeMaps(assets,native),specs=f.vorvikExtraHuntSpecs;
 assert.ok(Buffer.byteLength(assets)<=1048576&&Buffer.byteLength(native)<=1048576);assert.deepEqual(Object.keys(packed).sort(),specs.map(s=>s.id).sort());
 const all=[{id:"rat-cellars",name:"Rat Cellars",monsters:["Rat"],raw:require("./compact-hunt-headroom.cjs").decode(block(native,"HUNT_RAT_CELLARS"))},...specs.map(s=>({...s,raw:f.decodeVorvikHunt(packed[s.id])})),{id:"canary-pilot",name:"Bug & Bat Cave",monsters:["Bug","Bat"],raw:require("./compact-hunt-headroom.cjs").decode(block(native,"HUNT_PILOT"))}];
 const zones=new Set(),rows=[];
 for(const s of all){const raw=s.raw;assert.ok(raw,s.id);const valid=f.validateVorvikHuntPilot(raw);assert.ok(valid,s.id);const clean=f.cleanVorvikHuntTransitions(valid);assert.ok(f.validateVorvikHuntPilot(clean.map),s.id+" cleaned");assert.deepEqual(clean.map.spawns,raw.spawns);assert.deepEqual(new Set(raw.spawns.map(m=>m.name)),new Set(s.monsters),s.id);
  const pullModes=[];for(const [id,label,tier] of f.vorvikPullModes){const sp=f.vorvikPullSpawns(raw.spawns,id,s.tiers,!!s.fourPulls,s.fixedPull,s.minPull,s.topMode);const expected=s.fixedPull?id===s.fixedPull:tier>=(s.minPull||1)&&(tier<=3||tier===4&&s.fourPulls&&id===(s.topMode==="awesome"?"awesome":"extreme")||tier===5&&s.topMode==="hardcore");
   if(!expected){assert.equal(sp.length,0,s.id+" "+id);continue;}
   assert.ok(sp.length>0,s.id+" empty "+id);assert.ok(sp.every(m=>raw.spawns.includes(m)));const zone=f.vorvikPullZone("hunt-"+s.id,id);assert.ok(!zones.has(zone),zone);zones.add(zone);const counts={};for(const m of sp)counts[m.name]=(counts[m.name]||0)+1;pullModes.push({id,label,zone,counts,total:sp.length});
  }
  assert.equal(pullModes.at(-1).total,raw.spawns.length,s.id);const counts={};for(const m of raw.spawns)counts[m.name]=(counts[m.name]||0)+1;rows.push({id:s.id,name:s.name,monsters:Object.entries(counts).map(([name,count])=>({name,count})),pullModes});
 }
 const grouped=f.groupVorvikHuntCatalog(rows),record=JSON.parse(read("hunt-catalog-reference.json")).nativeCatalogue;
 assert.equal(rows.length,record.totalHunts);assert.equal(zones.size,record.totalModes);assert.equal(grouped.length,record.visibleCatalogueEntries);assert.equal(grouped.reduce((n,r)=>n+r.pullModes.length,0),record.visibleCatalogueModes);
 for(const g of f.vorvikHuntGroups){const row=grouped.find(r=>r.id===g.id);assert.deepEqual(row.areas.map(a=>a.id),g.areas.map(a=>a.id));}
 const elder=grouped.find(r=>r.id==="elder-forest");assert.equal(elder.areas.length,5);assert.equal(elder.pullModes.length,1);assert.equal(elder.pullModes[0].total,52);assert.equal(elder.monsters.length,6);
 console.log(JSON.stringify({physicalMaps:rows.length,visibleHunts:grouped.length,physicalModeZones:zones.size,visibleModes:grouped.reduce((n,r)=>n+r.pullModes.length,0),elderForest:elder.pullModes[0].counts}));
});
