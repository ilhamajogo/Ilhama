"use strict";
const fs=require("node:fs"),path=require("node:path"),test=require("node:test"),assert=require("node:assert/strict");
const {parseSpawns}=require("./extract-hunt-pilot.cjs");
const read=name=>fs.readFileSync(path.join(__dirname,name),"utf8");
const block=(src,key)=>JSON.parse(src.split("/* VORVIK_DATA_"+key+"_BEGIN\n")[1].split("\nVORVIK_DATA_"+key+"_END */")[0]);
const key=m=>JSON.stringify([m.name,m.x,m.y,m.z,m.respawnSeconds,m.radius]);
test("published hunt spawn provenance matches original Canary XML",()=>{
 const original=parseSpawns(read("../../data-otservbr-global/world/otservbr-monster.xml"));
 assert.ok(original.length>1000);
 const keys=new Set(original.map(key));
 const line=read("server.cjs").split("\n").find(l=>l.startsWith("function decodeVorvikHunt("));
 assert.ok(line);
 const decode=new Function("require",line+"\nreturn decodeVorvikHunt;")(require);
 const native=read("native-world.js"),packed=require("./hunt-storage.cjs").mergeMaps(read("central-assets.js"),native);
 const all=[["canary-pilot",require("./compact-hunt-headroom.cjs").decode(block(native,"HUNT_PILOT"))],["rat-cellars",require("./compact-hunt-headroom.cjs").decode(block(native,"HUNT_RAT_CELLARS"))],...Object.entries(packed).map(([id,v])=>[id,decode(v)])];
 let verified=0,adaptations=0;
 const mismatches=[];
 for(const [id,map] of all){assert.ok(map,id);for(const m of map.spawns){
  // Only the six explicitly recorded early pilot additions are exempted.
  if(id==="canary-pilot"&&m.spawnSource==="vorvik-extra"){
   assert.ok(["Bug","Bat"].includes(m.name));adaptations++;continue;
  }
  if(!keys.has(key(m)))mismatches.push({id,name:m.name,x:m.x,y:m.y,z:m.z,respawnSeconds:m.respawnSeconds,radius:m.radius});
  else verified++;
 }}
 console.log(JSON.stringify({maps:all.length,verifiedNativeSpawns:verified,documentedPilotAdditions:adaptations,mismatchCount:mismatches.length,mismatches:mismatches.slice(0,30)}));
 assert.equal(adaptations,6);
 assert.equal(mismatches.length,0,"Source mismatch: "+JSON.stringify(mismatches.slice(0,20)));
});
