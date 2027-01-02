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
// OTBM flags 4 (no PvP), 8 (no logout): zone policies, not solid geometry. Opt-in only.
function blocksHuntTileFlags(flags,allow=false){return !!flags&&!(allow&&[4,8,12].includes(flags));}
function validateRegion(r,source,terrain){
 const width=r.maxX-r.minX+1,height=r.maxY-r.minY+1,key=(x,y)=>x+","+y,tiles=new Map(),unknown=new Set();
 for(const t of source.tiles){const stack=[...t.inlineItems,...t.items.map(i=>i.id)];let ground=false,blocked=!t.attributesFullyDecoded||!!t.houseId||blocksHuntTileFlags(t.flags,r.allowNonCollisionFlags===true),missing=false;for(const id of stack){const f=terrain[id]?.[0]?.mapFlags;if(!f||!["ground","solid","sight","avoid"].every(k=>typeof f[k]==="boolean")){missing=true;unknown.add(id);continue;}ground||=f.ground;blocked||=f.solid||f.avoid;}const x=t.x-r.minX,y=t.y-r.minY;tiles.set(key(x,y),{x,y,stack,walk:ground&&!blocked&&!missing,flags:t.flags});}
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

const expansionRegions=[[32565,31974,49,38],[32560,31970,55,44],[32566,31973,55,42]].map(([minX,minY,w,h],i)=>({id:"expanded-"+i,minX,maxX:minX+w-1,minY,maxY:minY+h-1,z:8,required:[]}));
function expandPilot(r,source,old,terrain,all){
 const {minX,minY,z}=r,width=r.maxX-minX+1,height=r.maxY-minY+1,origin=[minX,minY,z],key=(x,y)=>x+","+y,tiles=new Map(),unknown=new Set();
 for(const t of source.tiles){const stack=[...t.inlineItems,...t.items.map(i=>i.id)];let ground=false,blocked=!t.attributesFullyDecoded||!!t.houseId||!!t.flags,missing=false;for(const id of stack){const f=terrain[id]?.[0]?.mapFlags;if(!f){unknown.add(id);missing=true;continue;}ground||=f.ground;blocked||=f.solid||f.avoid;}const x=t.x-minX,y=t.y-minY;tiles.set(key(x,y),{x,y,stack,walk:ground&&!blocked&&!missing,flags:t.flags});}
 if(unknown.size)throw Error("Unknown appearances "+[...unknown]);const start={x:old.origin[0]+old.entry.x-minX,y:old.origin[1]+old.entry.y-minY},walk=(x,y)=>tiles.get(key(x,y))?.walk===true;
 if(!walk(start.x,start.y))throw Error("Original entry blocked");
 const queue=[start],seen=new Set([key(start.x,start.y)]);for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=queue[i].x+dx,y=queue[i].y+dy,k=key(x,y);if(walk(x,y)&&!seen.has(k)){seen.add(k);queue.push({x,y});}}
 if(seen.size<old.connectedWalkableTiles*1.2)throw Error("Connected expansion too small: "+seen.size);
 const spawns=[],used=new Set();
 function add(s,kind){const localX=s.x-minX,localY=s.y-minY,k=key(localX,localY);if(s.z!==z||!seen.has(k)||used.has(k))return false;used.add(k);spawns.push({...s,localX,localY,spawnSource:kind});return true;}
 for(const s of old.spawns)if(!add(s,"canary"))throw Error("Original spawn lost");
 for(const s of all)if(s.z===z&&["Bug","Bat"].includes(s.name)&&spawns.filter(m=>m.name===s.name).length<(s.name==="Bug"?16:10))add(s,"canary");
 const distance=(p,m)=>Math.max(Math.abs(p.x-m.localX),Math.abs(p.y-m.localY));
 const entry=queue.filter(p=>p.x>2&&p.x<width-3&&p.y>2&&p.y<height-3&&spawns.every(m=>distance(p,m)>=3)).sort((a,b)=>Math.abs(a.x-width/2)+Math.abs(a.y-height/2)-Math.abs(b.x-width/2)-Math.abs(b.y-height/2))[0];
 if(!entry)throw Error("No connected central entry");
 for(const [name,target] of [["Bug",16],["Bat",10]])while(spawns.filter(m=>m.name===name).length<target){let options=[];for(const spacing of [3,2,1]){options=queue.filter(p=>p.x>0&&p.x<width-1&&p.y>0&&p.y<height-1&&!used.has(key(p.x,p.y))&&Math.max(Math.abs(p.x-entry.x),Math.abs(p.y-entry.y))>=3&&spawns.every(m=>distance(p,m)>=spacing));if(options.length)break;}if(!options.length)throw Error("Not enough validated spawn tiles");options.sort((a,b)=>Math.min(...spawns.map(m=>distance(b,m)))-Math.min(...spawns.map(m=>distance(a,m))));const p=options[0];add({name,x:minX+p.x,y:minY+p.y,z,respawnSeconds:90,radius:5},"vorvik-extra");}
 return {...old,id:r.id,revision:2,origin,width,height,entry,spawns,tiles:[...tiles.values()].map(t=>({...t,walk:t.walk&&seen.has(key(t.x,t.y))})),unknownIds:[],connectedWalkableTiles:seen.size,limitations:["Single-floor adapted hunt. Original terrain retained; extra Bug/Bat positions are VorviK additions.","Outside the imported map is solid dirt wall in the web renderer. Other native creature types are not activated in this pilot."]};
}

