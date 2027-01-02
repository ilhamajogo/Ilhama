"use strict";
const fs=require("node:fs"),path=require("node:path"),test=require("node:test"),assert=require("node:assert/strict"),{selectConnected}=require("./extract-rat-cellars.cjs"),read=f=>fs.readFileSync(path.join(__dirname,f),"utf8");
test("Recovery never opens unidentified tiles or relocates monsters",()=>{
 const spawns=[{name:"A",x:102,y:102,z:8,respawnSeconds:60,radius:1},{name:"A",x:103,y:103,z:8,respawnSeconds:60,radius:1}],region={minX:100,maxX:114,minY:100,maxY:114,z:8,spawns,minSpawns:2,requiredSpecies:["A"],recovery:true,closedUnknown:true},source={tiles:Array.from({length:225},(_,i)=>({x:100+i%15,y:100+Math.floor(i/15),inlineItems:[i===0?999:1],items:[],flags:null,houseId:null,attributesFullyDecoded:true}))},terrain={1:[{mapFlags:{ground:true,solid:false,sight:false,avoid:false}}]};
 assert.equal(selectConnected({...region,closedUnknown:false},source,terrain),null);const v=selectConnected(region,source,terrain);assert.ok(v?.valid);assert.deepEqual(v.omittedClosedUnknownTiles,[{x:100,y:100,ids:[999]}]);assert.ok(!v.tiles.some(t=>t.x===0&&t.y===0));assert.ok(v.spawns.every(m=>spawns.some(s=>s.name===m.name&&s.x===m.x&&s.y===m.y&&s.respawnSeconds===m.respawnSeconds)));
 source.tiles[32].flags=1;assert.equal(selectConnected(region,source,terrain),null);
});
test("Recovery catalogue remains atomic and Rat Cellars packed data is recognized",()=>{
 const server=read("server.cjs").split("\n"),parse=p=>JSON.parse(server.find(l=>l.startsWith(p)).slice(p.length,-1)),groups=parse("const vorvikHuntGroups="),specs=parse("const vorvikExtraHuntSpecs="),refs=JSON.parse(read("huntera-reference-75.json")).hunts,planned=JSON.parse(read("hunt-catalog-reference.json")).nativeMapBatch52.groups;
 for(const g of planned){const ref=refs.find(r=>r.id===g.id),registered=groups.find(r=>r.id===g.id),members=g.areas.map(a=>specs.find(s=>s.id===a.id));if(!registered){assert.ok(members.every(x=>!x));assert.notEqual(ref.stage,"validated-native-map");continue;}assert.ok(members.every(Boolean));assert.deepEqual([...new Set(members.flatMap(m=>m.monsters))].sort(),ref.monsters.slice().sort());assert.equal(ref.stage,"validated-native-map");}
 const {decode,raw}=require("./compact-hunt-headroom.cjs"),r=decode(raw(read("native-world.js"),"HUNT_RAT_CELLARS"));assert.equal(r.valid,true);assert.equal(r.schema,1);assert.ok(r.spawns.every(m=>m.name==="Rat"));
});
