"use strict";
const fs=require("node:fs"),path=require("node:path"),test=require("node:test"),assert=require("node:assert/strict"),z=require("node:zlib"),{pack,palettePack,compress}=require("./extract-native-hunts.cjs"),{mergeMaps}=require("./hunt-storage.cjs"),read=f=>fs.readFileSync(path.join(__dirname,f),"utf8");
test("Palette compression retains exact original tile order, flags and stack values",()=>{
 const server=read("server.cjs"),line=server.split("\n").find(l=>l.startsWith("function decodeVorvikHunt(")),decode=new Function("require",line+"\nreturn decodeVorvikHunt;")(require);
 const raw={id:"fixture",width:55,height:42,tiles:Array.from({length:55*42},(_,i)=>({x:i%55,y:Math.floor(i/55),walk:i%3!==0,flags:i%3===0?1:12,stack:i%3===0?[355,356]:[355,500]}))},p=palettePack(pack(raw));assert.equal(p.tilePalette.length,2);assert.deepEqual(decode(p),raw);assert.deepEqual(decode(compress(pack(raw))),raw);assert.equal(decode({...p,tiles:[[0,99999]]}),null);assert.equal(decode({...p,tiles:[[2310,0]]}),null);assert.equal(decode({...p,tileEncoding:"unknown"}),null);
 const maps=mergeMaps(read("central-assets.js"),read("native-world.js"));let count=0;for(const [id,v] of Object.entries(maps)){const m=decode(v);assert.ok(m,id);assert.deepEqual(decode(palettePack(pack(m))),m,id);count++;}assert.ok(count>=143);
});
