"use strict";
// Import the original ground-floor city only. No monster spawns, quest scripts or world changes.
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),zlib=require("node:zlib"),assert=require("node:assert/strict"),{extract}=require("./extract-quest-map.cjs");
const dir=__dirname,serverFile=path.join(dir,"server.cjs"),source=fs.readFileSync(serverFile,"utf8");
const mapHash="a80de1dda6a9aca3956a9d5b7fb2e0caebb451570d26853fc21beb40d5f31da2";
const bounds={id:"thais",minX:32300,maxX:32423,minY:32168,maxY:32263,z:7,required:[{x:32368,y:32240,z:7},{x:32361,y:32198,z:7},{x:32342,y:32229,z:7}]};
const [mapFile,appearanceFile,npcFile]=process.argv.slice(2),bytes=fs.readFileSync(mapFile);
assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"),mapHash,"Unexpected Canary map");
const data=extract(bytes,[bounds]).regions[0];assert.ok(data.complete,"Missing original city tiles");
const npcXml=fs.readFileSync(npcFile,"utf8");
for(const [name,x,y] of [["Quentin",32368,32240],["Sam",32361,32198],["Naji",32342,32229]])assert.ok(npcXml.includes('centerx="'+x+'" centery="'+y+'" centerz="7"')&&npcXml.includes('name="'+name+'"'),"Missing NPC source "+name);
const width=bounds.maxX-bounds.minX+1,height=bounds.maxY-bounds.minY+1,origin=[bounds.minX,bounds.minY,bounds.z],ids=[...new Set(data.tiles.flatMap(t=>[...t.inlineItems,...t.items.map(i=>i.id)]))];
const a=source.indexOf("function vorvikFields(buf)"),b=source.indexOf("function vorvikBitmap(",a);assert.ok(a>=0&&b>a);
const catalog=new Function("vorvikOutfitByLook",source.slice(a,b)+"\nreturn vorvikAppearanceCatalog;")(new Map());
const terrain=catalog(fs.readFileSync(appearanceFile),ids,1),key=(x,y)=>x+","+y,unknown=new Set(),tiles=[];
for(const t of data.tiles){const stack=[...t.inlineItems,...t.items.map(i=>i.id)];let ground=false,solid=!t.attributesFullyDecoded||!!t.houseId;for(const id of stack){const f=terrain[id]?.[0]?.mapFlags;if(!f){unknown.add(id);solid=true;continue;}ground||=f.ground;solid||=f.solid||f.avoid;}tiles.push({x:t.x-origin[0],y:t.y-origin[1],stack:stack.filter(id=>!!terrain[id]?.[0]?.mapFlags),walk:ground&&!solid});}
const by=new Map(tiles.map(t=>[key(t.x,t.y),t])),walk=(x,y)=>by.get(key(x,y))?.walk===true;
function component(start){const q=[start],seen=new Set([key(start.x,start.y)]);for(let i=0;i<q.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=q[i].x+dx,y=q[i].y+dy,k=key(x,y);if(walk(x,y)&&!seen.has(k)){seen.add(k);q.push({x,y});}}return q;}
const distance=(p,x,y)=>Math.max(Math.abs(p.x+origin[0]-x),Math.abs(p.y+origin[1]-y));
const candidates=tiles.filter(t=>t.walk&&distance(t,32369,32241)<=3).sort((a,b)=>distance(a,32369,32241)-distance(b,32369,32241));
let entry,connected;
for(const t of candidates){const q=component(t);if(q.length>=500&&q.some(p=>distance(p,32361,32198)<=5)&&q.some(p=>distance(p,32342,32229)<=5)){entry={x:t.x,y:t.y};connected=q;break;}}
assert.ok(entry,"Temple is not connected to the merchant and depot; no publication");
const nearest=(x,y)=>{const p=connected.reduce((best,p)=>!best||distance(p,x,y)<distance(best,x,y)?p:best,null);assert.ok(p&&distance(p,x,y)<=8,"Unreachable service at "+x+","+y);return {x:p.x,y:p.y};};
const markers=[["Templo",entry],["Mercador",nearest(32361,32198)],["Depósito",nearest(32342,32229)],["Treino",nearest(32329,32216)],["Bosses",nearest(32390,32219)]].map(([name,p])=>({...p,w:1,h:1,name}));
const portal=nearest(32368,32214);
const safe=new Set(connected.map(p=>key(p.x,p.y)));for(const t of tiles)t.walk=t.walk&&safe.has(key(t.x,t.y));
const raw={id:"thais",revision:1,origin,width,height,entry,markers,portal,tiles,unknownIds:[...unknown],mapSha256:mapHash,border:{floor:355,wall:356,color:"#172532"}};
assert.ok(unknown.size<=100,"Too many unknown city sprites");assert.ok(tiles.length>3000&&markers.every(p=>safe.has(key(p.x,p.y))));
const pack={encoding:"gzip-json-v1",gzip:zlib.gzipSync(JSON.stringify(raw),{level:9}).toString("base64")};
let assetFile,asset;
for(const file of ["native-world.js","central-assets.js"]){const f=path.join(dir,file),old=fs.readFileSync(f,"utf8"),next=old+"\n/* VORVIK_DATA_THAIS_CITY_BEGIN\n"+JSON.stringify(pack)+"\nVORVIK_DATA_THAIS_CITY_END */\n";if(!old.includes("VORVIK_DATA_THAIS_CITY_BEGIN")&&Buffer.byteLength(next)<=1048576){assetFile=f;asset=next;break;}}
assert.ok(assetFile,"City map exceeds available deploy file headroom");
let s=source;const rep=(old,next)=>{assert.equal(s.split(old).length,2,"Missing unique patch anchor: "+old.slice(0,100));s=s.replace(old,next);};
const assetName=assetFile.endsWith("native-world.js")?"ilhama-native-world.js":"ilhama-central-assets.js";
rep("const vorvikExcludedEquipment=", 'const vorvikThais=(()=>{const map=readVorvikStaticData("'+assetName+'","THAIS_CITY"),tiles=new Map(map.tiles.map(t=>[t.x+","+t.y,t]));return {map,ids:[...new Set(map.tiles.flatMap(t=>t.stack))],walk:(x,y)=>tiles.get(x+","+y)?.walk===true};})();\nconst vorvikExcludedEquipment=');
const buildingLine=s.split("\n").find(l=>l.startsWith(" const buildings="));rep(buildingLine," const buildings=vorvikThais.map.markers;");
rep('({x:15,y:2,zone:"city",to:r.zone,name:"Hunt · "+r.name})','({...vorvikThais.map.portal,zone:"city",to:r.zone,name:"Hunt · "+r.name})');
rep("const inside=(zone,x,y)=>vorvikNativeHunts.has(zone)?","const inside=(zone,x,y)=>zone==='city'?vorvikThais.walk(x,y):vorvikNativeHunts.has(zone)?");
rep("if(vorvikNativeHunts.has(zone)){const e=activeNativeHunt(zone).map.entry;","if(zone==='city'||vorvikNativeHunts.has(zone)){const e=(zone==='city'?vorvikThais:activeNativeHunt(zone)).map.entry;");
rep("nativeHunt:activeNativeHunt(p.zone)?.map??null","nativeHunt:p.zone==='city'?vorvikThais.map:activeNativeHunt(p.zone)?.map??null");
rep('p.zone==="city"?"Cidade inicial":huntRegions.find','p.zone==="city"?"Thais":huntRegions.find');
rep("const native=activeNativeHunt(l.zone),oldOrigin=","if(l.zone==='city'&&!Array.isArray(l.nativeOrigin))return enter(p,'city');const native=l.zone==='city'?vorvikThais:activeNativeHunt(l.zone),oldOrigin=");
rep("nativeOrigin:vorvikNativeHunts.get(p.zone)?.map.origin??null","nativeOrigin:p.zone==='city'?vorvikThais.map.origin:vorvikNativeHunts.get(p.zone)?.map.origin??null");
rep("appearanceBytes,[...[...vorvikNativeHunts.values()].flatMap(m=>m.ids),","appearanceBytes,[...vorvikThais.ids,...[...vorvikNativeHunts.values()].flatMap(m=>m.ids),");
const clientLine=s.split("\n").find(l=>l.startsWith("const vorvikClient="));let c=JSON.parse(clientLine.slice("const vorvikClient=".length,-1));const cr=(old,next)=>{assert.equal(c.split(old).length,2,"Missing client anchor: "+old.slice(0,100));c=c.replace(old,next);};
cr("function render(){requestAnimationFrame(render);","const cityMapIndexes=new WeakMap();\nfunction render(){requestAnimationFrame(render);");
cr("covered=new Set(q.tiles.filter(t=>t.stack.length).map(t=>t.x+\",\"+t.y)),snow=", "covered=(()=>{let v=cityMapIndexes.get(q);if(!v){v={covered:new Set(q.tiles.filter(t=>t.stack.length).map(t=>t.x+','+t.y)),rows:new Map()};for(const t of q.tiles){if(!v.rows.has(t.y))v.rows.set(t.y,[]);v.rows.get(t.y).push(t);}cityMapIndexes.set(q,v);}return v.covered;})(),snow=");
cr("for(const tile of q.tiles){const x=ox+tile.x*t,y=oy+tile.y*t;","for(const tile of Array.from({length:Math.max(0,Math.min(q.height,Math.ceil((h-oy)/t)+4)-Math.max(0,Math.floor(-oy/t)-2))},(_,i)=>cityMapIndexes.get(q).rows.get(i+Math.max(0,Math.floor(-oy/t)-2))||[]).flat()){const x=ox+tile.x*t,y=oy+tile.y*t;");
cr('const x=ox+b.x*t,y=oy+b.y*t,bw=b.w*t,bh=b.h*t;if(x+bw+t<0||x-t>w||y+bh+t<0||y-t>h)continue;', 'const x=ox+b.x*t,y=oy+b.y*t,bw=b.w*t,bh=b.h*t;if(x+bw+t<0||x-t>w||y+bh+t<0||y-t>h)continue;if(state.zone==="city"&&state.nativeHunt){label(b.name,x+t/2,y-4,t,"#e3cb91");continue;}');
cr("for(const p of state.portals){const x=ox+p.x*t,y=oy+p.y*t;","for(const p of (state.zone==='city'&&state.nativeHunt?state.portals.slice(0,1).map(p=>({...p,name:'Hunts'})):state.portals)){const x=ox+p.x*t,y=oy+p.y*t;");
cr('send({type:"move",x:depot.x+Math.floor(depot.w/2),y:depot.y+depot.h})','send({type:"move",x:depot.x+Math.floor(depot.w/2),y:depot.y+(state.nativeHunt?0:depot.h)})');
new Function(c);
rep(clientLine,"const vorvikClient="+JSON.stringify(c)+";");
assert.ok(Buffer.byteLength(s)<=1048576,"Server file exceeds VPS limit");
fs.writeFileSync(assetFile,asset);fs.writeFileSync(serverFile,s);
console.log(JSON.stringify({city:raw.id,origin,width,height,tiles:tiles.length,walkable:connected.length,unknown:raw.unknownIds,entry,markers,asset:path.basename(assetFile),assetBytes:Buffer.byteLength(asset),serverBytes:Buffer.byteLength(s)}));
