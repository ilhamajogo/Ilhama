"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),test=require("node:test"),{mergeMaps,migrate,distribute,put}=require("./hunt-storage.cjs"),{raw,decode}=require("./compact-hunt-headroom.cjs");
const read=f=>fs.readFileSync(path.join(__dirname,f),"utf8");
test("hunt storage migration preserves every map, catalogue row and unrelated asset block",()=>{
 const central=read("central-assets.js"),native=read("native-world.js"),maps=mergeMaps(central,native),result=migrate(central,native);
 assert.deepEqual(mergeMaps(...result.texts),maps);
 for(const k of ["BESTIARY_B","BOSSTIARY_B"])assert.deepEqual(decode(raw(native,k)),decode(raw(result.texts[1],k)));
 const strip=s=>s.replace(/\/\* VORVIK_DATA_(HUNT_NATIVE_A|HUNT_NATIVE_B|BESTIARY_B|BOSSTIARY_B)_BEGIN\n[\s\S]*?\nVORVIK_DATA_\1_END \*\//g,"").trim();
 assert.equal(strip(central),strip(result.texts[0]));assert.equal(strip(native),strip(result.texts[1]));
 assert.deepEqual(migrate(...result.texts).texts,result.texts);
 assert.throws(()=>mergeMaps(put("", "HUNT_NATIVE_A",{a:1}),put("", "HUNT_NATIVE_B",{a:2})),/Duplicate/);
 assert.throws(()=>distribute("x".repeat(1048577),"",{}),/Deployment size limit/);
 const line=read("server.cjs").split("\n").find(l=>l.startsWith("function decodeVorvikStaticValue(")),runtime=new Function("require","Buffer",line+"\nreturn decodeVorvikStaticValue;")(require,Buffer);
 for(const k of ["BESTIARY_B","BOSSTIARY_B"])assert.deepEqual(runtime(raw(result.texts[1],k)),decode(raw(native,k)));
});
