"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),zlib=require("node:zlib"),crypto=require("node:crypto");
const file=n=>path.join(__dirname,n),read=n=>fs.readFileSync(file(n),"utf8"),hash=v=>crypto.createHash("sha256").update(JSON.stringify(v)).digest("hex");
function marker(k){return ["/* VORVIK_DATA_"+k+"_BEGIN\n","\nVORVIK_DATA_"+k+"_END */"];}
function locate(src,k){const [a,b]=marker(k),i=src.indexOf(a),j=src.indexOf(b,i+a.length);if(i<0||j<0||src.indexOf(a,i+1)>=0)throw Error("Missing or duplicate block "+k);return [i+a.length,j];}
function data(src,k){const [i,j]=locate(src,k);return JSON.parse(src.slice(i,j));}
function set(src,k,value){const [i,j]=locate(src,k);return src.slice(0,i)+JSON.stringify(value)+src.slice(j);}
function packed(value){return {encoding:"gzip-json-v1",gzip:zlib.gzipSync(JSON.stringify(value),{level:9}).toString("base64")};}
function main(){
 let server=read("server.cjs"),assets=read("central-assets.js"),before={server:Buffer.byteLength(server),assets:Buffer.byteLength(assets)};
 const decode=new Function("require","Buffer",server.split("\n").find(l=>l.startsWith("function decodeVorvikStaticValue("))+"\nreturn decodeVorvikStaticValue;")(require,Buffer);
 const originalEquipment=decode(data(assets,"EQUIPMENT")),maps=data(assets,"HUNT_NATIVE_A"),originalOther={};for(const k of ["ITEMS_B","PASSIVE_GEAR","TIMED_GEAR","EXCLUDED_EQUIPMENT"])originalOther[k]=hash(data(assets,k));
 assets=set(assets,"EQUIPMENT",packed(originalEquipment));
 const migrated={};
 for(const [variable,bonus,key] of [["importedCoreGear","importedCoreBonuses","CORE_GEAR"],["importedSpecialGear","importedSpecialBonuses","SPECIAL_GEAR"]]){
   const line=server.split("\n").find(l=>l.startsWith(" const "+variable+"="));assert.ok(line,"Missing "+variable);
   const loaded=" const "+variable+'=readVorvikStaticData("ilhama-central-assets.js","'+key+'").gear,'+bonus+'=readVorvikStaticData("ilhama-central-assets.js","'+key+'").bonuses;';
   if(line===loaded){migrated[key]=decode(data(assets,key));continue;}
   const prefix=" const "+variable+"=",separator=","+bonus+"=",i=line.indexOf(separator);assert.ok(i>prefix.length&&line.endsWith(";"));
   const value={gear:JSON.parse(line.slice(prefix.length,i)),bonuses:JSON.parse(line.slice(i+separator.length,-1))},[a,b]=marker(key);assert.ok(!assets.includes(a));migrated[key]=value;
   assets+="\n"+a+JSON.stringify(packed(value))+b+"\n";
   server=server.replace(line,loaded);
 }
 assert.deepEqual(decode(data(assets,"EQUIPMENT")),originalEquipment);
 for(const [k,v] of Object.entries(migrated))assert.deepEqual(decode(data(assets,k)),v);
 assert.deepEqual(data(assets,"HUNT_NATIVE_A"),maps);
 for(const [k,v] of Object.entries(originalOther))assert.equal(hash(data(assets,k)),v);
 assert.deepEqual(decode([1,2,3]),[1,2,3]);assert.throws(()=>decode({encoding:"gzip-json-v1",gzip:"!"}));
 const after={server:Buffer.byteLength(server),assets:Buffer.byteLength(assets)};assert.ok(after.server<=1048576&&after.assets<=1048576);new Function(server);new Function(assets);
 fs.writeFileSync(file("server.cjs"),server);fs.writeFileSync(file("central-assets.js"),assets);
 console.log(JSON.stringify({before,after,mapCount:Object.keys(maps).length,gear:Object.fromEntries(Object.entries(migrated).map(([k,v])=>[k,{gear:Object.keys(v.gear).length,bonuses:Object.keys(v.bonuses).length}])),equipmentHash:hash(originalEquipment),mapsHash:hash(maps),roundTrip:true}));
}
if(require.main===module)main();