function main(){
 const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),otbm=require("./extract-quest-map.cjs"),args=process.argv.slice(2);
 if(args[0]==="--self-test"){console.log(otbm.selfTest(),selfTest()+" hunt fixture checks passed");return;}
 if(args.length!==4)throw Error("Usage: extract-hunt-pilot.cjs MAP.otbm SPAWNS.xml APPEARANCES.dat OUTPUT.json");
 const [mapFile,spawnFile,appearanceFile,output]=args,bytes=fs.readFileSync(mapFile),sha=crypto.createHash("sha256").update(bytes).digest("hex");
 if(bytes.length!==184776037||sha!=="a80de1dda6a9aca3956a9d5b7fb2e0caebb451570d26853fc21beb40d5f31da2")throw Error("Unexpected map release");
 const all=parseSpawns(fs.readFileSync(spawnFile,"utf8")),rs=expansionRegions;
 const data=otbm.extract(bytes,rs),ids=[...new Set(data.regions.flatMap(r=>r.tiles.flatMap(t=>[...t.inlineItems,...t.items.map(i=>i.id)])))];
 const server=fs.readFileSync(path.join(__dirname,"server.cjs"),"utf8"),a=server.indexOf("function vorvikFields(buf)"),b=server.indexOf("function vorvikBitmap(",a);if(a<0||b<0)throw Error("Appearance parser missing");
 const catalog=new Function("vorvikOutfitByLook",server.slice(a,b)+"\nreturn vorvikAppearanceCatalog;")(new Map()),terrain=catalog(fs.readFileSync(appearanceFile),[...ids,356],1);if(!terrain[356]?.[0]?.mapFlags?.solid)throw Error("Wall appearance invalid");const source=fs.readFileSync(path.join(__dirname,"native-world.js"),"utf8"),old=require("./compact-hunt-headroom.cjs").decode(JSON.parse(source.split("/* VORVIK_DATA_HUNT_PILOT_BEGIN\n")[1].split("\nVORVIK_DATA_HUNT_PILOT_END */")[0]));if(old?.revision===2){const lines=server.split("\n"),f=new Function(lines.find(l=>l.startsWith("const vorvikPilotCombat="))+"\n"+lines.find(l=>l.startsWith("function validateVorvikHuntPilot("))+"\nreturn validateVorvikHuntPilot;")();if(!f(old))throw Error("Existing expanded pilot invalid");fs.writeFileSync(output,JSON.stringify(old)+"\n",{flag:"wx"});console.log("Expanded pilot already published; preserved");return;}if(!old)throw Error("Expected original pilot");const valid=[];for(let i=0;i<rs.length;i++){try{valid.push(expandPilot(rs[i],data.regions[i],old,terrain,all));}catch(err){console.log(rs[i].id+": "+err.message);}}valid.sort((a,b)=>b.connectedWalkableTiles-a.connectedWalkableTiles);
 console.log(JSON.stringify(valid.map(r=>({id:r.id,spawns:r.spawns.length,walkable:r.connectedWalkableTiles}))));
 if(!valid.length)throw Error("No candidate passed; no hunt published");
 const selected=valid[0];fs.writeFileSync(output,JSON.stringify({schema:1,status:"validated-static-preview",mapRelease:"Canary v3.6.1",mapSha256:sha,spawnSource:"data-otservbr-global/world/otservbr-monster.xml",appearanceSource:"data/items/appearances.dat",...selected},null,2)+"\n",{flag:"wx"});
 console.log(JSON.stringify({id:selected.id,origin:selected.origin,entry:selected.entry,spawns:selected.spawns,connectedWalkableTiles:selected.connectedWalkableTiles}));
}
if(typeof module!=="undefined")module.exports={parseSpawns,candidates,validateRegion,blocksHuntTileFlags,selfTest};
if(typeof require!=="undefined"&&require.main===module)main();
