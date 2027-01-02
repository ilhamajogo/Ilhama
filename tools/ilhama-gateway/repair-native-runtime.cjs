"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),{raw,replace,decode}=require("./compact-hunt-headroom.cjs"),{indexLootItems}=require("./import-hunt-batch57.cjs");
const root=path.resolve(__dirname,"../.."),read=f=>fs.readFileSync(path.join(__dirname,f),"utf8"),write=(f,v)=>fs.writeFileSync(path.join(__dirname,f),v);
let server=read("server.cjs"),browser=read("browser-files.cjs"),native=read("native-world.js");
const parse=(s,p)=>JSON.parse(s.split("\n").find(l=>l.startsWith(p)).slice(p.length,-1));
const combat=parse(server,"const vorvikPilotCombat="),specs=parse(server,"const vorvikExtraHuntSpecs="),base=parse(browser,"module.exports.vorvikBestiaryReference="),extra=decode(raw(native,"BESTIARY_B")),names=new Map(base.concat(extra).map(m=>[m.name,m])),integrated=Object.keys(JSON.parse(server.match(/const sourceCatalog=(\{[^\n]+\});/)[1]).monsters);
const xml=fs.readFileSync(path.join(root,"data/items/items.xml"),"utf8"),{byName,byId}=indexLootItems(xml);
const num=(src,k)=>{const m=src.match(new RegExp("\\b"+k+"\\s*=\\s*(-?\\d+)(?:\\s*\\*\\s*(\\d+))?(?=\\s*[,}\\n])"));return m?Number(m[1])*(m[2]?Number(m[2]):1):null;};
const section=(src,k)=>src.match(new RegExp("monster\\."+k+"\\s*=\\s*\\{([\\s\\S]*?)\\n\\}"))?.[1]??null;
const files=new Map();function scan(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())scan(p);else if(e.name.endsWith(".lua")){const src=fs.readFileSync(p,"utf8"),name=src.match(/Game\.createMonsterType\("([^"]+)"\)/)?.[1];if(name&&!files.has(name))files.set(name,{src,path:path.relative(root,p).replaceAll("\\","/")});}}}
scan(path.join(root,"data-otservbr-global/monster"));
const roster=[...new Set(specs.flatMap(s=>s.monsters).concat(["Knight's Apparition","Paladin's Apparition","Sorcerer's Apparition","Druid's Apparition"]))],repairs=[],unresolved=[];
for(const name of roster){
 const stats=combat[name],old=names.get(name);assert.ok(stats,"No combat data "+name);
 if(["Mirror Image","Hazardous Phantom"].includes(name)||integrated.includes(name)&&!old||old&&!old.missing)continue;
 const f=stats.source?{src:fs.readFileSync(path.join(root,stats.source),"utf8"),path:stats.source}:files.get(name);assert.ok(f,"No native monster source "+name);const src=f.src,outfit=section(src,"outfit"),bst=section(src,"Bestiary"),lootSection=section(src,"loot"),elements=section(src,"elements");
 assert.ok(outfit&&bst&&lootSection!==null&&elements!==null,"Incomplete native tables "+name);
 const hp=num(src,"health"),xp=num(src,"experience"),lookType=num(outfit,"lookType"),speed=num(src,"speed"),first=num(bst,"FirstUnlock"),second=num(bst,"SecondUnlock"),total=num(bst,"toKill"),stars=num(bst,"Stars");assert.ok(hp>0&&xp>=0&&lookType>0&&speed>=0&&first>0&&second>=first&&total>=second&&stars>=0,name+" invalid native fields");
 const loot=[],missingLoot=[];for(const line of lootSection.split("\n").filter(l=>/^\s*\{\s*(id|name)\s*=/.test(l))){const raw=line.replace(/--.*$/,""),direct=num(raw,"id"),itemName=raw.match(/\bname\s*=\s*"([^"]+)"/)?.[1],chance=num(raw,"chance"),max=num(raw,"maxCount")??1;let row=direct?byId.get(direct):null;if(!direct&&itemName){const hits=byName.get(itemName.toLowerCase())||[],prior=(old?.loot||[]).find(i=>i.name.toLowerCase()===itemName.toLowerCase()&&i.chance===chance&&i.max===max);row=hits.length===1?hits[0]:prior&&hits.find(x=>x.id===prior.id);}
 if(!row||!Number.isSafeInteger(chance)||chance<0||!Number.isSafeInteger(max)||max<1||/\bchild\s*=/.test(raw)){missingLoot.push({name:itemName??null,id:direct,chance,reason:"Unresolved or nested native loot"});continue;}
 loot.push({id:row.id,name:itemName||row.name,chance,max});}
 const colors=["lookHead","lookBody","lookLegs","lookFeet"].map(k=>num(outfit,k)??0),entry={name,lookType,lookColors:colors.some(Boolean)?colors:null,hp,xp,speed,armor:stats.armor,defense:stats.defense,elements:Object.fromEntries([...elements.matchAll(/type\s*=\s*COMBAT_(\w+)\s*,\s*percent\s*=\s*(-?\d+)/g)].map(m=>[m[1],+m[2]])),loot,missing:missingLoot.length,...(missingLoot.length?{missingLoot}:{}),source:f.path,originalBestiary:{first,second,total,stars},referenceOnly:true};
 if(old){for(const x of old.loot||[])if(!entry.loot.some(y=>y.id===x.id&&y.chance===x.chance&&y.max===x.max)){entry.loot.push(x);missingLoot.push({id:x.id,name:x.name,chance:x.chance,reason:"Prior verified loot retained; reconcile source syntax"});}entry.missing=missingLoot.length;if(missingLoot.length)entry.missingLoot=missingLoot;for(const k of Object.keys(old))delete old[k];Object.assign(old,entry);}else{extra.push(entry);names.set(name,entry);}
 repairs.push({name,loot:entry.loot.length,missing:entry.missing,guaranteed:entry.loot.filter(i=>i.chance>100000).length});for(const x of missingLoot)unresolved.push({monster:name,...x});
}
native=replace(native,"BESTIARY_B",extra);const prefix="module.exports.vorvikBestiaryReference=",line=browser.split("\n").find(l=>l.startsWith(prefix));browser=browser.replace(line,prefix+JSON.stringify(base)+";");
for(const v of [native,browser,server]){assert.ok(Buffer.byteLength(v)<=1048576,"Deploy cap exceeded");new Function(v);}
write("native-world.js",native);write("browser-files.cjs",browser);write("native-runtime-audit.json",JSON.stringify({roster:roster.length,repairs,unresolved,policy:"Preserve source chances, including values above 100000 (runtime treats them as guaranteed); unresolved loot is explicitly recorded rather than invented."},null,2)+"\n");console.log(JSON.stringify({roster:roster.length,repairs,unresolved}));
