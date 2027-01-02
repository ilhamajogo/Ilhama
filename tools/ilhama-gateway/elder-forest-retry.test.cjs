"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {candidateRegions,selectSourceSpawns,eligibleSpawns}=require("./extract-native-hunts.cjs");
test("woodland retry derives bounded candidate windows from nearby original spawns",()=>{
 const spec={id:"elder-forest",monsters:["Forest Fury","Emerald Damselfly","Marsh Stalker"],regions:[[1000,1000,10]],minSpawns:4,curated:true};
 const make=(name,x,y,z=10)=>({name,x,y,z,respawnSeconds:60});
 const all=[make("Forest Fury",1080,1050),make("Emerald Damselfly",1083,1053),make("Marsh Stalker",1086,1056),make("Marsh Stalker",1088,1058),make("Forest Fury",2000,2000),make("Emerald Damselfly",2001,2001),make("Marsh Stalker",2002,2002),make("Marsh Stalker",2003,2003)];
 const rows=candidateRegions(all,spec),extra=rows.slice(1);
 assert.ok(extra.length>0&&extra.length<=36);assert.deepEqual(rows,candidateRegions(all,spec));
 for(const r of extra){assert.equal(r.maxX-r.minX,54);assert.equal(r.maxY-r.minY,41);assert.ok(eligibleSpawns(selectSourceSpawns(all,r,spec).spawns,spec));assert.ok(r.minX<1200);}
 assert.equal(candidateRegions(all.filter(m=>m.name!=="Forest Fury"),spec).length,1);
});
