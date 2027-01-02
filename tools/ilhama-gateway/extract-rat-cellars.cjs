"use strict";
// First reference hunt: select one connected underground Rat-only native region.
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),{parseSpawns,validateRegion}=require("./extract-hunt-pilot.cjs"),{extract}=require("./extract-quest-map.cjs");
const candidates=[[32062,32192,8],[32318,32195,8],[32038,32204,8],[32088,32190,8],[32073,32211,8],[31970,32122,11],[32320,32174,8],[31995,32129,11],[32078,32187,9],[32031,32223,8],[32558,32196,15],[31945,32116,11],[32022,32134,11],[31972,32148,11],[31984,32135,9],[31982,32158,9]].map(([minX,minY,z],i)=>({id:"rat-cellars-"+(i+1),minX,maxX:minX+54,minY,maxY:minY+41,z,required:[]}));
const hash="a80de1dda6a9aca3956a9d5b7fb2e0caebb451570d26853fc21beb40d5f31da2";
function recoverySpawns(spawns,required,limit){const groups=new Map(required.map(n=>[n,[]]));for(const m of spawns)groups.get(m.name)?.push(m);const ordered=[...groups.values()].sort((a,b)=>a.length-b.length),selected=new Set();for(let i=0;selected.size<limit;i++){let added=false;for(const g of ordered){if(g[i]&&selected.size<limit){selected.add(g[i]);added=true;}}if(!added)break;}return spawns.filter(m=>selected.has(m));}
function selectConnected(region,source,terrain){
 const key=(x,y)=>x+","+y,walkable=new Set(),unknown=new Set();
 for(const t of source.tiles){let ground=false,blocked=!t.attributesFullyDecoded||!!t.houseId||!!t.flags;for(const id of [...t.inlineItems,...t.items.map(i=>i.id)]){const f=terrain[id]?.[0]?.mapFlags;if(!f){unknown.add(id);blocked=true;continue;}ground||=f.ground;blocked||=f.solid||f.avoid;}if(ground&&!blocked)walkable.add(key(t.x,t.y));}
 if(unknown.size)return null;
 const seen=new Set(),results=[];
 for(const seed of region.spawns){const start=key(seed.x,seed.y);if(!walkable.has(start)||seen.has(start))continue;const queue=[seed],component=new Set([start]);seen.add(start);for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=queue[i].x+dx,y=queue[i].y+dy,k=key(x,y);if(walkable.has(k)&&!component.has(k)){component.add(k);seen.add(k);queue.push({x,y});}}
 const used=new Set(),spawns=region.spawns.filter(m=>{const k=key(m.x,m.y);if(!component.has(k)||used.has(k))return false;used.add(k);return true;});
 if(spawns.length<(region.minSpawns??8)||component.size<(region.recovery?40:100)||region.requiredSpecies?.some(name=>!spawns.some(m=>m.name===name)))continue;const limits=region.recovery?[...new Set([32,24,16,8,Math.max(region.minSpawns??8,region.requiredSpecies?.length||0)].map(n=>Math.min(n,spawns.length)))]:[spawns.length];for(const limit of limits){if(limit<(region.minSpawns??8))continue;const subset=region.recovery?recoverySpawns(spawns,region.requiredSpecies,limit):spawns;const selected=validateRegion({...region,spawns:subset},source,terrain);if(!selected.valid)continue;
 const entry=queue.map(p=>({x:p.x-region.minX,y:p.y-region.minY})).filter(p=>p.x>2&&p.x<selected.width-3&&p.y>2&&p.y<selected.height-3&&selected.spawns.every(m=>Math.max(Math.abs(p.x-m.localX),Math.abs(p.y-m.localY))>=3)).sort((a,b)=>Math.abs(a.x-selected.width/2)+Math.abs(a.y-selected.height/2)-Math.abs(b.x-selected.width/2)-Math.abs(b.y-selected.height/2))[0];
 if(entry){results.push({...selected,entry,omittedDisconnectedSpawns:region.spawns.length-subset.length});break;}}
 }
 return results.sort((a,b)=>b.spawns.length-a.spawns.length||b.connectedWalkableTiles-a.connectedWalkableTiles)[0]||null;
}
function main(){
 const [mapFile,spawnFile,appearanceFile,output]=process.argv.slice(2),bytes=fs.readFileSync(mapFile);if(bytes.length!==184776037||crypto.createHash("sha256").update(bytes).digest("hex")!==hash)throw Error("Unexpected map release");
 const all=parseSpawns(fs.readFileSync(spawnFile,"utf8")),regions=candidates.map(r=>({...r,spawns:all.filter(m=>m.z===r.z&&m.x>=r.minX&&m.x<=r.maxX&&m.y>=r.minY&&m.y<=r.maxY)})).filter(r=>r.spawns.length>=8&&r.spawns.length<=32&&r.spawns.every(m=>m.name==="Rat"));
 const data=extract(bytes,regions),ids=[...new Set([356,...data.regions.flatMap(r=>r.tiles.flatMap(t=>[...t.inlineItems,...t.items.map(i=>i.id)]))])],server=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),a=server.indexOf("function vorvikFields(buf)"),b=server.indexOf("function vorvikBitmap(",a);
 const catalog=new Function("vorvikOutfitByLook",server.slice(a,b)+"\nreturn vorvikAppearanceCatalog;")(new Map()),terrain=catalog(fs.readFileSync(appearanceFile),ids,1);if(!terrain[356]?.[0]?.mapFlags?.solid)throw Error("Missing solid wall sprite");
 const results=regions.map((r,i)=>{const v=selectConnected(r,data.regions[i],terrain);console.log(r.id+": "+(v?v.spawns.length+" rats; "+v.connectedWalkableTiles+" walkable":"rejected"));return v;}).filter(Boolean).sort((a,b)=>b.spawns.length-a.spawns.length||b.connectedWalkableTiles-a.connectedWalkableTiles);
 if(!results.length)throw Error("No connected Rat Cellars candidate");
 const selected=results[0],raw={schema:1,status:"validated-static-preview",mapRelease:"Canary v3.6.1",mapSha256:hash,spawnSource:"data-otservbr-global/world/otservbr-monster.xml",appearanceSource:"data/items/appearances.dat",id:"rat-cellars",revision:2,...selected,limitations:["Original Rat spawns in one connected single-floor region only. Disconnected spawn positions omitted, no fabricated creatures. Outer wall is VorviK renderer adaptation. Quest transitions not implemented."]};
 const lines=server.split("\n"),validate=new Function(lines.find(l=>l.startsWith("const vorvikPilotCombat="))+"\n"+lines.find(l=>l.startsWith("function validateVorvikHuntPilot("))+"\nreturn validateVorvikHuntPilot;")();if(!validate(raw))throw Error("Runtime validation failed");
 fs.writeFileSync(output,JSON.stringify(raw)+"\n",{flag:"wx"});console.log(JSON.stringify({id:raw.id,origin:raw.origin,width:raw.width,height:raw.height,rats:raw.spawns.length,respawn:[...new Set(raw.spawns.map(m=>m.respawnSeconds))],walkable:raw.connectedWalkableTiles,omitted:raw.omittedDisconnectedSpawns}));
}
if(require.main===module)main();module.exports={selectConnected,recoverySpawns};
