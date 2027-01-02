"use strict";
const fs=require("node:fs"),path=require("node:path"),test=require("node:test"),assert=require("node:assert/strict"),{migrate}=require("./compact-hunt-maps.cjs"),{mergeMaps}=require("./hunt-storage.cjs"),{raw,decode}=require("./compact-hunt-headroom.cjs"),read=f=>fs.readFileSync(path.join(__dirname,f),"utf8");
test("lossless compact map migration preserves all terrain, positions, respawn times and unrelated data",()=>{
 const a=read("central-assets.js"),b=read("native-world.js"),server=read("server.cjs"),line=server.split("\n").find(l=>l.startsWith("function decodeVorvikHunt(")),unpack=new Function("require",line+"\nreturn decodeVorvikHunt;")(require),result=migrate(a,b,server),original=mergeMaps(a,b),updated=mergeMaps(...result.texts);
 assert.deepEqual(Object.keys(updated).sort(),Object.keys(original).sort());for(const id of Object.keys(original))assert.deepEqual(unpack(updated[id]),unpack(original[id]),id);
 for(const k of ["HUNT_PILOT","HUNT_RAT_CELLARS"])assert.deepEqual(decode(raw(result.texts[1],k)),decode(raw(b,k)));
 const strip=s=>s.replace(/\/\* VORVIK_DATA_(HUNT_NATIVE_A|HUNT_NATIVE_B|HUNT_PILOT|HUNT_RAT_CELLARS)_BEGIN\n[\s\S]*?\nVORVIK_DATA_\1_END \*\//g,"").trim();assert.equal(strip(a),strip(result.texts[0]));assert.equal(strip(b),strip(result.texts[1]));
 assert.ok(result.after.every(n=>n<=1048576));assert.ok(result.brotli>0);assert.equal(unpack({br:"invalid"}),null);assert.equal(unpack({br:"a",gzip:"b"}),null);assert.equal(unpack({br:"a".repeat(200001)}),null);
 const z=require("node:zlib"),oversize=z.brotliCompressSync(Buffer.alloc(524289,65)).toString("base64");assert.equal(unpack({br:oversize}),null);
});
