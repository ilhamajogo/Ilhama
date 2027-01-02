"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),{parseSpawns}=require("./extract-hunt-pilot.cjs"),{extract}=require("./extract-quest-map.cjs"),{selectConnected}=require("./extract-rat-cellars.cjs");
const specs=[{"id":"mirrored-nightmare","name":"Mirrored Nightmare","monsters":["Knight's Apparition","Paladin's Apparition","Sorcerer's Apparition","Druid's Apparition","Distorted Phantom","Many Faces"],"recommended":null,"regions":[],"curated":true,"minSpawns":6,"sourceFallback":true,"fourPulls":true,"minPull":3,"topMode":"hardcore"},{"id":"crystal-enigma","name":"Crystal Enigma","monsters":["Noxious Ripptor","Mercurial Menace","Mantosaurus","Shrieking Cry-Stal","Headpecker"],"recommended":null,"regions":[],"curated":true,"minSpawns":5,"sourceFallback":true,"fourPulls":true,"minPull":3,"topMode":"hardcore"},{"id":"monster-graveyard","name":"Monster Graveyard","monsters":["Sulphur Spouter","Undertaker","Sulphider","Stalking Stalk","Nighthunter"],"recommended":null,"regions":[],"curated":true,"minSpawns":5,"sourceFallback":true,"fourPulls":true,"minPull":3,"topMode":"hardcore"},{"id":"sparkling-pools","name":"Sparkling Pools","monsters":["Gore Horn","Hulking Prehemoth","Gorerilla","Emerald Tortoise","Sabretooth"],"recommended":null,"regions":[],"curated":true,"minSpawns":5,"sourceFallback":true,"fourPulls":true,"minPull":3,"topMode":"hardcore"}];
const hash="a80de1dda6a9aca3956a9d5b7fb2e0caebb451570d26853fc21beb40d5f31da2";
function pack(raw){return {...raw,tiles:raw.tiles.map(t=>[t.x,t.y,t.walk?1:0,t.flags??null,t.stack])};}
// Select the smallest lossless gzip encoding without changing the runtime data format.
function compactGzip(json){
 const zlib=require("node:zlib"),bytes=Buffer.from(json,"utf8");
 let best=zlib.gzipSync(bytes,{level:9});
 for(const memLevel of [7,8,9])for(const strategy of [zlib.constants.Z_DEFAULT_STRATEGY,zlib.constants.Z_FILTERED]){
  const candidate=zlib.gzipSync(bytes,{level:9,memLevel,strategy});
  if(candidate.length<best.length)best=candidate;
 }
 if(!zlib.gunzipSync(best).equals(bytes))throw Error("Gzip round trip failed");
 return best.toString("base64");
}
function compress(packed){const z=require("node:zlib"),json=JSON.stringify(packed),bytes=Buffer.from(json,"utf8"),gzip=compactGzip(json),br=z.brotliCompressSync(bytes,{params:{[z.constants.BROTLI_PARAM_QUALITY]:9,[z.constants.BROTLI_PARAM_MODE]:z.constants.BROTLI_MODE_TEXT,[z.constants.BROTLI_PARAM_SIZE_HINT]:bytes.length}}).toString("base64");if(!z.brotliDecompressSync(Buffer.from(br,"base64"),{maxOutputLength:524288}).equals(bytes))throw Error("Brotli round trip failed");return br.length<gzip.length?{br}:{gzip};}
function eligibleSpawns(spawns,spec){return spawns.length>=(spec.minSpawns??8)&&spawns.length<=32&&spawns.every(m=>spec.monsters.includes(m.name)&&Number.isSafeInteger(m.respawnSeconds)&&m.respawnSeconds>=1&&m.respawnSeconds<=3600)&&spec.monsters.every(name=>spawns.some(m=>m.name===name));}
function selectSourceSpawns(all,region,spec){const original=all.filter(m=>m.z===region.z&&m.x>=region.minX&&m.x<=region.maxX&&m.y>=region.minY&&m.y<=region.maxY),spawns=spec.curated?original.filter(m=>spec.monsters.includes(m.name)):original;return {...region,spawns,omittedOtherSpecies:original.length-spawns.length,minSpawns:spec.minSpawns??8,requiredSpecies:spec.monsters};}
// Retry the missing woodland area using actual source-spawn anchors, never invented spawn positions.
function candidateRegions(all,spec){
 const fixed=spec.regions.map(([minX,minY,z],i)=>({id:spec.id+"-fixed-"+i,minX,maxX:minX+54,minY,maxY:minY+41,z,required:[]}));
 const local=all.filter(m=>spec.monsters.includes(m.name)&&spec.regions.some(([x,y,z])=>Math.abs(m.z-z)<=1&&Math.abs(m.x-(x+27))<=125&&Math.abs(m.y-(y+21))<=125));
 const source=spec.sourceFallback?all.filter(m=>spec.monsters.includes(m.name)):local;
 const frequencies=Object.fromEntries(spec.monsters.map(name=>[name,source.filter(m=>m.name===name).length]));
 const rare=[...spec.monsters].sort((a,b)=>frequencies[a]-frequencies[b])[0],seen=new Set(fixed.map(r=>[r.minX,r.minY,r.z].join(","))),ranked=[];
 for(const anchor of source.filter(m=>m.name===rare)){
  for(const dx of [8,18,27,36,46])for(const dy of [6,14,21,28,35]){
   const minX=anchor.x-dx,minY=anchor.y-dy,z=anchor.z,key=[minX,minY,z].join(",");
   if(seen.has(key))continue;seen.add(key);
   const region={id:spec.id+"-source-"+ranked.length,minX,maxX:minX+54,minY,maxY:minY+41,z,required:[]};
   const spawns=source.filter(m=>m.z===z&&m.x>=region.minX&&m.x<=region.maxX&&m.y>=region.minY&&m.y<=region.maxY);
   if(!eligibleSpawns(spawns,spec))continue;
   const balance=Math.min(...spec.monsters.map(name=>spawns.filter(m=>m.name===name).length));
   const distance=spec.regions.length?Math.min(...spec.regions.map(([x,y,floor])=>Math.abs(minX-x)+Math.abs(minY-y)+60*Math.abs(z-floor))):0;ranked.push({region,balance,count:spawns.length,distance});
  }
 }
 ranked.sort((a,b)=>(a.distance>180)-(b.distance>180)||b.balance-a.balance||b.count-a.count||a.distance-b.distance||a.region.z-b.region.z||a.region.minX-b.region.minX||a.region.minY-b.region.minY);
 const chosen=[];
 const pick=(pool,limit)=>{let count=0;for(const {region:r} of pool){if(chosen.some(p=>p.z===r.z&&Math.abs(p.minX-r.minX)<8&&Math.abs(p.minY-r.minY)<8))continue;chosen.push(r);if(++count===limit)break;}};
 if(spec.sourceFallback){pick(ranked.filter(v=>v.distance<=180),24);pick(ranked.filter(v=>v.distance>180),12);}else pick(ranked,36);
 return [...fixed,...chosen];
}
function compactItemRows(src){const start="/* VORVIK_DATA_ITEMS_B_BEGIN\n",end="\nVORVIK_DATA_ITEMS_B_END */",i=src.indexOf(start),j=src.indexOf(end,i+start.length);if(i<0||j<0||src.indexOf(start,i+1)>=0)throw Error("Missing or duplicate items marker");const original=JSON.parse(src.slice(i+start.length,j)),zlib=require("node:zlib"),decode=v=>v?.encoding==="gzip-json-v1"?JSON.parse(zlib.gunzipSync(Buffer.from(v.gzip,"base64"),{maxOutputLength:2097152}).toString("utf8")):v,rows=decode(original);if(!Array.isArray(rows))throw Error("Invalid item rows");const json=JSON.stringify(rows);if(Buffer.byteLength(json)>2097152)throw Error("Item decoder output limit");const packed={encoding:"gzip-json-v1",gzip:compactGzip(json)};if(packed.gzip.length>1048576||JSON.stringify(decode(packed))!==json)throw Error("Item compaction failed round trip");const next=src.slice(0,i+start.length)+JSON.stringify(packed)+src.slice(j);console.log(JSON.stringify({itemRows:rows.length,itemHash:require("node:crypto").createHash("sha256").update(json).digest("hex"),before:Buffer.byteLength(src),after:Buffer.byteLength(next),roundTrip:true}));return next;}
function main(){
 const [mapFile,spawnFile,appearanceFile]=process.argv.slice(2),bytes=fs.readFileSync(mapFile);if(bytes.length!==184776037||crypto.createHash("sha256").update(bytes).digest("hex")!==hash)throw Error("Unexpected map release");
 const all=parseSpawns(fs.readFileSync(spawnFile,"utf8")),server=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),a=server.indexOf("function vorvikFields(buf)"),b=server.indexOf("function vorvikBitmap(",a);
 const catalog=new Function("vorvikOutfitByLook",server.slice(a,b)+"\nreturn vorvikAppearanceCatalog;")(new Map()),appearance=fs.readFileSync(appearanceFile),lines=server.split("\n"),validate=new Function("require",lines.find(l=>l.startsWith("const vorvikPilotCombat="))+"\n"+lines.find(l=>l.startsWith("function validateVorvikHuntPilot("))+"\n"+lines.find(l=>l.startsWith("function decodeVorvikHunt("))+"\nreturn {validateVorvikHuntPilot,decodeVorvikHunt};")(require);
 const seacrest=all.filter(m=>m.name==="Seacrest Serpent");console.log(JSON.stringify({pendingSourceDiagnostic:"seacrest-caves",sourceCount:seacrest.length,byFloor:seacrest.reduce((o,m)=>(o[m.z]=(o[m.z]||0)+1,o),{}),coordinates:seacrest.slice(0,100).map(({x,y,z,respawnSeconds})=>({x,y,z,respawnSeconds}))}));
 const priorMaps=require("./hunt-storage.cjs").mergeMaps(fs.readFileSync(path.join(__dirname,"central-assets.js"),"utf8"),fs.readFileSync(path.join(__dirname,"native-world.js"),"utf8"));
 const output={};
 for(const h of [{"id":"warzone-4","monsters":["Chasm Spawn","Elder Wyrm","Mole","Drillworm"]},{"id":"warzone-5","monsters":["Cave Devourer","Tunnel Tyrant","High Voltage Elemental"]},{"id":"warzone-6","monsters":["Diremaw","Deepworm"]},{"id":"pits-of-inferno","monsters":["Phantasm","Betrayed Wraith","Hand of Cursed Fate","Plaguesmith","Blightwalker","Dark Torturer","Hellfire Fighter","Son of Verminor","Defiler","Lost Soul","Banshee","Hellhound","Demon","Destroyer","Fury","Juggernaut","Lich","Undead Dragon"]},{"id":"lion-bastion","monsters":["Usurper Archer","Usurper Knight","Usurper Warlock","Chicken"]},{"id":"catacombs","monsters":["Hellspawn","Grim Reaper","Demon","Destroyer","Dark Torturer","Juggernaut"]},{"id":"ebb-and-flow","monsters":["Turbulent Elemental","Bony Sea Devil","Capricious Phantom","Hazardous Phantom"]}]){console.log(JSON.stringify({pendingSourceDiagnostic:h.id,sourceCounts:Object.fromEntries(h.monsters.map(n=>[n,all.filter(m=>m.name===n).length])),floors:Object.fromEntries(h.monsters.map(n=>[n,[...new Set(all.filter(m=>m.name===n).map(m=>m.z))].sort((a,b)=>a-b)]))}));}
 function distinctRegion(r,other){if(!other)return true;const [x,y,z]=other.origin;return r.z!==z||r.maxX<x||r.minX>=x+other.width||r.maxY<y||r.minY>=y+other.height;}
 for(const spec of specs){
  const avoid=(spec.distinctFrom||[]).map(id=>validate.decodeVorvikHunt(output[id]||priorMaps[id])).filter(Boolean);
  if((spec.distinctFrom||[]).length!==avoid.length){console.log(spec.id+": paired region not yet validated");continue;}
  const regions=candidateRegions(all,spec).filter(r=>avoid.every(m=>distinctRegion(r,m))).map(r=>selectSourceSpawns(all,r,spec)).filter(r=>eligibleSpawns(r.spawns,spec));
  if(!regions.length){console.log(spec.id+": no candidate");console.log(JSON.stringify({id:spec.id,sourceSpecies:Object.fromEntries(spec.monsters.map(n=>[n,all.filter(m=>m.name===n).length]))}));continue;}
  const data=extract(bytes,regions),ids=[...new Set([355,356,...data.regions.flatMap(r=>r.tiles.flatMap(t=>[...t.inlineItems,...t.items.map(i=>i.id)]))])],terrain=catalog(appearance,ids,1);
  if(!terrain[356]?.[0]?.mapFlags?.solid)throw Error("Wall sprite unavailable");
  const results=regions.map((r,i)=>{const v=selectConnected(r,data.regions[i],terrain);console.log(r.id+": "+(v?v.spawns.length+" monsters; "+v.connectedWalkableTiles+" walkable":"rejected"));return v?{...v,omittedOtherSpecies:r.omittedOtherSpecies}:null;}).filter(Boolean).sort((a,b)=>b.spawns.length-a.spawns.length||b.connectedWalkableTiles-a.connectedWalkableTiles);
  if(!results.length){console.log(spec.id+": no connected area");continue;}
  for(const selected of results){if(!eligibleSpawns(selected.spawns,spec))continue;const raw={schema:1,status:"validated-static-preview",mapRelease:"Canary v3.6.1",mapSha256:hash,spawnSource:"data-otservbr-global/world/otservbr-monster.xml",appearanceSource:"data/items/appearances.dat",id:spec.id,revision:2,...selected,limitations:["Original single-floor map and spawn records; disconnected spawns and non-target species may be omitted for curated hunts. Unsupported transitions are cleaned at runtime. Outer wall is a VorviK adaptation."]};
  const packed=pack(raw);if(!validate.validateVorvikHuntPilot(validate.decodeVorvikHunt(packed))){console.log(spec.id+": candidate rejected by runtime validator");continue;}output[spec.id]=packed;console.log(JSON.stringify({id:raw.id,origin:raw.origin,spawns:raw.spawns.length,walkable:raw.connectedWalkableTiles,respawn:[...new Set(raw.spawns.map(m=>m.respawnSeconds))],counts:raw.spawns.reduce((o,m)=>(o[m.name]=(o[m.name]||0)+1,o),{}),omittedOtherSpecies:raw.omittedOtherSpecies}));break;}
 }
 const recoveryGroups=[];for(const g of recoveryGroups){if(g.areas.some(id=>!output[id])){for(const id of g.areas)delete output[id];console.log("Incomplete group preserved as pending: "+g.id);}}
 const missing=specs.filter(spec=>!output[spec.id]).map(spec=>spec.id);if(!Object.keys(output).length)throw Error("No validated native maps; existing maps preserved");if(missing.length)console.log("Pending validation: "+missing.join(", "));
 const file=path.join(__dirname,"central-assets.js"),nativeFile=path.join(__dirname,"native-world.js"),src=fs.readFileSync(file,"utf8"),native=fs.readFileSync(nativeFile,"utf8"),{mergeMaps,distribute}=require("./hunt-storage.cjs");
 const existing=mergeMaps(src,native);if(missing.length&&Object.keys(output).some(id=>Object.hasOwn(existing,id)))throw Error("Incomplete replacement batch; existing maps preserved");const merged={...existing,...output};for(const [id,value] of Object.entries(merged)){const raw=validate.decodeVorvikHunt(value);if(!validate.validateVorvikHuntPilot(raw))throw Error("Cannot repack "+id);const compact=compress(pack(raw)),restored=validate.decodeVorvikHunt(compact);if(JSON.stringify(raw)!==JSON.stringify(restored)||!validate.validateVorvikHuntPilot(restored))throw Error("Compression changed map "+id);merged[id]=compact;}const [next,nextNative]=distribute(compactItemRows(src),native,merged);
 console.log(JSON.stringify({assetBytes:Buffer.byteLength(next),nativeBytes:Buffer.byteLength(nextNative),limitBytes:1048576,headroomBytes:1048576-Buffer.byteLength(next),nativeHeadroomBytes:1048576-Buffer.byteLength(nextNative)}));if(Buffer.byteLength(next)>1048576||Buffer.byteLength(nextNative)>1048576)throw Error("Deployment size limit");fs.writeFileSync(file,next);fs.writeFileSync(nativeFile,nextNative);
}
if(require.main===module)main();module.exports={pack,compress,eligibleSpawns,selectSourceSpawns,compactItemRows,candidateRegions,compactGzip};
