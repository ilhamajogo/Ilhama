"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"../.."),files=["data-otservbr-global/monster/quests/soul_war/normal_monsters/turbulent_elemental.lua","data-otservbr-global/monster/quests/soul_war/normal_monsters/bony_sea_devil.lua","data-otservbr-global/monster/quests/soul_war/normal_monsters/capricious_phantom.lua","data-otservbr-global/monster/undeads/hazardous_phantom.lua"],prefix="const vorvikPilotCombat=";
function parseSource(s,source){
 const name=s.match(/Game\.createMonsterType\("([^"]+)"\)/)?.[1];assert.ok(name,source);
 const num=(t,k)=>{const m=t.match(new RegExp("\\b"+k+"\\s*=\\s*(-?\\d+)(?:\\s*\\*\\s*(\\d+))?(?=\\s*[,}\\n])"));if(!m)throw Error(name+" invalid numeric field "+k);return Number(m[1])*(m[2]?Number(m[2]):1);},has=(t,k)=>new RegExp("\\b"+k+"\\s*=").test(t);
 const section=k=>s.match(new RegExp("monster\\."+k+"\\s*=\\s*\\{([\\s\\S]*?)\\n\\}"))?.[1]||"";
 const attacks=section("attacks"),def=section("defenses"),entries=attacks.split("\n").filter(l=>/\{\s*name\s*=/.test(l)),melee=entries.find(l=>l.includes('name = "melee"')),skillBased=!!melee&&has(melee,"skill"),damage=melee?(skillBased?Math.ceil(num(melee,"skill")*(num(melee,"attack")*.05)+num(melee,"attack")*.5):Math.abs(num(melee,"maxDamage"))):0;
 const d={raceId:name==="Hazardous Phantom"&&!has(s,"raceId")?null:num(s,"raceId"),corpse:num(s,"corpse"),targetDistance:num(s,"targetDistance"),charms:name==="Hazardous Phantom"&&!has(s,"CharmsPoints")?null:num(s,"CharmsPoints"),interval:melee?num(melee,"interval"):2000,minDamage:melee&&!skillBased?Math.max(0,-num(melee,"minDamage")):0,damage,runHealth:num(s,"runHealth"),armor:num(def,"armor"),defense:num(def,"defense"),ranged:[],source},pending=[];
 if(d.targetDistance>1)d.maintainRange=true;const chance=melee?(has(melee,"chance")?num(melee,"chance"):100):0;if(chance!==100)d.meleeChance=chance;
 if(melee?.includes("CONDITION_POISON")){try{const p=melee.slice(melee.indexOf("condition ="));d.meleePoison={totalDamage:num(p,"totalDamage"),interval:num(p,"interval")};}catch(e){pending.push("melee poison: "+e.message);}}
 for(const l of entries.filter(l=>l!==melee)){const kind=l.match(/name\s*=\s*"([^"]+)"/)?.[1],elem=l.match(/type\s*=\s*COMBAT_(\w+)/)?.[1];try{const geometry=has(l,"range")||has(l,"length")||has(l,"radius");if(!geometry)throw Error("no supported geometry");
 const a={interval:num(l,"interval"),chance:has(l,"chance")?num(l,"chance"):100,range:has(l,"range")?num(l,"range"):has(l,"length")?num(l,"length"):num(l,"radius")};
 if(kind==="combat"&&["PHYSICALDAMAGE","ENERGYDAMAGE","EARTHDAMAGE","FIREDAMAGE","ICEDAMAGE","HOLYDAMAGE","DEATHDAMAGE","LIFEDRAIN","MANADRAIN"].includes(elem)){const lo=num(l,"minDamage"),hi=num(l,"maxDamage");if(lo>0||hi>0)throw Error("mixed-sign damage");Object.assign(a,{min:Math.min(-lo,-hi),max:Math.max(-lo,-hi),element:elem});}
 else if(kind==="speed"&&num(l,"speedChange")<0){Object.assign(a,{min:0,max:0,slow:{duration:num(l,"duration"),speedChange:num(l,"speedChange")}});}else throw Error("unsupported spell");
 if(has(l,"radius")){a.radius=num(l,"radius");if(!/target\s*=\s*true/.test(l))a.center="caster";}if(has(l,"length")){a.length=num(l,"length");a.spread=num(l,"spread");}d.ranged.push(a);
 }catch(e){pending.push((kind||"unknown")+(elem?" COMBAT_"+elem:"")+": "+e.message);}}
 for(const l of def.split("\n").filter(l=>/\{\s*name\s*=/.test(l))){const k=l.match(/name\s*=\s*"([^"]+)"/)?.[1];try{if(l.includes("COMBAT_HEALING")&&!d.selfHeal)d.selfHeal={interval:num(l,"interval"),chance:num(l,"chance"),min:num(l,"minDamage"),max:num(l,"maxDamage")};else if(k==="speed"&&!d.selfHaste&&num(l,"speedChange")>0)d.selfHaste={interval:num(l,"interval"),chance:num(l,"chance"),speedChange:num(l,"speedChange"),duration:num(l,"duration")};else throw Error("unsupported defense");}catch(e){pending.push("defense "+k+": "+e.message);}}
 if(section("reflects").trim())pending.push("reflection not implemented");if(section("summons").trim())pending.push("summons not implemented");if(melee&&/condition\s*=/.test(melee)&&!d.meleePoison)pending.push("melee condition not implemented");
 d.aggroRange=Math.max(7,d.targetDistance,...d.ranged.map(a=>a.range));assert.ok(d.meleeChance!==0||d.ranged.length>0,name+" has no supported attack");return {name,d,pending};
}
function indexLootItems(xml){
 const byName=new Map(),byId=new Map();
 for(const m of xml.matchAll(/<item\b([^>]*?)(?:\/?>)/g)){
  const single=m[1].match(/\bid="(\d+)"/),from=m[1].match(/\bfromid="(\d+)"/),to=m[1].match(/\btoid="(\d+)"/),name=m[1].match(/\bname="([^"]+)"/);
  if(!name||!single&&(!from||!to))continue;
  const lo=+(single?.[1]||from[1]),hi=+(single?.[1]||to[1]);
  assert.ok(lo>0&&hi>=lo&&hi-lo<=65535,"Invalid item range");
  for(let id=lo;id<=hi;id++){const value={id,name:name[1]};byId.set(id,value);const key=value.name.toLowerCase();if(!byName.has(key))byName.set(key,[]);byName.get(key).push(value);}
 }
 return {byName,byId};
}
function run(){
 const filename=path.join(__dirname,"server.cjs"),s=fs.readFileSync(filename,"utf8"),line=s.split("\n").find(l=>l.startsWith(prefix)),combat=JSON.parse(line.slice(prefix.length,-1)),pending={},imported=[];
 for(const source of files){const {name,d,pending:p}=parseSource(fs.readFileSync(path.join(root,source),"utf8"),source);assert.ok(!Object.hasOwn(combat,name)||combat[name].source===source,name);combat[name]=d;imported.push(name);if(p.length)pending[name]=p;}
 const requested=JSON.parse(fs.readFileSync(path.join(__dirname,"extract-native-hunts.cjs"),"utf8").split("\n").find(l=>l.startsWith("const specs=")).slice(12,-1));for(const spec of requested)for(const name of spec.monsters)assert.ok(combat[name]?.source,name);
 const lua=fs.readFileSync(path.join(root,files.at(-1)),"utf8"),d=combat["Hazardous Phantom"],num=k=>{const m=lua.match(new RegExp("\\b"+k+"\\s*=\\s*(\\d+)"));assert.ok(m,k);return +m[1];};
 const itemXml=fs.readFileSync(path.join(root,"data/items/items.xml"),"utf8"),{byName,byId}=indexLootItems(itemXml);
 const loot=[];for(const l of lua.match(/monster\.loot\s*=\s*\{([\s\S]*?)\n\}/)[1].split("\n").filter(x=>/\{\s*(name|id)\s*=/.test(x))){const id=l.match(/\bid\s*=\s*(\d+)/),name=l.match(/\bname\s*=\s*"([^"]+)"/),chance=l.match(/\bchance\s*=\s*(\d+)/),max=l.match(/\bmaxCount\s*=\s*(\d+)/),matches=id?[byId.get(+id[1])]:byName.get(name[1].toLowerCase())||[];assert.ok(matches.length===1&&matches[0]&&chance,"Unresolved native loot: "+l);loot.push({...matches[0],chance:+chance[1],max:max?+max[1]:1});}
 Object.assign(d,{lookType:num("lookType"),lookColors:["lookHead","lookBody","lookLegs","lookFeet"].map(num),hp:num("health"),xp:num("experience"),speed:num("speed"),elements:Object.fromEntries([...lua.matchAll(/type\s*=\s*COMBAT_(\w+),\s*percent\s*=\s*(-?\d+)/g)].map(m=>[m[1],+m[2]])),loot});
 const next=s.replace(line,prefix+JSON.stringify(combat)+";");assert.ok(Buffer.byteLength(next)<=1048576,"Server deployment size cap");new Function(next);
 const auditFile=path.join(__dirname,"hunt-catalog-reference.json"),audit=JSON.parse(fs.readFileSync(auditFile,"utf8"));audit.nativeMapBatch57.unsupportedCombat=pending;audit.nativeMapBatch57.importedCombat=imported;fs.writeFileSync(filename,next);fs.writeFileSync(auditFile,JSON.stringify(audit,null,2)+"\n");console.log(JSON.stringify({imported:imported.length,pending,serverBytes:Buffer.byteLength(next)}));
}
if(require.main===module)run();module.exports={parseSource,indexLootItems};
