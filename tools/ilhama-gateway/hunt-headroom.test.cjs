"use strict";
const fs=require("node:fs"),path=require("node:path"),test=require("node:test"),assert=require("node:assert/strict"),{decode,raw,replace,compact}=require("./compact-hunt-headroom.cjs");
test("headroom compaction preserves decoded gear and every other asset block",()=>{
 const src=fs.readFileSync(path.join(__dirname,"central-assets.js"),"utf8"),{next}=compact(src);
 const keys=[...src.matchAll(/\/\* VORVIK_DATA_(\w+)_BEGIN\n/g)].map(m=>m[1]);
 for(const k of keys)assert.deepEqual(decode(raw(next,k)),decode(raw(src,k)),k);
 const strip=v=>v.replace(/\/\* VORVIK_DATA_(PASSIVE_GEAR|TIMED_GEAR)_BEGIN\n[\s\S]*?\nVORVIK_DATA_\1_END \*\//g,"");
 assert.equal(strip(src),strip(next));assert.equal(compact(next).next,next);
 for(const k of ["PASSIVE_GEAR","TIMED_GEAR"]){const rows=decode(raw(next,k)),changed=replace(next,k,rows.slice(0,-1));assert.equal(raw(changed,k).encoding,"gzip-json-v1");assert.deepEqual(decode(raw(changed,k)),rows.slice(0,-1));}
 const server=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),line=server.split("\n").find(l=>l.startsWith("function decodeVorvikStaticValue(")),runtime=new Function("require","Buffer",line+"\nreturn decodeVorvikStaticValue;")(require,Buffer);
 for(const k of ["PASSIVE_GEAR","TIMED_GEAR"])assert.deepEqual(runtime(raw(next,k)),decode(raw(src,k)));
});
