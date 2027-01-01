"use strict";
// Native hunt pilot. No live gameplay or deployment enabled by this tool.
const regions=[[32573,31983,8],[32866,32005,8],[32877,32002,8],[32055,32194,8],[32355,32219,8]].map(([minX,minY,z],i)=>({id:"starter-"+(i+1),minX,maxX:minX+28,minY,maxY:minY+21,z,required:[]}));
const allowed=new Set(["Rat","Bat","Bug","Cave Rat","Spider","Troll","Wolf"]),next=new Set(["Rat","Bat","Bug"]);
function parseSpawns(xml){
 const list=[];let center;
 for(const m of xml.matchAll(/<monster\s+(?:centerx="(\d+)" centery="(\d+)" centerz="(\d+)" radius="(\d+)"|name="([^"]+)" x="(-?\d+)" y="(-?\d+)" z="(\d+)" spawntime="(\d+)")/g)){
  if(m[1])center={x:+m[1],y:+m[2],z:+m[3],radius:+m[4]};
  else{if(!center)throw Error("Missing spawn center");list.push({name:m[5],x:center.x+ +m[6],y:center.y+ +m[7],z:+m[8],respawnSeconds:+m[9],radius:center.radius});}
 }
 if(list.length!==(xml.match(/<monster\s+name=/g)||[]).length)throw Error("Unparsed spawn records");return list;
}
function candidates(spawns){return regions.map(r=>({...r,spawns:spawns.filter(s=>s.z===r.z&&s.x>=r.minX&&s.x<=r.maxX&&s.y>=r.minY&&s.y<=r.maxY)})).filter(r=>r.spawns.length>=4&&r.spawns.length<=16&&r.spawns.every(s=>allowed.has(s.name)&&s.respawnSeconds>0)&&new Set(r.spawns.filter(s=>next.has(s.name)).map(s=>s.name)).size>=2);}
function validateRegion(r,source,terrain){
 const width=r.maxX-r.minX+1,height=r.maxY-r.minY+1,key=(x,y)=>x+","+y,tiles=new Map(),unknown=new Set();
 for(const t of source.tiles){const stack=[...t.inlineItems,...t.items.map(i=>i.id)];let ground=false,blocked=!t.attributesFullyDecoded||!!t.houseId||!!t.flags,missing=false;for(const id of stack){const f=terrain[id]?.[0]?.mapFlags;if(!f||!["ground","solid","sight","avoid"].every(k=>typeof f[k]==="boolean")){missing=true;unknown.add(id);continue;}ground||=f.ground;blocked||=f.solid||f.avoid;}const x=t.x-r.minX,y=t.y-r.minY;tiles.set(key(x,y),{x,y,stack,walk:ground&&!blocked&&!missing,flags:t.flags});}
 const walk=(x,y)=>tiles.get(key(x,y))?.walk===true,spawns=r.spawns.map(s=>({...s,localX:s.x-r.minX,localY:s.y-r.minY}));
 const fail=reason=>({valid:false,reason,unknown:[...unknown]});
 if(!spawns.length||new Set(spawns.map(s=>key(s.localX,s.localY))).size!==spawns.length||!spawns.every(s=>walk(s.localX,s.localY)))return fail("spawn blocked, unknown or duplicated");
 const first=spawns[0],queue=[{x:first.localX,y:first.localY}],seen=new Set([key(first.localX,first.localY)]);
 for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=queue[i].x+dx,y=queue[i].y+dy,k=key(x,y);if(walk(x,y)&&!seen.has(k)){seen.add(k);queue.push({x,y});}}
 if(!spawns.every(s=>seen.has(key(s.localX,s.localY))))return fail("disconnected spawn tiles");
 const entry=queue.filter(p=>p.x>0&&p.x<width-1&&p.y>0&&p.y<height-1&&spawns.every(s=>Math.max(Math.abs(p.x-s.localX),Math.abs(p.y-s.localY))>=3)).sort((a,b)=>b.y-a.y||Math.abs(a.x-14)-Math.abs(b.x-14))[0];
 if(!entry||seen.size<40)return fail("no suitable connected entry");
 return {valid:true,origin:[r.minX,r.minY,r.z],width,height,entry,spawns,tiles:[...tiles.values()].map(t=>({...t,walk:t.walk&&seen.has(key(t.x,t.y))})),unknownIds:[...unknown].sort((a,b)=>a-b),connectedWalkableTiles:seen.size,limitations:["Single-floor static preview, no scripted transitions, quest actions or live gameplay enabled.","Unknown and flagged tiles remain closed; original spawn positions and respawn times are retained."]};
}
function selfTest(){
 let count=0;const ck=(v,m)=>{if(!v)throw Error(m);count++;};
 const s=parseSpawns('<monsters><monster centerx="100" centery="200" centerz="8" radius="2"><monster name="Rat" x="-1" y="1" z="8" spawntime="90" /></monster></monsters>');ck(s.length===1&&s[0].x===99&&s[0].y===201&&s[0].respawnSeconds===90,"spawn offsets");
 const r={minX:100,maxX:110,minY:200,maxY:210,z:8,spawns:[{name:"Rat",x:101,y:201,z:8,respawnSeconds:90},{name:"Bat",x:102,y:201,z:8,respawnSeconds:60}]},tiles=Array.from({length:121},(_,i)=>({x:100+i%11,y:200+Math.floor(i/11),z:8,inlineItems:[1],items:[],flags:null,houseId:null,attributesFullyDecoded:true})),terrain={1:[{mapFlags:{ground:true,solid:false,sight:false,avoid:false}}]};
 const p=validateRegion(r,{tiles},terrain);ck(p.valid&&p.connectedWalkableTiles===121&&p.spawns[1].respawnSeconds===60,"connected preview");tiles[12].flags=1;ck(!validateRegion(r,{tiles},terrain).valid,"protected spawn");tiles[12].flags=null;tiles[12].inlineItems=[999];ck(!validateRegion(r,{tiles},terrain).valid,"unknown spawn");tiles[12].inlineItems=[1];for(const t of tiles)if(t.x===105)t.flags=1;r.spawns[1].x=108;ck(!validateRegion(r,{tiles},terrain).valid,"disconnected region");return count;
}
function main(){
 const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),otbm=require("./extract-quest-map.cjs"),args=process.argv.slice(2);
 if(args[0]==="--self-test"){console.log(otbm.selfTest(),selfTest()+" hunt fixture checks passed");return;}
 if(args.length!==4)throw Error("Usage: extract-hunt-pilot.cjs MAP.otbm SPAWNS.xml APPEARANCES.dat OUTPUT.json");
 const [mapFile,spawnFile,appearanceFile,output]=args,bytes=fs.readFileSync(mapFile),sha=crypto.createHash("sha256").update(bytes).digest("hex");
 if(bytes.length!==184776037||sha!=="a80de1dda6a9aca3956a9d5b7fb2e0caebb451570d26853fc21beb40d5f31da2")throw Error("Unexpected map release");
 const all=parseSpawns(fs.readFileSync(spawnFile,"utf8")),rs=candidates(all);if(!rs.length)throw Error("No starter candidate");
 const data=otbm.extract(bytes,rs),ids=[...new Set(data.regions.flatMap(r=>r.tiles.flatMap(t=>[...t.inlineItems,...t.items.map(i=>i.id)])))];
 const server=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),a=server.indexOf("function vorvikFields(buf)"),b=server.indexOf("function vorvikBitmap(",a);if(a<0||b<0)throw Error("Appearance parser missing");
 const catalog=new Function("vorvikOutfitByLook",server.slice(a,b)+"\nreturn vorvikAppearanceCatalog;")(new Map()),terrain=catalog(fs.readFileSync(appearanceFile),ids,1),results=rs.map((r,i)=>({id:r.id,...validateRegion(r,data.regions[i],terrain)})),valid=results.filter(r=>r.valid).sort((a,b)=>b.spawns.length-a.spawns.length||b.connectedWalkableTiles-a.connectedWalkableTiles);
 console.log(JSON.stringify({candidates:results.map(r=>({id:r.id,valid:r.valid,reason:r.reason,spawns:r.spawns?.length,walkable:r.connectedWalkableTiles,unknown:r.unknownIds||r.unknown}))},null,2));
 if(!valid.length)throw Error("No candidate passed; no hunt published");
 const selected=valid[0];fs.writeFileSync(output,JSON.stringify({schema:1,status:"validated-static-preview",mapRelease:"Canary v3.6.1",mapSha256:sha,spawnSource:"data-otservbr-global/world/otservbr-monster.xml",appearanceSource:"data/items/appearances.dat",...selected},null,2)+"\n",{flag:"wx"});
 console.log(JSON.stringify({id:selected.id,origin:selected.origin,entry:selected.entry,spawns:selected.spawns,connectedWalkableTiles:selected.connectedWalkableTiles}));
}
if(typeof module!=="undefined")module.exports={parseSpawns,candidates,validateRegion,selfTest};
if(typeof require!=="undefined"&&require.main===module)main();
