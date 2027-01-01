"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),{parseSpawns}=require("./extract-hunt-pilot.cjs"),{extract}=require("./extract-quest-map.cjs"),{selectConnected}=require("./extract-rat-cellars.cjs");
const specs=[{"id":"rotworm-caves","name":"Rotworm Caves","monsters":["Rotworm"],"recommended":8,"regions":[[33108,32421,8],[33113,32404,8],[33285,32307,8],[33200,31827,9],[33218,31891,9],[33213,31891,8],[33095,32079,8],[33193,32273,8],[33132,32408,8],[32206,32804,9],[32328,31800,10],[33132,32403,9],[33197,32253,8],[33265,32297,8],[33002,32343,8],[33205,31847,9]]},{"id":"dwarf-mines","name":"Dwarf Mines","monsters":["Dwarf"],"recommended":8,"regions":[[32024,31942,10],[32012,31923,10],[32045,31932,10],[32492,31943,8],[32014,31905,10],[32019,31951,11]]}];
const hash="a80de1dda6a9aca3956a9d5b7fb2e0caebb451570d26853fc21beb40d5f31da2";
function pack(raw){return {...raw,tiles:raw.tiles.map(t=>[t.x,t.y,t.walk?1:0,t.flags??null,t.stack])};}
function compress(packed){return {gzip:require("node:zlib").gzipSync(JSON.stringify(packed)).toString("base64")};}
function eligibleSpawns(spawns,spec){return spawns.length>=8&&spawns.length<=32&&spawns.every(m=>spec.monsters.includes(m.name)&&Number.isSafeInteger(m.respawnSeconds)&&m.respawnSeconds>=1&&m.respawnSeconds<=3600)&&spec.monsters.every(name=>spawns.some(m=>m.name===name));}
function main(){
 const [mapFile,spawnFile,appearanceFile]=process.argv.slice(2),bytes=fs.readFileSync(mapFile);if(bytes.length!==184776037||crypto.createHash("sha256").update(bytes).digest("hex")!==hash)throw Error("Unexpected map release");
 const all=parseSpawns(fs.readFileSync(spawnFile,"utf8")),server=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),a=server.indexOf("function vorvikFields(buf)"),b=server.indexOf("function vorvikBitmap(",a);
 const catalog=new Function("vorvikOutfitByLook",server.slice(a,b)+"\nreturn vorvikAppearanceCatalog;")(new Map()),appearance=fs.readFileSync(appearanceFile),lines=server.split("\n"),validate=new Function("require",lines.find(l=>l.startsWith("const vorvikPilotCombat="))+"\n"+lines.find(l=>l.startsWith("function validateVorvikHuntPilot("))+"\n"+lines.find(l=>l.startsWith("function decodeVorvikHunt("))+"\nreturn {validateVorvikHuntPilot,decodeVorvikHunt};")(require);
 const output={};
 for(const spec of specs){
  const regions=spec.regions.map(([minX,minY,z],i)=>({id:spec.id+"-"+i,minX,maxX:minX+54,minY,maxY:minY+41,z,required:[]})).map(r=>({...r,spawns:all.filter(m=>m.z===r.z&&m.x>=r.minX&&m.x<=r.maxX&&m.y>=r.minY&&m.y<=r.maxY)})).filter(r=>eligibleSpawns(r.spawns,spec));
  if(!regions.length){console.log(spec.id+": no candidate");continue;}
  const data=extract(bytes,regions),ids=[...new Set([355,356,...data.regions.flatMap(r=>r.tiles.flatMap(t=>[...t.inlineItems,...t.items.map(i=>i.id)]))])],terrain=catalog(appearance,ids,1);
  if(!terrain[356]?.[0]?.mapFlags?.solid)throw Error("Wall sprite unavailable");
  const results=regions.map((r,i)=>{const v=selectConnected(r,data.regions[i],terrain);console.log(r.id+": "+(v?v.spawns.length+" monsters; "+v.connectedWalkableTiles+" walkable":"rejected"));return v;}).filter(Boolean).sort((a,b)=>b.spawns.length-a.spawns.length||b.connectedWalkableTiles-a.connectedWalkableTiles);
  if(!results.length){console.log(spec.id+": no connected area");continue;}
  for(const selected of results){if(!eligibleSpawns(selected.spawns,spec))continue;const raw={schema:1,status:"validated-static-preview",mapRelease:"Canary v3.6.1",mapSha256:hash,spawnSource:"data-otservbr-global/world/otservbr-monster.xml",appearanceSource:"data/items/appearances.dat",id:spec.id,revision:2,...selected,limitations:["Original single-floor map and spawn records; disconnected spawns omitted. Unsupported transitions are cleaned at runtime. Outer wall is a VorviK adaptation."]};
  const packed=pack(raw);if(!validate.validateVorvikHuntPilot(validate.decodeVorvikHunt(packed))){console.log(spec.id+": candidate rejected by runtime validator");continue;}output[spec.id]=packed;console.log(JSON.stringify({id:raw.id,origin:raw.origin,spawns:raw.spawns.length,walkable:raw.connectedWalkableTiles,respawn:[...new Set(raw.spawns.map(m=>m.respawnSeconds))],counts:raw.spawns.reduce((o,m)=>(o[m.name]=(o[m.name]||0)+1,o),{})}));break;}
 }
 if(!Object.keys(output).length)throw Error("No validated maps, no release");
 const file=path.join(__dirname,"central-assets.js"),src=fs.readFileSync(file,"utf8"),start="/* VORVIK_DATA_HUNT_NATIVE_A_BEGIN\n",end="\nVORVIK_DATA_HUNT_NATIVE_A_END */",i=src.indexOf(start),j=src.indexOf(end,i+start.length);if(i<0||j<0)throw Error("Missing data marker");
 const existing=JSON.parse(src.slice(i+start.length,j)),merged={...existing,...output};for(const [id,value] of Object.entries(merged)){const raw=validate.decodeVorvikHunt(value);if(!validate.validateVorvikHuntPilot(raw))throw Error("Cannot repack "+id);const compact=compress(pack(raw)),restored=validate.decodeVorvikHunt(compact);if(JSON.stringify(raw)!==JSON.stringify(restored)||!validate.validateVorvikHuntPilot(restored))throw Error("Compression changed map "+id);merged[id]=compact;}const next=src.slice(0,i+start.length)+JSON.stringify(merged)+src.slice(j);
 if(Buffer.byteLength(next)>1048576)throw Error("Deployment size limit");fs.writeFileSync(file,next);
}
if(require.main===module)main();module.exports={pack,compress,eligibleSpawns};
