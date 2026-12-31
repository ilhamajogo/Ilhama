"use strict";
const fs=require("node:fs"),path=require("node:path"),cp=require("node:child_process"),assert=require("node:assert/strict");
const dir=__dirname,root=path.resolve(dir,"../.."),source=path.resolve(process.argv[2]||"data/items/items.xml"),push=process.argv.includes("--push");
const read=f=>fs.readFileSync(path.join(dir,f),"utf8"),git=(...args)=>cp.execFileSync("git",args,{cwd:root,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();
let content=read("central-assets.js");const server=read("server.cjs"),browser=read("browser-files.cjs"),native=read("native-world.js");
const raw=(c,k)=>c.match(new RegExp("/\\* VORVIK_DATA_"+k+"_BEGIN\\n([\\s\\S]*?)\\nVORVIK_DATA_"+k+"_END \\*/"))?.[1];
const data=(c,k)=>JSON.parse(raw(c,k));const marker=(k,v)=>"/* VORVIK_DATA_"+k+"_BEGIN\n"+JSON.stringify(v)+"\nVORVIK_DATA_"+k+"_END */";
const refs=data(content,"EQUIPMENT"),baseItems=JSON.parse(browser.match(/module\.exports\.vorvikSourceItemRows=(\[[^\n]+\]);/)[1]).concat(data(content,"ITEMS_B")),compat=data(native,"IMBUEMENTS").compatibility;
let extra=data(content,"PASSIVE_GEAR");
function obj(start){let q=false,e=false,d=0;for(let i=start;i<server.length;i++){const x=server[i];if(q){if(e)e=false;else if(x==="\\")e=true;else if(x==='"')q=false;continue;}if(x==='"')q=true;else if(x==="{")d++;else if(x==="}"&&--d===0)return JSON.parse(server.slice(start,i+1));}throw Error("Unclosed equipment object");}
const gear=obj(server.indexOf("const sourceCatalog=")+"const sourceCatalog=".length).gear;
for(const m of server.matchAll(/Object\.assign\(gear,(\{)|for\(const \[id,g\] of Object\.entries\((\{)|const imported(?:Core|Special)Gear=(\{)/g)){const x=obj(m.index+m[0].length-1);for(const [id,g] of Object.entries(x))if(!gear[id])gear[id]=g;}
gear[3319]??={};for(const [i,j] of JSON.parse(server.match(/const timedRingRows=(\[[^\n]+?\]);/)[1]))gear[i]=gear[j]={};
for(const [id,g] of extra){assert.ok(!gear[id],"duplicate active item "+id);gear[id]=g;}
const xml=JSON.parse(cp.execFileSync("python3",["-c","import json,sys,xml.etree.ElementTree as E\nr=E.parse(sys.argv[1]).getroot()\nout=[]\nfor x in r.findall('item'):\n a=x.attrib; lo=a.get('id',a.get('fromid')); hi=a.get('id',a.get('toid',lo)); n=a.get('name','').strip(); attrs={y.get('key','').lower():y.get('value') for y in x.findall('attribute') if y.get('key') and y.get('value') is not None}\n if n and lo and hi and lo.isdigit() and hi.isdigit():out.append([int(lo),int(hi),n,a.get('category',attrs.get('category','')),attrs])\nprint(json.dumps(out))",source],{encoding:"utf8",maxBuffer:32*1024*1024}));
const index=rows=>{const m=new Map();for(const row of rows)for(let i=row[0];i<=row[1];i++)m.set(i,row);return m;};
const nativeItems=index(xml),sourceItems=index(baseItems),allowedSlots={helmets:"head",helmet:"head",armors:"body",legs:"legs",boots:"feet",shields:"shield","sword weapons":"weapon","axe weapons":"weapon","club weapons":"weapon"};
const metadata=new Set(["armor","defense","attack","weight","level","vocation","slottype","weapontype","showattributes","description","classification","imbuementslot","article","plural","type","range","extradef","category","primarytype","showcount"]);
const nativeRule=(a)=>({level:Number.isSafeInteger(a?.level)&&a.level>0?a.level:1,vocations:typeof a?.vocation==="string"?a.vocation.split(",").map(x=>x.trim().split(";")[0].trim()).filter(Boolean):null});
const int=v=>typeof v==="string"&&/^-?\d+$/.test(v)?Number(v):null;
const reasons={},deferred=[],planned=[];const reject=(id,name,reason,details=[])=>{reasons[reason]=(reasons[reason]||0)+1;deferred.push({id,name,reason,...(details.length?{details}:{})});};
for(const [id,name,slot,a] of refs){if(gear[id])continue;const original=nativeItems.get(id),item=sourceItems.get(id);if(!original||!item||original[2].toLowerCase()!==name.trim().toLowerCase()){reject(id,name,"native source mismatch");continue;}
const category=item[3],attrs=original[4],kind=String(attrs.weapontype||"").toLowerCase();if(allowedSlots[category]!==slot){reject(id,name,"special or other slot");continue;}
const unknown=Object.keys(attrs).filter(k=>!metadata.has(k));if(unknown.length){reject(id,name,"unsupported native modifiers",unknown.map(k=>k+"="+attrs[k]));continue;}
if(/temporar|underwater|transform|regenerat|invisib|teleport|decay|absorbs|reduces the damage|boosts|increases your/i.test(attrs.description||"")){reject(id,name,"special behavior in description");continue;}
if(int(attrs.extradef)&&int(attrs.extradef)!==0){reject(id,name,"extra defense not implemented");continue;}
if(attrs.type&&!["armor","shield","weapon"].includes(attrs.type.toLowerCase())){reject(id,name,"unsupported native item type");continue;}
const armor=int(attrs.armor),defense=int(attrs.defense),attack=int(attrs.attack),weight=int(attrs.weight),level=int(attrs.level),rule=nativeRule(a);
if(weight===null||weight<0||level!==null&&level<0||level!==null&&level!==rule.level||attrs.vocation&&String(a?.vocation||"")!==attrs.vocation){reject(id,name,"native rule or weight mismatch");continue;}
if(rule.vocations?.some(v=>!["Knight","Elite Knight","Paladin","Royal Paladin","Sorcerer","Master Sorcerer","Druid","Elder Druid","Monk","Exalted Monk","None"].includes(v))){reject(id,name,"unknown vocation");continue;}
if(slot==="shield"&&kind!=="shield"){reject(id,name,"nonstandard shield");continue;}
if(slot==="weapon"&&(!["sword","axe","club"].includes(kind)||attack===null||attack<=0||int(attrs.range)>1)){reject(id,name,"nonstandard melee item");continue;}
if(slot==="shield"&&(defense===null||defense<=0)||!["weapon","shield"].includes(slot)&&(armor===null||armor<=0)){reject(id,name,"no native defensive value");continue;}
const imb=int(attrs.imbuementslot)||0;if(imb&&compat[id]?.slots!==imb){reject(id,name,"unverified imbuement compatibility");continue;}
if(attrs.slottype&&!["head","body","legs","feet","right-hand","left-hand","two-handed","hand"].includes(attrs.slottype.toLowerCase())){reject(id,name,"unsupported slot behavior");continue;}
const g={name,slot,source:"data/items/items.xml",weight};for(const [k,v] of Object.entries({armor,defense,attack,level}))if(v!==null)g[k]=v;
if(rule.vocations?.length)g.voc=rule.vocations;
if(slot==="weapon"){g.weaponType=kind;g.kind="melee";g.range=1;if(attrs.slottype?.toLowerCase()==="two-handed")g.twoHanded=true;}
if(imb)g.imbuementslot=imb;
planned.push([id,g]);gear[id]=g;}
const start=server.indexOf("const originalEquipmentRequirements=new Map("),end=server.indexOf(" const ",start+10);const fnEnd=server.indexOf("\n const ",server.indexOf("function equipmentRequirement(",start));const helper=server.slice(start,fnEnd>0?fnEnd:server.indexOf("\n //",start));
const fn=helper.slice(0,helper.indexOf("\n",helper.indexOf("function equipmentRequirement(")));
assert.ok(fn.includes("function equipmentRequirement"));
const title=p=>p.level>=20?({Knight:"Elite Knight",Paladin:"Royal Paladin",Druid:"Elder Druid",Sorcerer:"Master Sorcerer"})[p.vocation]||p.vocation:p.vocation;
const check=new Function("originalEquipmentReference","gear","vocationTitle",fn+";return equipmentRequirement;")(refs,gear,title);
for(const [id,g] of planned){const level=Math.max(1,g.level||1);if(level>1)assert.equal(check({level:level-1,vocation:g.voc?.[0]||"Knight"},id),false);if(g.voc?.length){for(const v of ["Knight","Paladin","Druid","Sorcerer"]){const p={level:Math.max(level,20),vocation:v};assert.equal(check(p,id),g.voc.some(x=>x===v||x===title(p)));}}else assert.ok(check({level,vocation:"Knight"},id));}
const oldExtra=extra.slice(),allExtra=extra.concat(planned),projected=content.replace(marker("PASSIVE_GEAR",extra),marker("PASSIVE_GEAR",allExtra));new Function(projected);new Function(server);assert.ok(Buffer.byteLength(projected)<=1048576);assert.equal(new Set(allExtra.map(x=>x[0])).size,allExtra.length);
const report={uniqueReferences:new Set(refs.map(x=>x[0])).size,references:refs.length,existingIntegrated:Object.keys(gear).length-planned.length,newIntegrated:planned.length,integratedAfter:Object.keys(gear).length,remainingReferenceOnly:deferred.length,byReason:reasons,added:planned.map(([id,g])=>({id,...g})),deferred,tests:{nativeSource:true,levelAndVocation:true,uniqueIds:true,syntax:true,assetSize:true},limitations:["Only simple base armor, shields and melee mechanics are enabled. Special effects, item upgrades and unsupported Imbuements are not enabled by this import.","No new NPC offers or loot acquisition rules are created."]};console.log(JSON.stringify({...report,deferred:deferred.length}));
if(!push)process.exit(0);assert.equal(git("branch","--show-current"),"ilhama-vps-deploy");const file=path.join(dir,"central-assets.js"),rel=path.relative(root,file);assert.equal(git("status","--porcelain","--",rel),"");
for(let i=0;i<planned.length;i+=12){const batch=planned.slice(i,i+12),next=extra.concat(batch);content=content.replace(marker("PASSIVE_GEAR",extra),marker("PASSIVE_GEAR",next));new Function(content);assert.ok(Buffer.byteLength(content)<=1048576);fs.writeFileSync(file,content);git("diff","--check","--",rel);git("add","--",rel);git("commit","-m","Equipment: enable "+batch.length+" verified base items");git("push","origin","HEAD:refs/heads/ilhama-vps-deploy");extra=next;console.log(JSON.stringify({batch:batch.length,commit:git("rev-parse","HEAD")}));}
const audit=path.join(dir,"passive-gear-audit.json");fs.writeFileSync(audit,JSON.stringify(report,null,2)+"\n");git("add","--",path.relative(root,audit));if(git("status","--porcelain","--",path.relative(root,audit))){git("commit","-m","Equipment: record native integration audit");git("push","origin","HEAD:refs/heads/ilhama-vps-deploy");}console.log(JSON.stringify({finished:true,commit:git("rev-parse","HEAD")}));
