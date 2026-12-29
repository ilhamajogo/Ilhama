"use strict";
const http = require("node:http");
const net = require("node:net");
const crypto = require("node:crypto");
const browserFiles = require("./browser-files.cjs");
const { WebSocketServer, WebSocket } = require("ws");

const gameHost = process.env.GAME_HOST || "ilhama-game-7hwa";
const loginHost = process.env.LOGIN_HOST || "ilhama-login-7hwa";
const gamePort = 7172, loginPort = 8088;
const token = process.env.GATEWAY_TOKEN || "";
const publicOrigin = process.env.PUBLIC_ORIGIN || "https://ilhama-gateway-test.onrender.com";
const publicUrl = new URL(publicOrigin);
const vpsMode=process.env.ILHAMA_VPS_MODE==="1";
const publicMode=vpsMode&&process.env.VORVIK_PUBLIC_ACCOUNTS==="1";
// The private VPS must never silently register players in the Render database.
const accountSite = vpsMode ? null : "https://ilhama-site-7hwa.onrender.com";
const cookieName = "__Host-ilhama-test";
const maxClients = 12;
let accessAttempts = 0;
setInterval(()=>{accessAttempts=0;},60000).unref();
let clients = 0;
const wsServer = new WebSocketServer({noServer:true,maxPayload:65536,perMessageDeflate:false});
function equal(a,b) {
  const x=Buffer.from(a),y=Buffer.from(b);
  return x.length===y.length && crypto.timingSafeEqual(x,y);
}
function sessionValue() {
  return crypto.createHmac("sha256",token).update("ilhama-browser-test-v1").digest("hex");
}
function authorized(req) {
  if(publicMode) return !req.headers.origin||req.headers.origin===publicOrigin;
  if (token.length < 32) return false;
  if (equal(req.headers.authorization || "", "Bearer "+token)) return true;
  if (req.headers.origin && req.headers.origin !== publicOrigin) return false;
  const cookie=(req.headers.cookie || "").split(";").map(s=>s.trim()).find(s=>s.startsWith(cookieName+"="));
  return !!cookie && equal(cookie.slice(cookieName.length+1),sessionValue());
}
function rewriteWorlds(body) {
  try {
    const data=JSON.parse(body);
    if(Array.isArray(data?.playdata?.worlds)) {
      for(const world of data.playdata.worlds) {
        for(const key of ["externaladdress","externaladdressprotected","externaladdressunprotected"]) world[key]=publicUrl.hostname;
        for(const key of ["externalport","externalportprotected","externalportunprotected"]) world[key]=Number(publicUrl.port||443);
      }
      return JSON.stringify(data);
    }
  } catch {}
  return body;
}
function json(res,status,data) {
  res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
  res.end(JSON.stringify(data));
}
function probe(host,port) {
  return new Promise(resolve=>{
    const socket = net.createConnection({host,port});
    let done=false;
    function finish(ok){if(done)return;done=true;socket.destroy();resolve(ok);}
    socket.setTimeout(2500);
    socket.once("connect",()=>finish(true));
    socket.once("timeout",()=>finish(false));
    socket.once("error",()=>finish(false));
  });
}
// Check the HTTP login route without authenticating any account.
function probeLoginHttp(){
  return new Promise(resolve=>{
    const body=JSON.stringify({type:"cacheinfo"});
    let finished=false;
    const finish=ok=>{if(!finished){finished=true;resolve(ok);}};
    const req=http.request({host:loginHost,port:loginPort,path:"/login",method:"POST",headers:{"Content-Type":"application/json","Content-Length":Buffer.byteLength(body)},timeout:4000},res=>{
      let bytes=0;
      const chunks=[];
      res.on("data",c=>{bytes+=c.length;if(bytes>65536){finish(false);res.destroy();}else chunks.push(c);});
      res.on("error",()=>finish(false));
      res.on("end",()=>{
        try{
          const payload=JSON.parse(Buffer.concat(chunks).toString("utf8"));
          // Older login-server releases return a structured 501 for cacheinfo.
          // This proves HTTP route reachability, not successful authentication.
          const object=payload!==null&&typeof payload==="object"&&!Array.isArray(payload);
          const unsupported=object&&res.statusCode===501&&payload.status==="not implemented";
          finish(object&&(res.statusCode===200||unsupported));
        }catch{finish(false);}
      });
    });
    req.on("timeout",()=>{finish(false);req.destroy();});
    req.on("error",()=>finish(false));
    req.end(body);
  });
}
let loginHttpReady=false;
let readiness={game:false,login:false};
let checking=false;
async function refresh(){
  if(checking)return;
  checking=true;
  try {
    const [game,login,httpLogin]=await Promise.all([probe(gameHost,gamePort),probe(loginHost,loginPort),probeLoginHttp()]);
    if(httpLogin!==loginHttpReady)console.log("login HTTP route readiness",httpLogin);
    loginHttpReady=httpLogin;
    const next={game,login};
    if(JSON.stringify(next)!==JSON.stringify(readiness)) console.log("upstream readiness",JSON.stringify(next));
    readiness=next;
  } finally {checking=false;}
}
refresh();
setInterval(refresh,30000).unref();

function createVorvikWorld(clock=Date.now,rng=Math.random){
 const players=new Map(),mobs=new Map(),effects=[],corpses=new Map();
 const buildings=[{x:3,y:4,w:5,h:4,name:"Templo"},{x:12,y:4,w:5,h:4,name:"Depósito"},{x:21,y:4,w:5,h:4,name:"Mercador"},{x:3,y:15,w:5,h:4,name:"Treino"},{x:21,y:15,w:5,h:4,name:"Bosses"}];
 const portals=[{x:15,y:2,zone:"city",to:"hunt",name:"Hunt · Bosque"},{x:15,y:20,zone:"hunt",to:"city",name:"Voltar à cidade"}];
 // Generated from pinned source definitions. Do not manually change data.
 const sourceCatalog={"sourceRevision":"2dbf1fd4c29effb003f07e66f4d367ccc6cd5c1c","gear":{"3066":{"name":"snakebite rod","slot":"weapon","source":"data/items/items.xml","range":3,"mana":2,"level":6,"kind":"earth","min":8,"max":18,"voc":["Druid","Elder Druid"]},"3074":{"name":"wand of vortex","slot":"weapon","source":"data/items/items.xml","range":3,"mana":1,"level":6,"kind":"magic","min":8,"max":18,"voc":["Sorcerer","Master Sorcerer"]},"3268":{"name":"hand axe","slot":"weapon","source":"data/items/items.xml","attack":10,"defense":5,"kind":"melee","range":1},"3271":{"name":"spike sword","slot":"weapon","source":"data/items/items.xml","attack":24,"defense":21,"kind":"melee","range":1},"3277":{"name":"spear","slot":"weapon","source":"data/items/items.xml","attack":25,"range":3,"maxhitchance":76,"breakChance":3,"kind":"spear"},"3336":{"name":"studded club","slot":"weapon","source":"data/items/items.xml","attack":9,"defense":8,"kind":"melee","range":1},"3355":{"name":"leather helmet","slot":"head","source":"data/items/items.xml","armor":1},"3358":{"name":"chain armor","slot":"body","source":"data/items/items.xml","armor":6},"3361":{"name":"leather armor","slot":"body","source":"data/items/items.xml","armor":4},"3412":{"name":"wooden shield","slot":"shield","source":"data/items/items.xml","defense":14},"3552":{"name":"leather boots","slot":"feet","source":"data/items/items.xml","armor":1}},"monsters":{"Wolf":{"lookType":27,"hp":25,"xp":18,"speed":82,"armor":5,"defense":5,"damage":20,"minDamage":0,"interval":2000,"runHealth":8,"corpse":5968,"loot":[{"id":3577,"name":"meat","chance":55000,"max":2},{"id":5897,"name":"wolf paw","chance":980,"max":1}],"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":0,"EARTHDAMAGE":5,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":-5,"HOLYDAMAGE":5,"DEATHDAMAGE":-5},"source":"data-canary/monster/mammals/wolf.lua"},"Slime":{"lookType":19,"hp":150,"xp":160,"speed":60,"armor":15,"defense":15,"damage":110,"minDamage":0,"interval":2000,"runHealth":0,"corpse":2127,"loot":[],"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":-10,"EARTHDAMAGE":100,"FIREDAMAGE":-10,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":20,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"source":"data-canary/monster/slimes/slime.lua"},"Cave Rat":{"lookType":56,"hp":30,"xp":10,"speed":75,"armor":5,"defense":5,"damage":10,"minDamage":0,"interval":2000,"runHealth":3,"corpse":5964,"loot":[{"id":3031,"name":"gold coin","chance":85000,"max":2},{"id":3598,"name":"cookie","chance":750,"max":1},{"id":3607,"name":"cheese","chance":30000,"max":1},{"id":3492,"name":"worm","chance":9700,"max":2}],"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":-10,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"source":"data-canary/monster/mammals/cave_rat.lua"},"Spider":{"lookType":30,"hp":20,"xp":12,"speed":76,"armor":2,"defense":2,"damage":9,"minDamage":0,"interval":2000,"runHealth":6,"corpse":5961,"loot":[{"id":3031,"name":"gold coin","chance":65150,"max":5},{"id":8031,"name":"spider fangs","chance":960,"max":1}],"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":-20,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"source":"data-canary/monster/vermins/spider.lua"},"Troll":{"lookType":15,"hp":50,"xp":20,"speed":63,"armor":10,"defense":10,"damage":15,"minDamage":0,"interval":2000,"runHealth":15,"corpse":5960,"loot":[{"id":3003,"name":"rope","chance":7950,"max":1},{"id":3031,"name":"gold coin","chance":65300,"max":12},{"id":3054,"name":"silver amulet","chance":80,"max":1},{"id":3268,"name":"hand axe","chance":18000,"max":1},{"id":3277,"name":"spear","chance":13000,"max":1},{"id":3336,"name":"studded club","chance":5000,"max":1},{"id":3355,"name":"leather helmet","chance":12000,"max":1},{"id":3412,"name":"wooden shield","chance":4730,"max":1},{"id":3552,"name":"leather boots","chance":10000,"max":1},{"id":3577,"name":"meat","chance":15000,"max":1},{"id":9689,"name":"bunch of troll hair","chance":1000,"max":1},{"id":23986,"name":"heavy old tome","chance":1000,"max":1}],"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":25,"EARTHDAMAGE":-10,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":10,"DEATHDAMAGE":-10},"source":"data-canary/monster/humanoids/troll.lua"}},"vocations":{"Sorcerer":{"hp":5,"mp":30,"hpTick":12000,"mpTick":3000,"hpAmount":1,"mpAmount":2,"attackSpeed":2000,"baseSpeed":110,"skill":10,"magic":0,"source":"data/XML/vocations.xml"},"Druid":{"hp":5,"mp":30,"hpTick":12000,"mpTick":3000,"hpAmount":1,"mpAmount":2,"attackSpeed":2000,"baseSpeed":110,"skill":10,"magic":0,"source":"data/XML/vocations.xml"},"Paladin":{"hp":10,"mp":15,"hpTick":8000,"mpTick":4000,"hpAmount":1,"mpAmount":2,"attackSpeed":2000,"baseSpeed":110,"skill":10,"magic":0,"source":"data/XML/vocations.xml"},"Knight":{"hp":15,"mp":5,"hpTick":6000,"mpTick":6000,"hpAmount":1,"mpAmount":2,"attackSpeed":2000,"baseSpeed":110,"skill":10,"magic":0,"source":"data/XML/vocations.xml"}},"outfits":{"128":{"name":"Citizen","type":1,"source":"data/XML/outfits.xml"},"129":{"name":"Hunter","type":1,"source":"data/XML/outfits.xml"},"130":{"name":"Mage","type":1,"source":"data/XML/outfits.xml"},"131":{"name":"Knight","type":1,"source":"data/XML/outfits.xml"},"136":{"name":"Citizen","type":0,"source":"data/XML/outfits.xml"},"137":{"name":"Hunter","type":0,"source":"data/XML/outfits.xml"},"138":{"name":"Mage","type":0,"source":"data/XML/outfits.xml"},"139":{"name":"Knight","type":0,"source":"data/XML/outfits.xml"}},"notes":"Selected data extracted from source; not a full implementation of Canary combat. Initial test spawn, movement, damage blocking and starter loadout remain VorviK test configuration."};
 const vocs=sourceCatalog.vocations,gear=sourceCatalog.gear,outfits=sourceCatalog.outfits;
 const offensive={"Knight":{"name":"Brutal Strike","words":"exori ico","level":16,"mana":30,"range":1,"premium":false,"cooldown":6000,"source":"data/scripts/spells/attack/brutal_strike.lua"},"Energy":{"name":"Energy Strike","words":"exori vis","level":12,"mana":20,"range":3,"premium":true,"cooldown":2000,"source":"data/scripts/spells/attack/energy_strike.lua"},"Terra":{"name":"Terra Strike","words":"exori tera","level":13,"mana":20,"range":3,"premium":false,"cooldown":2000,"source":"data/scripts/spells/attack/terra_strike.lua"}};
 function premium(p){return Number.isSafeInteger(p.premiumUntil)&&p.premiumUntil>clock();}
 function spellFor(p){return p.vocation==='Knight'?offensive.Knight:p.vocation==='Paladin'?null:premium(p)?offensive.Energy:offensive.Terra;}
 const progression={"bases":[50,50,50,50,30,100,20],"min":10,"manaBase":1600,"multipliers":{"Knight":{"mana":3,"skills":[1.1,1.1,1.1,1.1,1.4,1.1,1.1]},"Paladin":{"mana":1.4,"skills":[1.2,1.2,1.2,1.2,1.1,1.1,1.1]},"Sorcerer":{"mana":1.1,"skills":[1.5,2,2,2,2,1.5,1.1]},"Druid":{"mana":1.1,"skills":[1.5,1.8,1.8,1.8,1.8,1.5,1.1]}}},premiumOffers=[{"price":250,"id":3030,"days":30},{"price":750,"id":3090,"days":90},{"price":1500,"id":3180,"days":180},{"price":3000,"id":3360,"days":360}];
 const skillNames=["Fist Fighting","Club Fighting","Sword Fighting","Axe Fighting","Distance Fighting","Shielding","Fishing"];
 function skillReq(p,i,level){return Math.floor(progression.bases[i]*Math.pow(progression.multipliers[p.vocation].skills[i],level-progression.min-1));}
 function manaReq(p,level){return Math.floor(progression.manaBase*Math.pow(progression.multipliers[p.vocation].mana,level-1));}
 function skillGain(p,i,count){const sk=p.skills[i];if(!sk||count<=0)return;sk.tries+=count;while(sk.level<200&&sk.tries>=skillReq(p,i,sk.level+1)){sk.tries-=skillReq(p,i,sk.level+1);sk.level++;p.notice=skillNames[i]+" "+sk.level;}}
 function spendMana(p,amount){if(amount<=0)return;p.mp-=amount;p.manaSpent+=amount;while(p.magicLevel<200&&p.manaSpent>=manaReq(p,p.magicLevel+1)){p.manaSpent-=manaReq(p,p.magicLevel+1);p.magicLevel++;p.notice="Magic Level "+p.magicLevel;}}
 function weaponSkill(p){const id=p.equipment.weapon;return id===3271?2:id===3268?3:id===3336?1:id===3277?4:0;}
 const starters={Knight:3271,Paladin:3277,Sorcerer:3074,Druid:3066};
 const slots=["head","body","feet","weapon","shield"];
 function weapon(p){return gear[p.equipment.weapon]||{name:"Fist",range:1,kind:"melee",attack:7,defense:0};}
 function protection(p){let armor=0,defense=0;for(const id of Object.values(p.equipment)){const g=gear[id];if(g){armor+=g.armor||0;defense=Math.max(defense,g.defense||0);}}return {armor,defense};}
 function allowed(p,id){const g=gear[id];return !!g&&(!g.voc||g.voc.includes(p.vocation))&&p.level>=(g.level||1);}
 function equip(p,id){if(!Number.isInteger(id)||!allowed(p,id)||!(p.loot[id]>0))return false;const g=gear[id],prev=p.equipment[g.slot];if(prev)p.loot[prev]=(p.loot[prev]||0)+1;if(--p.loot[id]===0)delete p.loot[id];p.equipment[g.slot]=id;p.notice=g.name+" equipado.";return true;}
 function unequip(p,slot){if(!slots.includes(slot)||!p.equipment[slot])return false;const id=p.equipment[slot];delete p.equipment[slot];p.loot[id]=(p.loot[id]||0)+1;p.notice=gear[id].name+" removido.";return true;}
 const types=sourceCatalog.monsters,bestiaryCatalog={"Wolf":{"raceId":27,"first":10,"second":100,"total":250,"charms":5,"stars":1,"source":"data-canary/monster/mammals/wolf.lua"},"Slime":{"raceId":19,"first":25,"second":250,"total":500,"charms":15,"stars":2,"source":"data-canary/monster/slimes/slime.lua"},"Cave Rat":{"raceId":56,"first":10,"second":100,"total":250,"charms":5,"stars":1,"source":"data-canary/monster/mammals/cave_rat.lua"},"Spider":{"raceId":30,"first":10,"second":100,"total":250,"charms":5,"stars":1,"source":"data-canary/monster/vermins/spider.lua"},"Troll":{"raceId":15,"first":10,"second":100,"total":250,"charms":5,"stars":1,"source":"data-canary/monster/humanoids/troll.lua"}};
 function beginHunt(p,now){p.huntReport={start:now,end:null,xp:0,gold:0,kills:0,damageDealt:0,damageTaken:0};}
 function report(p){const r=p.huntReport;if(!r)return null;const seconds=Math.max(0,Math.floor(((r.end??clock())-r.start)/1000));return {...r,seconds,xpPerHour:seconds>=60?Math.floor(r.xp*3600/seconds):null,goldPerHour:seconds>=60?Math.floor(r.gold*3600/seconds):null,nextLevelSeconds:seconds>=60&&r.xp>0?Math.ceil(Math.max(0,required(p.level+1)-p.xp)*seconds/r.xp):null};}
 function bestiary(p){return Object.entries(bestiaryCatalog).map(([name,b])=>{const kills=p.bestiary[name]||0;return {name,lookType:types[name].lookType,kills,first:b.first,second:b.second,total:b.total,stage:kills>=b.total?3:kills>=b.second?2:kills>=b.first?1:0,progress:Math.min(1,kills/b.total),charms:b.charms,stars:b.stars};});}
 let nextId=1,nextEffect=1,nextCorpse=1;
 for(let i=0;i<12;i++){const x=4+(i%4)*7,y=4+Math.floor(i/4)*5,id="m"+i,name=["Slime","Troll","Spider","Slime","Wolf","Troll","Cave Rat","Spider","Wolf","Cave Rat","Spider","Wolf"][i],d=types[name];mobs.set(id,{id,name,zone:"hunt",lookType:d.lookType,x,y,sx:x,sy:y,hp:d.hp,maxHp:d.hp,dir:2,deadUntil:0,nextHit:0,nextMove:0,moveDuration:420,lastDamage:0,hitAt:0});}
 const dist=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
 const decor={city:[],hunt:[]};
 for(let y=2;y<21;y++)for(let x=2;x<29;x++){
  const n=(x*91+y*37)%29;
  if(Math.abs(x-15)<=2||Math.abs(y-11)<=2||buildings.some(b=>x>=b.x-1&&x<=b.x+b.w&&y>=b.y-1&&y<=b.y+b.h))continue;
  if(n===0)decor.city.push({x,y,item:3614});
  else if(n===2)decor.city.push({x,y,item:3681});
 }
 for(let y=2;y<21;y++)for(let x=2;x<29;x++){
  if(Math.abs(x-15)<=2||[...mobs.values()].some(m=>dist(m,{x,y})<=1))continue;
  const n=(x*91+y*37)%23;if(n===0)decor.hunt.push({x,y,item:3614});else if(n===3)decor.hunt.push({x,y,item:3681});
 }
 const blocked=new Map(Object.entries(decor).map(([zone,items])=>[zone,new Set(items.map(d=>d.x+","+d.y))]));
 const inside=(zone,x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>0&&x<30&&y>0&&y<22&&!blocked.get(zone)?.has(x+","+y)&&(zone!=="city"||!buildings.some(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h));
 const occupied=(zone,x,y,except)=>[...players.values(),...(zone==="hunt"?mobs.values():[])].some(a=>a!==except&&a.zone===zone&&a.hp>0&&a.x===x&&a.y===y);
 const open=(zone,x,y,a)=>inside(zone,x,y)&&!occupied(zone,x,y,a);
 const adjacent=[[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]];
 function line(a,b){let x=a.x,y=a.y,dx=Math.abs(b.x-x),dy=-Math.abs(b.y-y),sx=x<b.x?1:-1,sy=y<b.y?1:-1,err=dx+dy;for(let i=0;i<65;i++){if(x===b.x&&y===b.y)return true;const e=2*err;if(e>=dy){err+=dy;x+=sx;}if(e<=dx){err+=dx;y+=sy;}if(!inside(a.zone,x,y))return false;}return false;}
 function route(p,g,range=0){const zone=p.zone,q=[{x:p.x,y:p.y,first:null}],seen=new Set([p.x+","+p.y]);for(let i=0;i<q.length;i++){const n=q[i];if(dist(n,g)<=range&&(range===0||line({...n,zone},g)))return n.first;for(const [dx,dy] of adjacent){const x=n.x+dx,y=n.y+dy,k=x+","+y;if(seen.has(k)||!open(zone,x,y,p)||(dx&&dy&&(!inside(zone,n.x+dx,n.y)||!inside(zone,n.x,n.y+dy))))continue;seen.add(k);q.push({x,y,first:n.first||{x,y}});}}return null;}
 function face(a,b){if(a.x!==b.x||a.y!==b.y)a.dir=Math.abs(b.x-a.x)>Math.abs(b.y-a.y)?(b.x>a.x?1:3):(b.y>a.y?2:0);}
 function moveTo(p,n,now){if(!n||!open(p.zone,n.x,n.y,p))return false;const diag=n.x!==p.x&&n.y!==p.y;face(p,n);p.fromX=p.x;p.fromY=p.y;p.moveAt=now;p.x=n.x;p.y=n.y;p.moveDuration=Math.round((p.id.startsWith("m")?420*82/types[p.name].speed:200)*(diag?1.5:1));p.nextMove=now+p.moveDuration;return true;}
 function step(p,g,now,range=0){return moveTo(p,route(p,g,range),now);}
 function spawn(p,zone){const y=zone==="city"?12:19;for(let r=0;r<6;r++)for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++)if(Math.max(Math.abs(dx),Math.abs(dy))===r&&open(zone,15+dx,y+dy,p))return {x:15+dx,y:y+dy};return null;}
 const required=l=>Math.max(0,(50*l*l*l-300*l*l+850*l-600)/3);
 function join(name,vocation){
  if(players.size>=12||typeof name!=="string"||!/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ ]{2,19}$/u.test(name)||!["Knight","Paladin","Druid","Sorcerer"].includes(vocation)||[...players.values()].some(p=>p.name.toLowerCase()===name.toLowerCase()))return null;
  const v=vocs[vocation],pos=spawn(null,"city");if(!pos)return null;const now=clock(),id="p"+nextId++;
  const p={id,name,vocation,zone:"city",...pos,hp:185,maxHp:185,mp:90,maxMp:90,level:8,xp:required(8),gold:0,dir:2,goal:null,target:null,auto:false,chase:false,nextMove:0,nextHit:0,nextHeal:0,nextHp:now+v.hpTick,nextMp:now+v.mpTick,notice:"Bem-vindo à cidade inicial.",kills:0,hitAt:0,lookType:129,loot:{},moveDuration:200,moveAt:0,fromX:pos.x,fromY:pos.y,lastDamage:0,walk:null,travel:false,lootGoal:null,equipment:{weapon:starters[vocation],head:3355,body:vocation==="Knight"?3358:3361,feet:3552,shield:3412},nextSpell:0,premiumUntil:0,skills:progression.bases.map(()=>({level:progression.min,tries:0})),magicLevel:0,manaSpent:0,bestiary:{},huntReport:null};players.set(id,p);return p;
 }
 function emit(zone,kind,a,b,amount,now){if(zone==="hunt"&&kind!=="heal"){if(a.huntReport&&a.huntReport.end===null)a.huntReport.damageDealt+=amount;if(b.huntReport&&b.huntReport.end===null)b.huntReport.damageTaken+=amount;}const impact=kind==="heal"?13:amount===0?4:kind==="magic"?38:kind==="earth"?21:kind==="terra"?47:kind==="strike"?10:1;
  effects.push({id:nextEffect++,zone,kind,impact,missile:kind==="arrow"?3:kind==="spear"?1:kind==="magic"?5:kind==="earth"||kind==="terra"?39:0,x:a.x,y:a.y,tx:b.x,ty:b.y,amount,at:now});if(effects.length>100)effects.shift();}
 function enter(p,zone){const pos=spawn(p,zone);if(!pos){p.notice="Entrada ocupada.";return false;}if(p.zone!==zone){if(zone==="hunt")beginHunt(p,clock());else if(p.huntReport&&p.huntReport.end===null)p.huntReport.end=clock();}p.zone=zone;Object.assign(p,pos);p.fromX=p.x;p.fromY=p.y;p.moveAt=0;p.goal=null;p.target=null;p.auto=false;p.chase=false;p.walk=null;p.travel=false;p.lootGoal=null;p.nextMove=0;p.notice=zone==="city"?"Você retornou à cidade.":"Bosque: toque numa criatura para atacar.";return true;}
 const roll=(lo,hi)=>Math.round(lo+(hi-lo)*(rng()+rng())/2);
 function heal(p,now){const knight=p.vocation==="Knight",cost=knight?40:20;if(p.level<8||p.mp<cost||now<p.nextHeal||p.hp>=p.maxHp){p.notice=p.mp<cost?"Mana insuficiente.":p.hp>=p.maxHp?"Vida completa.":"Magia em recarga.";return false;}
  const ml=p.magicLevel,l=p.level,lo=l*.2+ml*(knight?4:1.4)+(knight?25:8),hi=l*.2+ml*(knight?7.95:1.795)+(knight?51:11),amount=Math.min(p.maxHp-p.hp,roll(lo,hi));spendMana(p,cost);p.hp+=amount;p.nextHeal=now+1000;p.notice=(knight?"exura ico":"exura")+" · +"+amount+" HP";emit(p.zone,"heal",p,p,amount,now);return true;}
 function command(p,m){if(!p||!m||typeof m!=="object")return;
  if(["move","walk","attack","auto","portal","stop"].includes(m.type))p.lootGoal=null;
  if(m.type==="move"&&inside(p.zone,m.x,m.y)){p.goal={x:m.x,y:m.y};p.auto=false;p.chase=false;p.walk=null;p.travel=false;}
  else if(m.type==="walk"&&Number.isInteger(m.dx)&&Number.isInteger(m.dy)&&Math.abs(m.dx)<=1&&Math.abs(m.dy)<=1){if(m.dx===0&&m.dy===0){p.walk=null;return;}p.walk={dx:m.dx,dy:m.dy,until:clock()+450};p.goal=null;p.chase=false;p.auto=false;p.travel=false;}
  else if(m.type==="attack"&&p.zone==="hunt"&&typeof m.id==="string"&&mobs.get(m.id)?.hp>0){p.target=m.id;p.goal=null;p.auto=false;p.chase=true;p.walk=null;p.travel=false;}
  else if(m.type==="auto"&&p.zone==="hunt"){p.auto=m.on===true;p.goal=null;p.target=null;p.chase=p.auto;p.walk=null;p.travel=false;}
  else if(m.type==="portal"){const q=portals.find(q=>q.zone===p.zone);if(q&&dist(p,q)<=2)enter(p,q.to);else if(q){p.goal={x:q.x,y:q.y};p.target=null;p.auto=false;p.chase=false;p.walk=null;p.travel=true;p.notice="Caminhando ao portal.";}}
  else if(m.type==="stop"){p.target=null;p.goal=null;p.auto=false;p.chase=false;p.walk=null;p.travel=false;}
  else if(m.type==="loot"&&p.zone==="hunt"&&typeof m.id==="string"){const c=corpses.get(m.id);if(!c||c.owner!==p.id||c.until<=clock())return;if(dist(p,c)<=1)takeLoot(p,c);else{p.lootGoal=c.id;p.goal={x:c.x,y:c.y};p.target=null;p.walk=null;p.travel=false;p.auto=false;p.chase=false;}}
  else if(m.type==="equip"){if(!equip(p,m.id))p.notice="Item indisponível ou incompatível com sua vocação.";}
  else if(m.type==="unequip")unequip(p,m.slot);
  else if(m.type==="outfit"&&Number.isInteger(m.id)&&Object.hasOwn(outfits,m.id)){p.lookType=m.id;p.notice="Outfit alterado.";}
  else if(m.type==="spell")castStrike(p,clock());
  else if(m.type==="heal")heal(p,clock());
  else if(m.type==="rest"&&p.zone==="city"){p.hp=p.maxHp;p.mp=p.maxMp;p.notice="Vida e mana restauradas na cidade.";}
 }
 function castStrike(p,now){
  const knight=p.vocation==="Knight",mage=p.vocation==="Sorcerer"||p.vocation==="Druid";
  if(!knight&&!mage){p.notice="Magia ofensiva ainda indisponível para esta vocação.";return false;}
  const rule=spellFor(p),level=rule.level,cost=rule.mana,m=p.zone==="hunt"&&mobs.get(p.target),w=weapon(p),v=vocs[p.vocation];
  if(rule.premium&&!premium(p)){p.notice="Premium necessário.";return false;}
  if(p.level<level){p.notice="Magia desbloqueada no nível "+level+".";return false;}
  if(!m||m.hp<=0||dist(p,m)>rule.range||!line(p,m)){p.notice="Selecione um alvo ao alcance.";return false;}
  if(knight&&!p.equipment.weapon){p.notice="Equipe uma arma.";return false;}
  if(p.mp<cost||now<p.nextSpell){p.notice=p.mp<cost?"Mana insuficiente.":"Magia em recarga.";return false;}
  const base=p.level/5,skill=p.skills[weaponSkill(p)].level*(w.attack||0),lo=knight?(skill*.02+4+base)*1.28:base+p.magicLevel*1.403+8,hi=knight?(skill*.04+9+base)*1.28:base+p.magicLevel*2.203+13;
  const earth=rule.words==="exori tera",d=types[m.name],element=knight?"PHYSICALDAMAGE":earth?"EARTHDAMAGE":"ENERGYDAMAGE";const damage=Math.min(m.hp,Math.max(0,Math.round((roll(lo,hi)-(knight?Math.floor(d.armor/2):0))*(1-(d.elements[element]||0)/100))));
  spendMana(p,cost);p.nextSpell=now+rule.cooldown;face(p,m);m.hp-=damage;m.lastDamage=damage;m.hitAt=now;
  emit(p.zone,knight?"strike":earth?"terra":"magic",p,m,damage,now);p.notice=rule.words+" · "+damage;if(!m.hp)defeat(p,m,now);return true;
 }
 function takeLoot(p,c){if(!c||c.owner!==p.id||c.until<=clock()||p.zone!==c.zone||dist(p,c)>1)return false;const collected=[];for(const item of c.items){if(item.id===3031){p.gold+=item.n;if(p.huntReport&&p.huntReport.end===null)p.huntReport.gold+=item.n;}else p.loot[item.id]=(p.loot[item.id]||0)+item.n;collected.push(item.n+" "+item.name);}c.items=[];c.looted=true;p.lootGoal=null;p.goal=null;p.notice=collected.length?"Saque: "+collected.join(", "):"Sem itens.";return true;}
 function defeat(p,m,now){const d=types[m.name];m.deadUntil=now+8000;p.xp+=d.xp;p.kills++;p.bestiary[m.name]=(p.bestiary[m.name]||0)+1;if(p.huntReport&&p.huntReport.end===null){p.huntReport.kills++;p.huntReport.xp+=d.xp;}p.target=null;const items=[];for(const item of d.loot)if(rng()*100000<item.chance)items.push({id:item.id,name:item.name,n:1+Math.floor(rng()*item.max)});
  const c={id:"c"+nextCorpse++,x:m.x,y:m.y,zone:p.zone,item:d.corpse,owner:p.id,items,looted:false,until:now+45000,name:m.name};corpses.set(c.id,c);while(corpses.size>60)corpses.delete(corpses.keys().next().value);
  p.notice=m.name+" derrotado · +"+d.xp+" XP";if(p.auto&&dist(p,c)<=1)takeLoot(p,c);
  const v=vocs[p.vocation];while(p.xp>=required(p.level+1)){p.level++;p.maxHp+=v.hp;p.maxMp+=v.mp;p.hp=p.maxHp;p.mp=p.maxMp;p.notice="Nível "+p.level+" alcançado!";}}
 function tick(now){
  while(effects.length&&now-effects[0].at>1000)effects.shift();for(const [id,c] of corpses)if(c.until<=now)corpses.delete(id);
  for(const m of mobs.values())if(m.hp===0&&now>=m.deadUntil&&open("hunt",m.sx,m.sy,m)){m.x=m.sx;m.y=m.sy;m.hp=m.maxHp;m.nextHit=now+1000;m.nextMove=now;m.hitAt=0;m.moveAt=0;m.fromX=m.x;m.fromY=m.y;}
  for(const p of players.values()){const v=vocs[p.vocation],w=weapon(p);
   if(now>=p.nextHp){p.hp=Math.min(p.maxHp,p.hp+v.hpAmount);p.nextHp=now+v.hpTick;}if(now>=p.nextMp){p.mp=Math.min(p.maxMp,p.mp+v.mpAmount);p.nextMp=now+v.mpTick;}
   if(p.auto&&p.zone==="hunt"&&(!p.target||!mobs.get(p.target)?.hp)){p.target=[...mobs.values()].filter(m=>m.hp>0).sort((a,b)=>dist(p,a)-dist(p,b))[0]?.id||null;p.chase=true;}
   const m=p.zone==="hunt"&&p.target?mobs.get(p.target):null;
   if(p.walk&&p.walk.until<now)p.walk=null;
   if(p.walk&&now>=p.nextMove){const n={x:p.x+p.walk.dx,y:p.y+p.walk.dy};const diagonal=p.walk.dx&&p.walk.dy;if((diagonal&&(!inside(p.zone,p.x+p.walk.dx,p.y)||!inside(p.zone,p.x,p.y+p.walk.dy)))||!moveTo(p,n,now))p.nextMove=now+100;}
   if(p.travel&&now>=p.nextMove){const portal=portals.find(q=>q.zone===p.zone);if(portal&&dist(p,portal)<=2){enter(p,portal.to);continue;}}
   if(p.lootGoal){const c=corpses.get(p.lootGoal);if(!c||c.looted){p.lootGoal=null;p.goal=null;}else if(dist(p,c)<=1){takeLoot(p,c);}else if(now>=p.nextMove){if(!step(p,c,now,1))p.nextMove=now+150;}}
   if(!p.lootGoal&&p.goal&&now>=p.nextMove){if(dist(p,p.goal)===0||!step(p,p.goal,now,p.travel?2:0))p.goal=null;}
   if(m&&m.hp>0){
    if(p.chase&&!p.goal&&!p.walk&&(dist(p,m)>w.range||!line(p,m))&&now>=p.nextMove){if(!step(p,m,now,w.range))p.nextMove=now+200;}
    if(dist(p,m)<=w.range&&line(p,m)&&now>=p.nextHit){face(p,m);p.nextHit=now+v.attackSpeed;if(p.mp<(w.mana||0)){p.notice="Mana insuficiente para atacar.";}else{
     spendMana(p,w.mana||0);const d=types[m.name],min=Math.floor(p.level/5),magic=w.kind==="magic"||w.kind==="earth",max=magic?w.max:Math.round((w.kind==="melee"?.085:.09)*w.attack*p.skills[weaponSkill(p)].level+min);
     const damage=Math.min(m.hp,Math.max(0,Math.round((roll(magic?w.min:min,max)-(magic?0:Math.floor(d.armor/2)))*(1-(d.elements[w.kind==="earth"?"EARTHDAMAGE":w.kind==="magic"?"ENERGYDAMAGE":"PHYSICALDAMAGE"]||0)/100))));if(!magic)skillGain(p,weaponSkill(p),w.kind==="spear"?(damage>0?2:1):1);m.hp-=damage;m.lastDamage=damage;m.hitAt=now;p.hitAt=now;emit(p.zone,w.kind,p,m,damage,now);p.notice=damage?"Ataque: "+damage:"Ataque bloqueado";if(m.hp===0)defeat(p,m,now);}}
   }else if(p.target){p.target=null;}
  }
  for(const m of mobs.values()){if(m.hp<=0)continue;const d=types[m.name],p=[...players.values()].filter(p=>p.zone==="hunt"&&dist(m,p)<=5).sort((a,b)=>dist(m,a)-dist(m,b))[0];if(!p)continue;
   if(d.runHealth>0&&m.hp<=d.runHealth&&now>=m.nextMove){const options=adjacent.map(([dx,dy])=>({x:m.x+dx,y:m.y+dy})).filter(n=>open("hunt",n.x,n.y,m)&&dist(n,p)>dist(m,p)).sort((a,b)=>dist(b,p)-dist(a,p));if(moveTo(m,options[0],now))continue;}
   if(dist(p,m)>1&&now>=m.nextMove){if(!step(m,p,now,1))m.nextMove=now+300;}
   if(dist(p,m)<=1&&now>=m.nextHit){face(m,p);m.nextHit=now+d.interval;const prot=protection(p),damage=Math.min(p.hp,Math.max(0,roll(d.minDamage,d.damage)-Math.floor(prot.defense*.3)-Math.floor(prot.armor*.5)));if(p.equipment.shield)skillGain(p,5,1);p.hp-=damage;p.lastDamage=damage;emit("hunt","melee",m,p,damage,now);if(p.hp===0){if(enter(p,"city")){p.hp=p.maxHp;p.mp=p.maxMp;p.notice="Você retornou ao templo.";}else p.hp=1;}}
  }
 }
 function snapshot(p){return {type:"state",self:p.id,zone:p.zone,serverTime:clock(),players:[...players.values()].filter(q=>q.zone===p.zone).map(({id,name,vocation,x,y,dir,hp,maxHp,mp,maxMp,level,xp,gold,target,auto,notice,kills,hitAt,lookType,moveDuration,moveAt,fromX,fromY})=>({id,name,vocation,x,y,dir,hp,maxHp,mp,maxMp,level,xp,gold,target,auto,notice,kills,hitAt,lookType,moveDuration,moveAt,fromX,fromY,xpProgress:Math.max(0,Math.min(1,(xp-required(level))/(required(level+1)-required(level))))})),mobs:p.zone==="hunt"?[...mobs.values()].filter(m=>m.hp>0).map(({id,name,x,y,hp,maxHp,hitAt,lookType,dir,lastDamage,moveDuration,moveAt,fromX,fromY})=>({id,name,x,y,hp,maxHp,hitAt,lookType,dir,lastDamage,moveDuration,moveAt,fromX,fromY})):[],effects:effects.filter(e=>e.zone===p.zone),corpses:[...corpses.values()].filter(c=>c.zone===p.zone).map(c=>({id:c.id,x:c.x,y:c.y,item:c.item,name:c.name,available:c.owner===p.id&&!c.looted&&c.items.length>0})),inventory:Object.entries(p.loot).map(([id,count])=>({id:Number(id),count,name:gear[id]?.name||Object.values(types).flatMap(d=>d.loot).find(i=>i.id===Number(id))?.name||"Item",equipable:allowed(p,Number(id)),slot:gear[id]?.slot||null})),equipment:slots.map(slot=>({slot,id:p.equipment[slot]||0,name:gear[p.equipment[slot]]?.name||"Vazio"})),stats:{...protection(p),attack:weapon(p).attack||weapon(p).max,range:weapon(p).range},spell:{name:spellFor(p)?.words||"Indisponível",level:spellFor(p)?.level||0,available:!!spellFor(p),mana:spellFor(p)?.mana||0,remaining:Math.max(0,p.nextSpell-clock())},skills:[...p.skills.map((sk,i)=>({name:skillNames[i],level:sk.level,progress:Math.min(1,sk.tries/skillReq(p,i,sk.level+1))})),{name:"Magic Level",level:p.magicLevel,progress:Math.min(1,p.manaSpent/manaReq(p,p.magicLevel+1))}],bestiary:bestiary(p),huntReport:report(p),premiumOffers,membership:{premium:premium(p),until:p.premiumUntil||0,persistent:!!p.characterId},outfits:Object.entries(outfits).map(([id,o])=>({id:+id,name:o.name,type:o.type})),sourceRevision:sourceCatalog.sourceRevision,buildings:p.zone==="city"?buildings:[],decor:decor[p.zone],portals:portals.filter(q=>q.zone===p.zone)};}
 return {players,mobs,join,command,tick,snapshot,leave:id=>players.delete(id)};
}

const vorvikHtml="<!doctype html><html lang=\"pt-BR\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>VorviK Online · Alpha 14</title><style>*{box-sizing:border-box}html,body{margin:0;height:100%;color:#e9e1cf;background:#101722;font:14px system-ui,sans-serif}button,input,select{font:inherit}button{cursor:pointer;color:#f2e1b7;background:linear-gradient(#30455d,#182638);border:1px solid #92794e;border-radius:5px;padding:10px;touch-action:manipulation}button.primary{background:linear-gradient(#dfbf7e,#a57e3d);color:#151c26;font-weight:700}button:disabled{opacity:.5;cursor:default}[hidden]{display:none!important}#welcome{min-height:100%;display:grid;place-items:center;padding:20px;background:radial-gradient(ellipse at top,#34495e,#101722 65%)}.card{width:min(100%,410px);padding:25px;border:1px solid #ad8d55;background:#182534;box-shadow:0 10px 35px #0008;border-radius:8px}h1{font:bold clamp(38px,13vw,58px) Georgia;color:#efd29a;text-align:center;letter-spacing:3px;margin:0}h2{font:20px Georgia;color:#e7ce98;margin:14px 0}p{line-height:1.5;color:#aebfd0}label{display:block;margin:12px 0;color:#c8d1da}input,select{display:block;width:100%;padding:12px;background:#0d1621;color:#eee;border:1px solid #677486;border-radius:5px;margin-top:5px}#welcome button{width:100%;margin-top:10px}#game{height:100%;height:100dvh;display:flex;flex-direction:column;overflow:hidden}header{flex:none;background:linear-gradient(#283b50,#172332);border-bottom:1px solid #aa905b;padding:7px 10px}.topline{display:flex;align-items:center;gap:8px}.seal{display:grid;place-items:center;width:35px;height:35px;background:#31475d;border:1px solid #a99260;border-radius:5px;color:#ebcf93;font:bold 23px Georgia}.name{font-weight:700}.sub{display:block;color:#b9c7d3;font-size:11px}.money{margin-left:auto;text-align:right;color:#ebc981}.bars{display:flex;gap:5px;margin-top:5px}.bar{position:relative;flex:1;overflow:hidden;height:15px;border:1px solid #68798c;border-radius:3px;background:#101923;text-align:center}.fill{position:absolute;inset:0 auto 0 0;width:0;background:#963e3f}.mana .fill{background:#386aa2}.xp .fill{background:#8f783b}.bar b{position:relative;font-size:10px;line-height:13px;text-shadow:0 1px #000}.xp{height:6px;margin-top:4px}#scene{flex:1;min-height:0;position:relative;background:#18241f;overflow:hidden}canvas{display:block;width:100%;height:100%;image-rendering:pixelated;touch-action:none}#zone{position:absolute;top:8px;left:8px;padding:5px 8px;background:#14222edc;border:1px solid #8e7953;border-radius:4px;pointer-events:none;font-size:12px}#notice{position:absolute;left:8px;right:8px;bottom:8px;text-align:center;font-size:11px;color:#fff;background:#101923b8;padding:5px;pointer-events:none}footer{flex:none;background:#142230;border-top:1px solid #9d8355;padding:6px;display:grid;grid-template-columns:repeat(4,1fr);gap:5px}footer button{font-size:11px;padding:9px 2px;min-height:45px}#menu{position:absolute;bottom:12px;right:8px;left:8px;margin:auto;max-width:360px;background:#172635f5;border:1px solid #a68a53;padding:14px;border-radius:6px}#menu button{width:100%;margin-top:5px}#conn{color:#e1bb74;font-size:12px;text-align:center;min-height:16px}#walkpad{position:absolute;left:10px;bottom:32px;display:grid;grid-template-columns:repeat(3,31px);grid-template-rows:repeat(3,29px);gap:1px;touch-action:none;opacity:.88}#walkpad button{padding:0;touch-action:none;border-color:#a48b5b;background:#142231d9;font-size:15px}#walkpad button:nth-child(1){grid-area:1/2}#walkpad button:nth-child(2){grid-area:2/1}#walkpad span{grid-area:2/2;display:grid;place-items:center;color:#c8ae79;background:#142231b0;border-radius:50%}#walkpad button:nth-child(4){grid-area:2/3}#walkpad button:nth-child(5){grid-area:3/2}#bag-list{display:grid;gap:4px;max-height:180px;overflow:auto}#bag-list div{padding:7px;background:#0d1a27;border:1px solid #526377;color:#dec99c;font-size:12px}#bag-list{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}#bag-list div{display:flex;align-items:center;min-height:44px;gap:7px}#bag-list canvas{flex:none;width:32px;height:32px;image-rendering:pixelated}#bag-list span{overflow-wrap:anywhere}footer{grid-template-columns:repeat(4,minmax(0,1fr));gap:3px}footer button{min-height:37px;font-size:10px;padding:5px 1px}#menu{max-height:calc(100% - 20px);overflow:auto}#gear-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;margin-bottom:8px}#gear-list button,#bag-list button{min-height:40px;margin:0;padding:5px;font-size:10px;display:flex;align-items:center;gap:5px;text-align:left}#gear-list canvas,#bag-list canvas{width:28px;height:28px;flex:none;image-rendering:pixelated}#gear-list small{grid-column:1/-1;color:#d8c39a}#outfit-list{display:flex;gap:4px}#outfit-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}#outfit-list button{margin:0;font-size:11px}header{background:linear-gradient(#222a3b,#161b27);padding:6px 9px}.seal{padding:0}footer{display:block;padding:4px 6px}#hotbar,#bottomnav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}#hotbar{padding-bottom:4px}#hotbar button{min-height:32px}#bottomnav button{min-height:48px;background:#202838;border-color:#424c60;font-size:11px}#menu{inset:4px;max-width:700px;max-height:none;padding:12px;background:#191e2bf9;border:1px solid #5c687f}.panel-head{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #47546c;margin-bottom:10px}.panel-head h2{margin:3px 0 10px}.panel-head #panel-close{width:36px;margin:0;font-size:22px;padding:0;background:none;border:0}#character-panel,#premium-panel{display:grid;gap:7px}.profile-card{background:#222a39;border:1px solid #424f66;padding:12px;border-radius:6px}.section-name{font-size:12px;letter-spacing:1px;text-transform:uppercase;border-left:3px solid #7da5de;background:#121825;padding:9px}.skill-row{display:grid;grid-template-columns:1fr auto auto;gap:7px;align-items:center;font-size:13px;color:#c5c9d5}.skill-row small{color:#9ba7ba}.skill-track{grid-column:1/-1;background:#343c50;height:5px;border-radius:4px;overflow:hidden;margin-bottom:4px}.skill-track i{display:block;height:100%;background:#8fbdb0}.premium-offer{display:flex;justify-content:space-between;align-items:center;border:1px solid #5b6477;background:#232c3a;padding:12px;border-radius:5px}.premium-offer small{color:#d7bd83}#gear-list{grid-template-columns:repeat(3,minmax(0,1fr));background:#151b26;padding:8px}#gear-list button{flex-direction:column;justify-content:center;min-height:66px;text-align:center}#gear-list canvas{width:34px;height:34px}#bag-list{grid-template-columns:repeat(auto-fill,minmax(68px,1fr));max-height:none}#bag-list button,#bag-list div{flex-direction:column;justify-content:center;min-height:68px;text-align:center;font-size:10px}#bag-list canvas{width:34px;height:34px}#bottomnav button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:60px;padding:3px 0}#bottomnav button::before{content:\"\";display:block;width:32px;height:32px;background-image:url(\"/vorvik-art/navigation.webp\");background-size:128px 32px;background-repeat:no-repeat}#bottomnav #bag::before{background-position:0 0}#bottomnav #hunt::before{background-position:-32px 0}#bottomnav #shop::before{background-position:-64px 0}#bottomnav #more::before{background-position:-96px 0}#hud-equipment{display:flex;gap:3px;margin-top:5px;align-items:center}#hud-equipment canvas{height:25px;width:25px;flex:none;background:#101721;border:1px solid #445166;border-radius:3px}#hud-equipment button{padding:2px;display:flex;border:0;background:none}#hunt-metrics{width:100%;padding:5px;margin-top:4px;display:grid;grid-template-columns:repeat(3,1fr);gap:4px;text-align:left;font-size:10px;background:#161d2a;color:#d5deed;border-color:#394961}#hunt-metrics span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#bestiary-panel,#hunt-report-panel{display:grid;gap:7px}.bestiary-row{display:grid;grid-template-columns:38px 1fr auto;gap:5px;align-items:center;background:#222a39;border:1px solid #424f66;padding:7px;border-radius:5px}.bestiary-row canvas{width:36px;height:36px;grid-row:1/3}.bestiary-row .skill-track{grid-column:2/-1}.bestiary-row small{color:#9ba7ba}.report-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:7px}.report-grid div{background:#222a39;padding:9px;border:1px solid #424f66;border-radius:4px}.report-grid small{display:block;color:#9ba7ba;margin-bottom:5px}</style></head><body><section id=\"welcome\"><form class=\"card\" id=\"join\"><h1>VorviK</h1><p style=\"text-align:center;color:#d8bd82;letter-spacing:3px\">ONLINE · ALPHA 14</p><h2>Comece sua aventura</h2><p>Modo de teste gratuito. Contas permanentes ficam disponíveis após a ativação do armazenamento.</p><label>Acesso<select id=\"access-mode\"><option value=\"guest\">Teste gratuito (temporário)</option><option value=\"login\" disabled>Entrar na conta</option><option value=\"register\" disabled>Criar conta</option><option value=\"create\" disabled>Novo personagem em conta existente</option></select></label><div id=\"account-fields\" hidden><label>Conta<input id=\"username\" maxlength=\"32\" autocomplete=\"username\"></label><label>Senha<input id=\"password\" type=\"password\" maxlength=\"128\" autocomplete=\"current-password\"></label></div><label>Nome do personagem<input id=\"nick\" maxlength=\"20\" minlength=\"3\" required autocomplete=\"off\" placeholder=\"Seu personagem\"></label><label>Vocação<select id=\"voc\"><option>Knight</option><option>Paladin</option><option>Druid</option><option>Sorcerer</option></select></label><button class=\"primary\" id=\"go\">Entrar no mundo</button><p id=\"conn\" role=\"status\"></p></form></section><section id=\"game\" hidden><header><div class=\"topline\"><button class=\"seal\" id=\"profile\" aria-label=\"Personagem\">V</button><div><span class=\"name\" id=\"name\"></span><span class=\"sub\" id=\"lv\"></span><span class=\"sub\" id=\"membership\"></span></div><div class=\"money\" id=\"gold\"></div></div><div class=\"bars\"><div class=\"bar\"><span class=\"fill\" id=\"hpfill\"></span><b id=\"hp\"></b></div><div class=\"bar mana\"><span class=\"fill\" id=\"mpfill\"></span><b id=\"mp\"></b></div></div><div class=\"bar xp\"><span class=\"fill\" id=\"xpfill\"></span></div><div id=\"hud-equipment\" aria-label=\"Equipamentos\"></div><button id=\"hunt-metrics\" hidden aria-label=\"Relatório de caçada\"></button></header><div id=\"scene\"><canvas id=\"map\"></canvas><span id=\"zone\"></span><span id=\"art-status\" style=\"position:absolute;right:8px;top:9px;font-size:10px;background:#162331d9;padding:4px;color:#d5c9a7;pointer-events:none\">Carregando sprites</span><span id=\"notice\"></span><div id=\"walkpad\" aria-label=\"Controle de movimento\"><button data-dir=\"0,-1\" aria-label=\"Norte\">▲</button><button data-dir=\"-1,0\" aria-label=\"Oeste\">◀</button><span>◆</span><button data-dir=\"1,0\" aria-label=\"Leste\">▶</button><button data-dir=\"0,1\" aria-label=\"Sul\">▼</button></div><section id=\"menu\" hidden><div class=\"panel-head\"><h2 id=\"menutitle\"></h2><button id=\"panel-close\" aria-label=\"Fechar\">×</button></div><div id=\"character-panel\" hidden></div><div id=\"bestiary-panel\" hidden></div><div id=\"hunt-report-panel\" hidden></div><div id=\"premium-panel\" hidden></div><p id=\"premium-info\" hidden></p><div id=\"gear-list\" hidden></div><div id=\"bag-list\" hidden></div><button id=\"bestiary-open\" hidden>Bestiary</button><button id=\"report-open\" hidden>Relatório da hunt</button><div id=\"outfit-list\" hidden><button data-outfit=\"128\">Citizen (M)</button><button data-outfit=\"129\">Hunter (M)</button><button data-outfit=\"130\">Mage (M)</button><button data-outfit=\"131\">Knight (M)</button><button data-outfit=\"136\">Citizen (F)</button><button data-outfit=\"137\">Hunter (F)</button><button data-outfit=\"138\">Mage (F)</button><button data-outfit=\"139\">Knight (F)</button></div><p id=\"menutext\"></p><button id=\"travel\">Usar portal próximo</button><button id=\"rest\">Descansar na cidade</button><button id=\"closemenu\">Fechar</button></section></div><footer><div id=\"hotbar\"><button id=\"heal\">Cura</button><button id=\"spell\">Magia</button><button id=\"auto\">Auto: OFF</button><button id=\"stop\">Parar</button></div><nav id=\"bottomnav\"><button id=\"bag\">Inventário</button><button id=\"hunt\">Caçar</button><button id=\"shop\">Loja</button><button id=\"more\">Mais</button></nav></footer></section><script src=\"/vorvik-alpha.js\"></script></body></html>";
const vorvikClient="\n\"use strict\";\nconst $=id=>document.getElementById(id),canvas=$(\"map\"),ctx=canvas.getContext(\"2d\");let socket,state=null,me=null,camera={x:0,y:0,t:32},closed=false;\n\nconst visualPositions=new Map();let snapshotAt=0,serverAt=0;\nfunction visual(actor){\n const now=performance.now(),elapsed=Math.max(0,serverAt+Math.min(250,now-snapshotAt)-Number(actor.moveAt||0)),duration=Math.max(100,actor.moveDuration||200);\n if(!actor.moveAt||!Number.isFinite(actor.fromX)||!Number.isFinite(actor.fromY)||elapsed>=duration)return {x:actor.x,y:actor.y,moving:false,phase:0};\n const u=Math.min(1,elapsed/duration);return {x:actor.fromX+(actor.x-actor.fromX)*u,y:actor.fromY+(actor.y-actor.fromY)*u,moving:true,phase:u};\n}\n\nlet artCatalog=null;const artSheets=new Map(),artPending=new Set();\nasync function loadArt(){try{const r=await fetch(\"/vorvik-art/catalog\");if(!r.ok)throw Error();artCatalog=await r.json();$(\"art-status\").textContent=\"Sprites 15.25: carregando\";}catch{$(\"art-status\").textContent=\"Gráficos provisórios\";}}\nloadArt();\nfunction sheetFor(key){if(artSheets.has(key))return artSheets.get(key);if(artPending.has(key))return null;artPending.add(key);fetch(\"/vorvik-art/sheet/\"+key).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()}).then(buf=>{if(buf.byteLength!==384*384*4)throw Error();const c=document.createElement(\"canvas\");c.width=c.height=384;c.getContext(\"2d\").putImageData(new ImageData(new Uint8ClampedArray(buf),384,384),0,0);artSheets.set(key,c);$(\"art-status\").textContent=\"Sprites 15.25 · parcial\";}).catch(()=>{$(\"art-status\").textContent=\"Sprites parciais / provisórios\";});return null;}\nfunction drawActorArt(actor,x,y,t,moving,walkPhase=0){\n const id=actor.lookType||(actor.mob?(actor.name===\"Wolf\"?27:19):129),groups=artCatalog?.looks?.[id];\n if(!groups?.length)return false;const group=groups.find(g=>g.kind===(moving?1:0))||groups[0],phase=moving?Math.min(group.frames.length-1,Math.floor(walkPhase*group.frames.length)):Math.floor(performance.now()/320)%group.frames.length;\n const sid=group.frames[phase][actor.dir??2],r=artCatalog.sprites[sid];if(!r)return false;const sheet=sheetFor(r.sheet);if(!sheet)return false;\n ctx.drawImage(sheet,r.x,r.y,r.w,r.h,Math.round(x+t-r.w*t/32),Math.round(y+t-r.h*t/32),r.w*t/32,r.h*t/32);return true;\n}\n\n\n\nfunction drawTerrain(id,x,y,t,wx,wy,ground){\n const groups=artCatalog?.terrain?.[id],g=groups?.find(a=>!ground||a.ground);\n if(!g||!g.variants?.length)return false;\n const phase=Math.floor(performance.now()/250)%g.variants.length,idx=((wy%g.ny+g.ny)%g.ny)*g.nx+(wx%g.nx+g.nx)%g.nx,r=artCatalog.sprites[g.variants[phase][idx]];\n if(!r||ground&&(r.w!==32||r.h!==32))return false;const sheet=sheetFor(r.sheet);if(!sheet)return false;\n ctx.drawImage(sheet,r.x,r.y,r.w,r.h,Math.round(x+t-r.w*t/32),Math.round(y+t-r.h*t/32),r.w*t/32,r.h*t/32);return true;\n}\nfunction groundTile(ids,x,y,t,wx,wy){for(const id of ids)if(drawTerrain(id,x,y,t,wx,wy,true))return true;return false;}\n\n\nfunction spriteFor(group,phase,pattern=0){const sid=group?.variants?.[phase]?.[pattern],r=artCatalog?.sprites?.[sid];if(!r)return null;const sheet=sheetFor(r.sheet);return sheet?{r,sheet}:null;}\nfunction drawCentered(group,phase,pattern,x,y,t){const item=spriteFor(group,phase,pattern);if(!item)return false;const {r,sheet}=item;ctx.drawImage(sheet,r.x,r.y,r.w,r.h,Math.round(x-r.w*t/64),Math.round(y-r.h*t/64),r.w*t/32,r.h*t/32);return true;}\nfunction effectPhase(group,age){if(!group?.variants?.length)return -1;let elapsed=age;for(let i=0;i<group.variants.length;i++){elapsed-=group.timings?.[i]||75;if(elapsed<0)return i;}return -1;}\nfunction drawImpact(e,age,x,y,t){const g=artCatalog?.effects?.[e.impact]?.[0];if(!g)return false;const phase=effectPhase(g,age);if(phase<0)return true;return drawCentered(g,phase,0,x,y,t);}\nfunction drawMissile(e,u,x,y,tx,ty,t){const g=artCatalog?.missiles?.[e.missile]?.[0];if(!g)return false;const dx=Math.sign(e.tx-e.x),dy=Math.sign(e.ty-e.y),px=g.nx>=3?dx+1:0,py=g.ny>=3?dy+1:0;return drawCentered(g,0,py*g.nx+px,x+(tx-x)*u,y+(ty-y)*u,t);}\n\nconst combatEffects=new Map(),seenEffects=new Set();\nfunction syncEffects(m){if(state?.zone!==m.zone){combatEffects.clear();seenEffects.clear();}for(const e of m.effects||[]){if(seenEffects.has(e.id))continue;seenEffects.add(e.id);combatEffects.set(e.id,{...e,start:performance.now()-Math.max(0,Math.min(700,(m.serverTime||e.at)-e.at))});}if(seenEffects.size>400){const last=[...seenEffects].slice(-150);seenEffects.clear();for(const id of last)seenEffects.add(id);}}\nfunction renderCombat(ox,oy,t){const now=performance.now();for(const [id,e] of combatEffects){const age=now-e.start;if(age>1100){combatEffects.delete(id);continue;}const x=ox+(e.x+.5)*t,y=oy+(e.y+.5)*t,tx=ox+(e.tx+.5)*t,ty=oy+(e.ty+.5)*t,travel=e.missile?Math.min(260,Math.hypot(tx-x,ty-y)*2.2):0;\n if(travel&&age<travel){const u=Math.max(0,age/travel);if(drawMissile(e,u,x,y,tx,ty,t))continue;ctx.save();ctx.strokeStyle=e.kind===\"arrow\"||e.kind===\"spear\"?\"#f1d5a1\":e.kind===\"earth\"?\"#8ed279\":\"#85bcff\";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+(tx-x)*Math.max(0,u-.15),y+(ty-y)*Math.max(0,u-.15));ctx.lineTo(x+(tx-x)*u,y+(ty-y)*u);ctx.stroke();ctx.restore();continue;}\n const dt=age-travel;const nativeImpact=drawImpact(e,dt,tx,ty,t);if(!nativeImpact&&dt<230){ctx.save();ctx.globalAlpha=1-dt/230;ctx.strokeStyle=e.kind===\"heal\"?\"#71c9ff\":e.amount>0?\"#ffbd7c\":\"#b5b5b5\";ctx.lineWidth=2;const r=t*(.12+dt/800);for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.moveTo(tx+Math.cos(a)*r,ty+Math.sin(a)*r);ctx.lineTo(tx+Math.cos(a)*(r+t*.18),ty+Math.sin(a)*(r+t*.18));ctx.stroke();}ctx.restore();}\n if(dt<600){ctx.save();ctx.globalAlpha=Math.max(0,1-dt/650);label(e.amount?String(e.amount):\"0\",tx,ty-t*.6-dt*.025,t,e.kind===\"heal\"?\"#7dd8ff\":e.amount?\"#ff6962\":\"#c2c2c2\");ctx.restore();}\n}}\n\nconst send=m=>{if(socket?.readyState===1)socket.send(JSON.stringify(m));};\nfetch(\"/vorvik-world/status\").then(r=>r.json()).then(d=>{if(d.persistentAccounts)for(const o of $(\"access-mode\").options)o.disabled=false;}).catch(()=>{});\n$(\"access-mode\").onchange=()=>{const guest=$(\"access-mode\").value===\"guest\";$(\"account-fields\").hidden=guest;$(\"username\").required=!guest;$(\"password\").required=!guest;$(\"password\").minLength=guest?0:12;$(\"password\").autocomplete=$(\"access-mode\").value===\"register\"?\"new-password\":\"current-password\";};\n$(\"join\").addEventListener(\"submit\",e=>{e.preventDefault();$(\"go\").disabled=true;$(\"conn\").textContent=\"Conectando ao novo mundo…\";closed=false;socket=new WebSocket((location.protocol===\"https:\"?\"wss://\":\"ws://\")+location.host+\"/vorvik-world\");socket.onopen=()=>{const mode=$(\"access-mode\").value;const payload={type:\"join\",mode,name:$(\"nick\").value.trim(),vocation:$(\"voc\").value};if(mode!==\"guest\"){payload.username=$(\"username\").value.trim();payload.password=$(\"password\").value;}send(payload);$(\"password\").value=\"\";};socket.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.type===\"error\"){closed=true;$(\"conn\").textContent=m.message;$(\"go\").disabled=false;socket.close();return}if(m.type===\"state\"){if(state?.zone!==m.zone)visualPositions.clear();syncEffects(m);snapshotAt=performance.now();serverAt=m.serverTime;state=m;me=m.players.find(p=>p.id===m.self);if(!me)return;$(\"welcome\").hidden=true;$(\"game\").hidden=false;update();}};socket.onclose=()=>{$(\"go\").disabled=false;$(\"welcome\").hidden=false;$(\"game\").hidden=true;state=null;me=null;visualPositions.clear();combatEffects.clear();seenEffects.clear();if(!closed)$(\"conn\").textContent=\"Conexão encerrada. Entre novamente para testar.\";};socket.onerror=()=>{$(\"conn\").textContent=\"Servidor indisponível.\";};});\nfunction update(){$(\"name\").textContent=me.name;$(\"lv\").textContent=me.vocation+\" · Nível \"+me.level;const member=state.membership||{};$(\"membership\").textContent=member.premium?\"Premium\":member.persistent?\"Free\":\"Free · Teste\";$(\"premium-info\").textContent=member.premium?\"Premium ativo até \"+new Date(member.until).toLocaleString(\"pt-BR\"):member.persistent?\"Conta Free. Premium ainda sem vendas; ativação administrativa para testes.\":\"Modo temporário gratuito. Contas e Premium permanentes aguardam armazenamento.\";$(\"gold\").textContent=\"Ouro \"+me.gold;$(\"hp\").textContent=\"HP \"+me.hp+\"/\"+me.maxHp;$(\"mp\").textContent=\"MP \"+me.mp+\"/\"+me.maxMp;$(\"hpfill\").style.width=100*me.hp/me.maxHp+\"%\";$(\"mpfill\").style.width=100*me.mp/me.maxMp+\"%\";$(\"xpfill\").style.width=100*me.xpProgress+\"%\";$(\"zone\").textContent=(state.zone===\"city\"?\"Cidade inicial\":\"Bosque · Hunt\")+\" · \"+state.players.length+\" online\";$(\"notice\").textContent=me.notice;refreshHud();if(!$(\"menu\").hidden&&!$(\"bestiary-panel\").hidden)showBestiary();if(!$(\"menu\").hidden&&!$(\"hunt-report-panel\").hidden)showReport();if(!$(\"character-panel\").hidden&&!$(\"menu\").hidden)showCharacter();if(!$(\"menu\").hidden&&!$(\"bag-list\").hidden)showBag();$(\"auto\").textContent=\"Auto: \"+(me.auto?\"ON\":\"OFF\");$(\"auto\").disabled=state.zone!==\"hunt\";$(\"rest\").disabled=state.zone!==\"city\";const spell=state.spell;$(\"spell\").disabled=!spell?.available||me.level<spell.level||spell.remaining>0;$(\"spell\").textContent=!spell?.available?\"Magia\":me.level<spell.level?\"Nv \"+spell.level:spell.remaining>0?Math.ceil(spell.remaining/1000)+\"s\":spell.name;}\nfunction rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));}\nfunction label(s,x,y,t,c=\"#f5e8bb\"){ctx.font=\"bold \"+Math.max(9,t*.28)+\"px system-ui\";ctx.textAlign=\"center\";ctx.strokeStyle=\"#121915\";ctx.lineWidth=3;ctx.strokeText(s,x,y);ctx.fillStyle=c;ctx.fillText(s,x,y);}\nfunction render(){requestAnimationFrame(render);if(!state||!me||$(\"game\").hidden)return;const w=canvas.clientWidth,h=canvas.clientHeight;if(w<1||h<1)return;if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}ctx.imageSmoothingEnabled=false;const t=Math.max(25,Math.min(40,Math.floor(w/10)));const mv=visual(me);const ox=Math.round(w/2-(mv.x+.5)*t),oy=Math.round(h/2-(mv.y+.5)*t);camera={x:ox,y:oy,t};rect(0,0,w,h,\"#1c2923\");\n for(let y=Math.max(0,Math.floor(-oy/t));y<Math.min(23,Math.ceil((h-oy)/t));y++)for(let x=Math.max(0,Math.floor(-ox/t));x<Math.min(31,Math.ceil((w-ox)/t));x++){\n  const xx=ox+x*t,yy=oy+y*t,n=(x*91+y*37)%9,edge=x===0||x===30||y===0||y===22,road=state.zone===\"city\"&&(Math.abs(x-15)<=1||Math.abs(y-11)<=1),path=state.zone===\"hunt\"&&Math.abs(x-15)<=1;\n  const ids=edge?[622]:road?[416,418,436]:path?[103,305]:[106,293,407];\n  rect(xx,yy,t,t,edge?\"#345d72\":road?[\"#8f8774\",\"#99917d\",\"#807968\"][n%3]:path?\"#897051\":[\"#4b653e\",\"#536f42\",\"#587447\"][n%3]);\n  if(!groundTile(ids,xx,yy,t,x,y)&&!edge&&!road&&!path){rect(xx+t*.18,yy+t*.7,2,3,\"#304c2b\");rect(xx+t*.65,yy+t*.3,2,2,\"#769055\");}\n }\n for(const b of state.buildings){\n  const x=ox+b.x*t,y=oy+b.y*t,bw=b.w*t,bh=b.h*t;if(x+bw+t<0||x-t>w||y+bh+t<0||y-t>h)continue;\n  rect(x,y,bw,bh,\"#736652\");rect(x,y,bw,t*.5,\"#413a40\");\n  for(let row=0;row<b.h;row++)for(let col=0;col<b.w;col++){\n   const xx=x+col*t,yy=y+row*t;\n   if(row<b.h-1){rect(xx,yy,t,t,(col+row)%2?\"#65525b\":\"#594953\");drawTerrain(row===0?1157:1158,xx,yy,t,b.x+col,b.y+row,false);}\n   else{rect(xx,yy,t,t,\"#94866d\");if(col===Math.floor(b.w/2)){rect(xx+t*.18,yy+t*.12,t*.64,t*.88,\"#392d25\");rect(xx+t*.68,yy+t*.55,2,2,\"#d5ba7a\");}else drawTerrain(373,xx,yy,t,b.x+col,b.y+row,false);}\n  }\n  label(b.name,x+bw/2,y+bh+t*.3,t);\n }\n for(const p of state.portals){const x=ox+p.x*t,y=oy+p.y*t;rect(x+3,y+3,t-6,t-6,\"#344e69\");ctx.strokeStyle=\"#e1c37d\";ctx.lineWidth=2;ctx.strokeRect(x+4,y+4,t-8,t-8);label(p.name,x+t/2,y-3,t);}\n for(const corpse of state.corpses||[]){const x=ox+corpse.x*t,y=oy+corpse.y*t;if(x+t<0||x-t*2>w||y+t<0||y-t*2>h)continue;\n  if(!drawTerrain(corpse.item,x,y,t,corpse.x,corpse.y,false)){rect(x+t*.18,y+t*.56,t*.66,t*.25,\"#6c6256\");}\n  if(corpse.available){rect(x+t*.7,y+t*.08,t*.14,t*.14,\"#ebcb73\");}}\n const actors=[...state.mobs.map(m=>({...m,mob:true})),...state.players,...(state.decor||[]).map(d=>({...d,decor:true}))].sort((a,b)=>(a.decor?a.y:visual(a).y)-(b.decor?b.y:visual(b).y));\n for(const a of actors){if(a.decor){const x=ox+a.x*t,y=oy+a.y*t;if(x+t*3<0||x-t*3>w||y+t*3<0||y-t*3>h)continue;if(!drawTerrain(a.item,x,y,t,a.x,a.y,false)){rect(x+t*.32,y+t*.35,t*.36,t*.65,\"#614e35\");rect(x+t*.1,y+t*.02,t*.8,t*.58,a.item===3614?\"#304f35\":\"#567b3d\");}continue;}const v=visual(a),x=ox+v.x*t,y=oy+v.y*t,s=t/16;ctx.fillStyle=\"#0005\";ctx.beginPath();ctx.ellipse(x+t/2,y+t*.83,t*.3,t*.12,0,0,Math.PI*2);ctx.fill();if(drawActorArt(a,x,y,t,v.moving,v.phase)){}else if(a.mob){if(a.name===\"Wolf\"){rect(x+3*s,y+6*s,10*s,6*s,\"#8c8580\");rect(x+10*s,y+3*s,5*s,6*s,\"#a49a90\");rect(x+11*s,y+2*s,2*s,3*s,\"#514b48\");rect(x+3*s,y+12*s,2*s,2*s,\"#47413c\");rect(x+10*s,y+12*s,2*s,2*s,\"#47413c\");}else{rect(x+3*s,y+6*s,10*s,7*s,\"#6b984c\");rect(x+5*s,y+4*s,6*s,2*s,\"#8fbc5e\");rect(x+5*s,y+8*s,s,s,\"#263f28\");rect(x+10*s,y+8*s,s,s,\"#263f28\");}}else{rect(x+5*s,y+2*s,6*s,5*s,\"#d7ad7e\");rect(x+4*s,y+1*s,8*s,3*s,\"#8e9aab\");rect(x+4*s,y+7*s,8*s,5*s,a.id===me.id?\"#507a9b\":\"#956b9c\");rect(x+2*s,y+7*s,2*s,5*s,\"#ad967a\");rect(x+12*s,y+7*s,2*s,5*s,\"#ad967a\");rect(x+5*s,y+12*s,3*s,3*s,\"#4a4641\");rect(x+9*s,y+12*s,3*s,3*s,\"#4a4641\");}if(a.id===me.target){ctx.strokeStyle=\"#e64943\";ctx.lineWidth=2;ctx.strokeRect(x+1,y+1,t-2,t-2)}label(a.name,x+t/2,y-4,t,a.id===me.id?\"#bce497\":\"#f2dfbd\");rect(x+3,y+t-3,t-6,3,\"#292d26\");rect(x+3,y+t-3,(t-6)*a.hp/a.maxHp,3,a.mob?\"#ce5d4e\":\"#66b875\");}\n renderCombat(ox,oy,t);\n}\nrequestAnimationFrame(render);\ncanvas.addEventListener(\"pointerdown\",e=>{if(!me)return;stopWalk();const r=canvas.getBoundingClientRect(),x=Math.floor((e.clientX-r.left-camera.x)/camera.t),y=Math.floor((e.clientY-r.top-camera.y)/camera.t);const m=state.mobs.find(m=>m.x===x&&m.y===y);if(m)send({type:\"attack\",id:m.id});else{const corpse=(state.corpses||[]).find(c=>c.x===x&&c.y===y&&c.available);if(corpse)send({type:\"loot\",id:corpse.id});else send({type:\"move\",x,y});}});\nlet walk=null,walkTimer=null;\nfunction stopWalk(){if(walkTimer)clearInterval(walkTimer);walkTimer=null;if(walk)send({type:\"walk\",dx:0,dy:0});walk=null;}\nfunction startWalk(dx,dy){if(!me||walk?.dx===dx&&walk?.dy===dy)return;stopWalk();walk={dx,dy};send({type:\"walk\",dx,dy});walkTimer=setInterval(()=>{if(me&&walk)send({type:\"walk\",...walk});else stopWalk();},150);}\nconst keys={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};\ndocument.addEventListener(\"keydown\",e=>{if(!me||!keys[e.key])return;e.preventDefault();startWalk(...keys[e.key]);});\ndocument.addEventListener(\"keyup\",e=>{if(keys[e.key])stopWalk();});\nwindow.addEventListener(\"blur\",stopWalk);document.addEventListener(\"visibilitychange\",()=>{if(document.hidden)stopWalk();});\nfor(const button of $(\"walkpad\").querySelectorAll(\"button\")){button.addEventListener(\"pointerdown\",e=>{e.preventDefault();button.setPointerCapture(e.pointerId);startWalk(...button.dataset.dir.split(\",\").map(Number));});for(const event of [\"pointerup\",\"pointercancel\",\"lostpointercapture\"])button.addEventListener(event,stopWalk);}\n\n$(\"hunt\").onclick=()=>{stopWalk();send({type:\"portal\"});};\n$(\"auto\").onclick=()=>send({type:\"auto\",on:!me.auto});$(\"heal\").onclick=()=>send({type:\"heal\"});$(\"stop\").onclick=()=>{stopWalk();send({type:\"stop\"});};let lastBagKey=\"\";\nfunction itemIcon(id){const icon=document.createElement(\"canvas\");icon.width=icon.height=32;const ic=icon.getContext(\"2d\"),g=artCatalog?.terrain?.[id]?.[0],native=spriteFor(g,0);if(native){const {r,sheet}=native,ratio=Math.min(32/r.w,32/r.h);ic.imageSmoothingEnabled=false;ic.drawImage(sheet,r.x,r.y,r.w,r.h,Math.floor((32-r.w*ratio)/2),Math.floor((32-r.h*ratio)/2),r.w*ratio,r.h*ratio);}else if(id){ic.fillStyle=\"#8d7953\";ic.fillRect(7,7,18,18);}return icon;}\nfunction showBag(){const list=$(\"bag-list\"),gears=$(\"gear-list\"),items=[{id:3031,name:\"Gold Coin\",count:me?.gold||0},...(state?.inventory||[])],equipment=state?.equipment||[],stats=state?.stats||{};const key=JSON.stringify([items,equipment,stats])+\"|\"+artSheets.size;\n if(key===lastBagKey&&list.childElementCount)return;lastBagKey=key;list.replaceChildren();gears.replaceChildren();\n const summary=document.createElement(\"small\");summary.textContent=\"ATK \"+(stats.attack||0)+\" · DEF \"+(stats.defense||0)+\" · ARM \"+(stats.armor||0)+\" · Alcance \"+(stats.range||1);gears.append(summary);\n const labels={head:\"Cabeça\",body:\"Corpo\",feet:\"Pés\",weapon:\"Arma\",shield:\"Escudo\"};\n for(const item of equipment){const btn=document.createElement(\"button\"),txt=document.createElement(\"span\");btn.type=\"button\";txt.textContent=labels[item.slot]+\": \"+item.name;btn.append(itemIcon(item.id),txt);btn.disabled=!item.id;btn.onclick=()=>send({type:\"unequip\",slot:item.slot});gears.append(btn);}\n for(const item of items){const row=document.createElement(item.equipable?\"button\":\"div\"),label=document.createElement(\"span\");label.textContent=item.name+\" × \"+item.count+(item.equipable?\" · Equipar\":\"\");row.append(itemIcon(item.id),label);if(item.equipable){row.type=\"button\";row.onclick=()=>send({type:\"equip\",id:item.id});}list.append(row);}\n}\nfunction openPanel(name){$(\"menu\").hidden=false;for(const id of [\"bag-list\",\"gear-list\",\"outfit-list\",\"character-panel\",\"premium-panel\",\"premium-info\",\"bestiary-panel\",\"hunt-report-panel\",\"bestiary-open\",\"report-open\"])$(id).hidden=true;$(\"travel\").hidden=true;$(\"rest\").hidden=true;$(\"menutitle\").textContent=name;$(\"menutext\").textContent=\"\";}\nlet hudKey=\"\",reportKey=\"\",bestiaryKey=\"\";\nfunction fmt(n){return Number(n).toLocaleString(\"pt-BR\");}\nfunction duration(n){if(n===null||n===undefined)return \"—\";return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(v=>String(v).padStart(2,\"0\")).join(\":\");}\nfunction refreshHud(){const gear=$(\"hud-equipment\"),key=JSON.stringify(state.equipment)+\"|\"+artSheets.size;if(key!==hudKey){hudKey=key;gear.replaceChildren();for(const item of state.equipment||[]){const btn=document.createElement(\"button\");btn.type=\"button\";btn.title=item.name;btn.setAttribute(\"aria-label\",item.name);btn.append(itemIcon(item.id));btn.onclick=()=>$(\"bag\").click();gear.append(btn);}}\n const r=state.huntReport,bar=$(\"hunt-metrics\");bar.hidden=!r||r.end!==null;if(!bar.hidden){const values=[\"XP/h \"+(r.xpPerHour===null?\"—\":fmt(r.xpPerHour)),\"Ouro \"+fmt(r.gold),\"Abates \"+fmt(r.kills),\"Sessão \"+duration(r.seconds),\"XP \"+fmt(r.xp),\"Próx. lv \"+duration(r.nextLevelSeconds)];if(bar.childElementCount!==6){bar.replaceChildren();for(let i=0;i<6;i++)bar.append(document.createElement(\"span\"));}values.forEach((v,i)=>{if(bar.children[i].textContent!==v)bar.children[i].textContent=v;});}}\nfunction lookIcon(id){const icon=document.createElement(\"canvas\");icon.width=icon.height=36;const g=artCatalog?.looks?.[id]?.[0],r=artCatalog?.sprites?.[g?.frames?.[0]?.[2]];if(r){const sheet=sheetFor(r.sheet);if(sheet){const ic=icon.getContext(\"2d\"),scale=Math.min(36/r.w,36/r.h);ic.imageSmoothingEnabled=false;ic.drawImage(sheet,r.x,r.y,r.w,r.h,(36-r.w*scale)/2,(36-r.h*scale)/2,r.w*scale,r.h*scale);}}return icon;}\nfunction showBestiary(){const panel=$(\"bestiary-panel\"),data=state.bestiary||[],key=JSON.stringify(data)+\"|\"+artSheets.size;if(key===bestiaryKey&&panel.childElementCount)return;bestiaryKey=key;panel.replaceChildren();const title=document.createElement(\"div\");title.className=\"section-name\";title.textContent=\"Entradas completas \"+data.filter(d=>d.stage===3).length+\" / \"+data.length;panel.append(title);\n for(const m of data){const row=document.createElement(\"div\");row.className=\"bestiary-row\";const name=document.createElement(\"b\");name.textContent=m.name;const count=document.createElement(\"small\");count.textContent=fmt(m.kills)+\" / \"+fmt(m.total);const detail=document.createElement(\"small\");detail.textContent=m.stage===3?\"Completo\":\"Fase \"+m.stage+\" · Próximo: \"+fmt(m.stage===0?m.first:m.stage===1?m.second:m.total);const track=document.createElement(\"div\"),fill=document.createElement(\"i\");track.className=\"skill-track\";fill.style.width=m.progress*100+\"%\";track.append(fill);row.append(lookIcon(m.lookType),name,count,detail,track);panel.append(row);}\n const note=document.createElement(\"p\");note.textContent=\"Metas originais do Canary. Pontos de charm e bônus ainda não liberados.\";panel.append(note);}\nfunction showReport(){const panel=$(\"hunt-report-panel\"),r=state.huntReport,key=JSON.stringify(r);if(key===reportKey&&panel.childElementCount)return;reportKey=key;panel.replaceChildren();if(!r){panel.textContent=\"Nenhuma caçada nesta sessão.\";return;}const title=document.createElement(\"div\");title.className=\"section-name\";title.textContent=r.end===null?\"Caçada em andamento\":\"Última caçada\";const grid=document.createElement(\"div\");grid.className=\"report-grid\";for(const [label,value] of [[\"Duração\",duration(r.seconds)],[\"Abates\",fmt(r.kills)],[\"XP obtida\",fmt(r.xp)],[\"Ouro coletado\",fmt(r.gold)],[\"XP/h\",r.xpPerHour===null?\"—\":fmt(r.xpPerHour)],[\"Ouro/h\",r.goldPerHour===null?\"—\":fmt(r.goldPerHour)],[\"Dano causado\",fmt(r.damageDealt)],[\"Dano recebido\",fmt(r.damageTaken)],[\"Próximo nível\",duration(r.nextLevelSeconds)]]){const cell=document.createElement(\"div\"),n=document.createElement(\"small\"),v=document.createElement(\"b\");n.textContent=label;v.textContent=value;cell.append(n,v);grid.append(cell);}panel.append(title,grid);}\n$(\"bestiary-open\").onclick=()=>{openPanel(\"Bestiary\");$(\"bestiary-panel\").hidden=false;showBestiary();};\nfunction openReport(){openPanel(\"Relatório da hunt\");$(\"hunt-report-panel\").hidden=false;showReport();}\n$(\"report-open\").onclick=openReport;$(\"hunt-metrics\").onclick=openReport;\nlet charKey=\"\";\nfunction showCharacter(){const panel=$(\"character-panel\"),key=JSON.stringify([me.name,me.level,me.vocation,me.maxHp,me.maxMp,state.skills,state.stats,state.membership]);if(key===charKey&&panel.childElementCount)return;charKey=key;panel.replaceChildren();\n const card=document.createElement(\"div\");card.className=\"profile-card\";const n=document.createElement(\"h2\");n.textContent=me.name;const info=document.createElement(\"p\");info.textContent=me.vocation+\" · Level \"+me.level+\" · \"+(state.membership?.premium?\"Premium\":\"Free Account\");const vit=document.createElement(\"p\");vit.textContent=\"Vida máxima \"+me.maxHp+\" · Mana máxima \"+me.maxMp;card.append(n,info,vit);panel.append(card);\n const title=document.createElement(\"div\");title.className=\"section-name\";title.textContent=\"Atributos e skills\";panel.append(title);\n for(const sk of state.skills||[]){const row=document.createElement(\"div\");row.className=\"skill-row\";const n=document.createElement(\"span\"),l=document.createElement(\"b\"),pct=document.createElement(\"small\"),track=document.createElement(\"div\"),fill=document.createElement(\"i\");n.textContent=sk.name;l.textContent=sk.level;pct.textContent=Math.floor(sk.progress*100)+\"%\";track.className=\"skill-track\";fill.style.width=sk.progress*100+\"%\";track.append(fill);row.append(n,l,pct,track);panel.append(row);}\n const off=document.createElement(\"div\");off.className=\"section-name\";off.textContent=\"Ofensiva e defensiva\";const stats=document.createElement(\"p\");stats.textContent=\"Ataque \"+state.stats.attack+\" · Defesa \"+state.stats.defense+\" · Armadura \"+state.stats.armor+\" · Alcance \"+state.stats.range+\" SQM\";panel.append(off,stats);}\n$(\"profile\").onclick=()=>{if(!me)return;openPanel(\"Personagem\");$(\"character-panel\").hidden=false;showCharacter();};\n$(\"shop\").onclick=()=>{if(!me)return;openPanel(\"Premium Time\");const panel=$(\"premium-panel\");panel.hidden=false;panel.replaceChildren();const summary=document.createElement(\"div\");summary.className=\"profile-card\";summary.textContent=$(\"premium-info\").textContent+\" Catálogo do Canary; compras indisponíveis.\";panel.append(summary);for(const offer of state.premiumOffers||[]){const row=document.createElement(\"div\");row.className=\"premium-offer\";const title=document.createElement(\"b\"),price=document.createElement(\"small\");title.textContent=offer.days+\" dias Premium\";price.textContent=offer.price+\" VorviK Coins\";row.append(title,price);panel.append(row);}};\n$(\"panel-close\").onclick=()=>{$(\"menu\").hidden=true;};\n$(\"bag\").onclick=()=>{if(!me)return;openPanel(\"Equipamentos e mochila\");$(\"menu\").hidden=false;$(\"bag-list\").hidden=false;$(\"gear-list\").hidden=false;$(\"outfit-list\").hidden=true;$(\"menutitle\").textContent=\"Equipamentos e mochila\";$(\"menutext\").textContent=\"Toque no item para equipar ou no slot para remover.\";showBag();$(\"travel\").hidden=true;$(\"rest\").hidden=true;};\n$(\"spell\").onclick=()=>send({type:\"spell\"});\nfor(const button of $(\"outfit-list\").querySelectorAll(\"button\"))button.onclick=()=>send({type:\"outfit\",id:Number(button.dataset.outfit)});\ndocument.addEventListener(\"keydown\",e=>{if(!me||e.repeat||[\"INPUT\",\"SELECT\",\"TEXTAREA\"].includes(document.activeElement?.tagName))return;if(e.key===\"F1\"){e.preventDefault();send({type:\"heal\"});}if(e.key===\"F2\"){e.preventDefault();send({type:\"spell\"});}});\n$(\"more\").onclick=()=>{openPanel(\"Mais\");$(\"bestiary-open\").hidden=false;$(\"report-open\").hidden=false;$(\"premium-info\").hidden=false;$(\"menu\").hidden=false;$(\"bag-list\").hidden=true;$(\"gear-list\").hidden=true;$(\"outfit-list\").hidden=false;$(\"travel\").hidden=false;$(\"rest\").hidden=false;$(\"menutitle\").textContent=\"VorviK · Alpha 14\";$(\"menutext\").textContent=\"Cidade e hunt de teste. Depósito, treino e bosses são locais previstos; ainda não têm funções.\"};$(\"closemenu\").onclick=()=>{$(\"menu\").hidden=true};$(\"travel\").onclick=()=>send({type:\"portal\"});$(\"rest\").onclick=()=>send({type:\"rest\"});\n";


/* Independent 15.25 sprite reader. Bounded LZMA1 and protobuf decoding. */
function vorvikUnlzma(input,offset,cap){
 const prop=input[offset];if(prop>=225)throw Error("LZMA properties");
 const lc=prop%9,lp=Math.floor(prop/9)%5,pb=Math.floor(prop/45);
 if(lc+lp>4||pb>4||offset+18>input.length)throw Error("LZMA parameters");
 let pos=offset+13,range=0xffffffff,code=0;
 function byte(){if(pos>=input.length)throw Error("LZMA truncated");return input[pos++];}
 if(byte()!==0)throw Error("LZMA marker");
 for(let i=0;i<4;i++)code=(code*256+byte())>>>0;
 const probs=n=>new Uint16Array(n).fill(1024);
 function bit(p,i){const v=p[i];if(v===undefined)throw Error("LZMA model");const bound=((range>>>11)*v)>>>0;let b;
 if(code<bound){range=bound;p[i]=v+((2048-v)>>>5);b=0;}else{range=(range-bound)>>>0;code=(code-bound)>>>0;p[i]=v-(v>>>5);b=1;}
 if(range<0x1000000){range=(range*256)>>>0;code=(code*256+byte())>>>0;}return b;}
 function tree(p,start,n){let m=1;for(let i=0;i<n;i++)m=m*2+bit(p,start+m);return m-(1<<n);}
 function rev(p,start,n){let m=1,v=0;for(let i=0;i<n;i++){const b=bit(p,start+m);m=m*2+b;v+=b*2**i;}return v;}
 function direct(n){let v=0;for(let i=0;i<n;i++){range=range>>>1;let b=0;if(code>=range){code=(code-range)>>>0;b=1;}v=v*2+b;if(range<0x1000000){range=(range*256)>>>0;code=(code*256+byte())>>>0;}}return v;}
 const match=probs(192),rep=probs(12),g0=probs(12),g1=probs(12),g2=probs(12),short=probs(192),literal=probs(0x300<<(lc+lp)),slots=probs(256),spec=probs(114),align=probs(16);
 const lenModel=()=>({choice:probs(2),low:probs(128),mid:probs(128),high:probs(256)}),len=lenModel(),rlen=lenModel();
 function length(m,ps){return !bit(m.choice,0)?tree(m.low,ps*8,3):!bit(m.choice,1)?8+tree(m.mid,ps*8,3):16+tree(m.high,0,8);}
 const out=new Uint8Array(cap);let at=0,state=0,r0=0,r1=0,r2=0,r3=0;
 function previous(d){if(d>=at)throw Error("LZMA distance");return out[at-d-1];}
 while(at<=cap){const ps=at&((1<<pb)-1);
 if(!bit(match,state*16+ps)){
  if(at===cap)throw Error("LZMA output limit");
  const prev=at?out[at-1]:0,base=0x300*((((at&((1<<lp)-1))<<lc)+(prev>>>(8-lc))));let sym=1;
  if(state>=7){let mb=previous(r0);while(sym<256){const b=(mb>>>7)&1;mb=(mb<<1)&255;const k=bit(literal,base+((1+b)<<8)+sym);sym=sym*2+k;if(k!==b)break;}}
  while(sym<256)sym=sym*2+bit(literal,base+sym);out[at++]=sym-256;state=state<4?0:state<10?state-3:state-6;continue;
 }
 let n;
 if(bit(rep,state)){
  if(!bit(g0,state)){if(!bit(short,state*16+ps)){if(at===cap)throw Error("LZMA output limit");const v=previous(r0);out[at++]=v;state=state<7?9:11;continue;}}
  else{let d;if(!bit(g1,state))d=r1;else{if(!bit(g2,state))d=r2;else{d=r3;r3=r2;}r2=r1;}r1=r0;r0=d;}
  n=length(rlen,ps)+2;state=state<7?8:11;
 }else{
  r3=r2;r2=r1;r1=r0;n=length(len,ps)+2;state=state<7?7:10;
  const sl=tree(slots,Math.min(n-2,3)*64,6);
  if(sl<4)r0=sl;else{const db=(sl>>>1)-1;r0=(2+(sl&1))*2**db;
   if(sl<14)r0+=rev(spec,r0-sl-1,db);else{r0+=direct(db-4)*16+rev(align,0,4);if(r0===0xffffffff)return out.subarray(0,at);}
  }
 }
 if(r0>=at||at+n>cap)throw Error("LZMA copy bounds");
 for(let i=0;i<n;i++){const v=previous(r0);out[at++]=v;}
 }
 throw Error("LZMA missing terminator");
}
function vorvikFields(buf){
 let pos=0;const fields=[];
 function v(){let n=0,m=1;for(let i=0;i<10;i++){if(pos>=buf.length)throw Error("protobuf truncated");const b=buf[pos++];n+=(b&127)*m;if(!(b&128)){if(!Number.isSafeInteger(n))throw Error("protobuf value");return n;}m*=128;}throw Error("protobuf varint");}
 while(pos<buf.length){const tag=v(),id=Math.floor(tag/8),wire=tag%8;if(!id)throw Error("protobuf tag");let value;if(wire===0)value=v();else if(wire===2){const n=v();if(pos+n>buf.length)throw Error("protobuf bounds");value=buf.subarray(pos,pos+n);pos+=n;}else if(wire===1||wire===5){pos+=wire===1?8:4;if(pos>buf.length)throw Error("protobuf fixed");continue;}else throw Error("protobuf wire");fields.push([id,value]);}
 return fields;
}
function vorvikAppearanceCatalog(bytes,selected,category=2){
 const result={};
 for(const [type,data] of vorvikFields(bytes)){
  if(type!==category||typeof data==="number")continue;
  const fields=vorvikFields(data),id=fields.find(f=>f[0]===1)?.[1];
  if(!selected.includes(id))continue;
  const groups=[];
  for(const [,group] of fields.filter(f=>f[0]===2)){
   const g=vorvikFields(group),kind=g.find(f=>f[0]===1)?.[1]??0,raw=g.find(f=>f[0]===3)?.[1];if(!raw)continue;
   const f=vorvikFields(raw),num=(i,d)=>f.find(a=>a[0]===i)?.[1]??d,ids=[];
   for(const [,v] of f.filter(a=>a[0]===5)){if(typeof v==="number")ids.push(v);else{let x=0,m=1;for(const b of v){x+=(b&127)*m;if(b&128)m*=128;else{ids.push(x);x=0;m=1;}}if(m!==1)throw Error("Packed sprite ids");}}
   const nx=num(1,1),ny=num(2,1),nz=num(3,1),layers=num(4,1),stride=nx*ny*nz*layers;
   if(!Number.isInteger(stride)||stride<1||ids.length%stride||ids.length>5000)continue;
   const phases=ids.length/stride;if(phases<1||phases>100)continue;
   const frames=[];for(let ph=0;ph<phases;ph++)frames.push(Array.from({length:4},(_,d)=>ids[ph*stride+(d%nx)*layers]));
   if(category===1||category===3||category===4){
    const flags=fields.find(a=>a[0]===3)?.[1];
    const ground=flags instanceof Uint8Array&&vorvikFields(flags).some(a=>a[0]===1);
    const variants=[];
    if(layers!==1||nx>16||ny>16||nz>16||nx*ny>64)continue;
    for(let ph=0;ph<phases;ph++)variants.push(Array.from({length:nx*ny},(_,i)=>ids[ph*stride+i]));
    let timings=Array(phases).fill(category===3?75:250);
    const anim=f.find(a=>a[0]===6)?.[1];
    if(anim instanceof Uint8Array){try{const times=vorvikFields(anim).filter(a=>a[0]===6).map(a=>{const p=vorvikFields(a[1]),lo=p.find(b=>b[0]===1)?.[1],hi=p.find(b=>b[0]===2)?.[1]??lo;return Math.max(20,Math.min(3000,(lo+hi)/2||75));});if(times.length===phases)timings=times;}catch{}}
    groups.push({kind,frames,variants,nx,ny,ground:!!ground,timings});
   }else groups.push({kind,frames});
  }
  if(groups.length)result[id]=groups;
 }
 return result;
}
function vorvikBitmap(bmp){
 if(bmp.length<54||bmp[0]!==66||bmp[1]!==77)throw Error("Sprite bitmap");
 const dv=new DataView(bmp.buffer,bmp.byteOffset,bmp.byteLength),off=dv.getUint32(10,true),w=dv.getInt32(18,true),h=dv.getInt32(22,true);
 if(w!==384||Math.abs(h)!==384||dv.getUint16(28,true)!==32||off+384*384*4>bmp.length)throw Error("Sprite bitmap bounds");
 const rgba=new Uint8Array(384*384*4);
 for(let y=0;y<384;y++)for(let x=0;x<384;x++){const i=off+((h>0?383-y:y)*384+x)*4,o=(y*384+x)*4;const b=bmp[i],g=bmp[i+1],r=bmp[i+2];rgba[o]=r;rgba[o+1]=g;rgba[o+2]=b;rgba[o+3]=r===255&&g===0&&b===255?0:bmp[i+3];}return rgba;
}
function createVorvikArt(){
 const fs=require("node:fs"),path=require("node:path"),zlib=require("node:zlib");
 const root=path.resolve(process.env.CLIENT_DIR||path.join(__dirname,"client-dist"));
 let meta=null,failedAt=0;const cache=new Map(),badSheets=new Set(),layouts=[[32,32],[32,64],[64,32],[64,64],[32,96],[32,128],[32,192],[32,384],[64,96],[64,128],[64,192],[64,384],[96,32],[96,64],[96,96],[96,128],[96,192],[96,384],[128,32],[128,64],[128,96],[128,128],[128,192],[128,384],[192,32],[192,64],[192,96],[192,128],[192,192],[192,384],[384,32],[384,64],[384,96],[384,128],[384,192],[384,384]];
 function prepare(){
  if(meta)return meta;if(Date.now()-failedAt<30000)throw Error("Assets temporarily unavailable");
  try{
   const manifest=JSON.parse(fs.readFileSync(path.join(root,"ilhama-assets-manifest.json"),"utf8"));
   if(!manifest.ready||manifest.version!==1525||!Array.isArray(manifest.files)||!Array.isArray(manifest.packs))throw Error("Missing assets");
   const files=new Map(manifest.files.map(f=>[f.name,f]));
   function read(name){const f=files.get(name),pack=f&&manifest.packs[f.pack];if(!pack||!/^ilhama-pack-\d{3}\.bin$/.test(pack.name)||!Number.isSafeInteger(f.offset)||!Number.isSafeInteger(f.bytes)||f.offset<0||f.bytes<1||f.bytes>8388608||f.offset+f.bytes>pack.bytes)throw Error("Asset entry");
    const fd=fs.openSync(path.join(root,"assets-1525",pack.name),"r");try{const out=Buffer.alloc(f.bytes);let n=0;while(n<out.length){const k=fs.readSync(fd,out,n,out.length-n,f.offset+n);if(!k)throw Error("Asset truncated");n+=k;}return out;}finally{fs.closeSync(fd);}}
   const catalog=JSON.parse(read("catalog-content.json").toString("utf8")),appearance=catalog.find(f=>f.type==="appearances");
   if(!appearance)throw Error("Appearance catalog missing");
   const appearanceBytes=read(appearance.file);
   const looks=vorvikAppearanceCatalog(appearanceBytes,[15,19,27,30,56,128,129,130,131,136,137,138,139]);
   const terrain=vorvikAppearanceCatalog(appearanceBytes,[106,293,407,103,305,416,418,436,408,622,3614,3681,1157,1158,1159,1160,1161,1162,373,374,375,376,5968,2127,5964,5961,5960,3031,3598,3607,3492,8031,3003,3054,3268,3277,3336,3355,3412,3552,3577,9689,23986,5897,3271,3074,3066,3361,3358],1);
   const effects=vorvikAppearanceCatalog(appearanceBytes,[1,3,4,10,13,21,38,47],3);
   const missiles=vorvikAppearanceCatalog(appearanceBytes,[1,3,5,39],4);
   const ids=new Set([...Object.values(looks).flatMap(g=>g.flatMap(x=>x.frames.flat())),...[terrain,effects,missiles].flatMap(c=>Object.values(c).flatMap(g=>g.flatMap(x=>x.variants.flat())))]);
   const sheets=catalog.filter(f=>f.type==="sprite"&&layouts[f.spritetype]&&Number.isInteger(f.firstspriteid)&&Number.isInteger(f.lastspriteid));
   const sprites={},allowed=new Map();
   for(const id of ids){const f=sheets.find(f=>id>=f.firstspriteid&&id<=f.lastspriteid);if(!f)continue;const [w,h]=layouts[f.spritetype],col=384/w,idx=id-f.firstspriteid;if(idx<0||idx>=col*(384/h))continue;const key=String(f.firstspriteid);allowed.set(key,f.file);sprites[id]={sheet:key,x:(idx%col)*w,y:Math.floor(idx/col)*h,w,h};}
   if(!looks[19]||!looks[27]||!Object.keys(sprites).length)throw Error("Selected appearances unavailable");
   meta={read,allowed,public:{version:1525,looks,terrain,effects,missiles,sprites}};return meta;
  }catch(e){failedAt=Date.now();throw e;}
 }
 function sheet(key){
  const m=prepare();if(!m.allowed.has(key))return null;if(cache.has(key))return cache.get(key);if(badSheets.has(key))throw Error("Unavailable sheet");
  try{
   const input=m.read(m.allowed.get(key));let pos=0;while(pos<32&&input[pos]===0)pos++;
   if(pos+5>32||input[pos]!==0x70||input[pos+1]!==0x0a||input[pos+2]!==0xfa||input[pos+3]!==0x80||input[pos+4]!==0x24)throw Error("Sprite header");
   pos+=5;while(pos<32&&(input[pos++]&128)){}if(pos!==32)throw Error("Sprite header length");
   const rgba=vorvikBitmap(vorvikUnlzma(input,pos,4*384*384+4096)),packed=zlib.gzipSync(rgba,{level:3});
   if(cache.size>=24)cache.delete(cache.keys().next().value);cache.set(key,packed);return packed;
  }catch(e){badSheets.add(key);throw e;}
 }
 return {catalog:()=>prepare().public,sheet};
}


// Optional independent durable world storage. No credentials or payments in the guest mode.
function createVorvikStore(dir){
 if(!dir)return null;
 const fs=require("node:fs"),path=require("node:path"),{DatabaseSync}=require("node:sqlite");
 const root=path.resolve(dir);fs.accessSync(root,fs.constants.R_OK|fs.constants.W_OK);
 const db=new DatabaseSync(path.join(root,"vorvik.sqlite"));
 db.exec("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=3000;");
 db.exec("CREATE TABLE IF NOT EXISTS accounts(id INTEGER PRIMARY KEY, username TEXT NOT NULL COLLATE NOCASE UNIQUE, salt TEXT NOT NULL, password_hash TEXT NOT NULL, premium_until INTEGER NOT NULL DEFAULT 0); CREATE TABLE IF NOT EXISTS characters(id INTEGER PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id), name TEXT NOT NULL COLLATE NOCASE UNIQUE, vocation TEXT NOT NULL, state TEXT NOT NULL DEFAULT '{}');");
 const account=db.prepare("SELECT * FROM accounts WHERE username=?");
 const byId=db.prepare("SELECT premium_until FROM accounts WHERE id=?");
 const addAccount=db.prepare("INSERT INTO accounts(username,salt,password_hash) VALUES(?,?,?)");
 const addChar=db.prepare("INSERT INTO characters(account_id,name,vocation) VALUES(?,?,?)");
 const character=db.prepare("SELECT * FROM characters WHERE account_id=? AND name=?");
 const count=db.prepare("SELECT COUNT(*) AS n FROM characters WHERE account_id=?");
 const save=db.prepare("UPDATE characters SET state=? WHERE id=? AND account_id=?");
 const hash=(pass,salt)=>new Promise((resolve,reject)=>crypto.scrypt(pass,Buffer.from(salt,"hex"),64,{N:32768,r:8,p:1,maxmem:48*1024*1024},(err,key)=>err?reject(err):resolve(key)));
 let busy=0,attempts=0,windowAt=0;
 async function authenticate(m){
  if(!["register","login","create"].includes(m.mode)||typeof m.username!=="string"||!/^[A-Za-z0-9_]{3,32}$/.test(m.username)||typeof m.password!=="string"||Buffer.byteLength(m.password)<12||Buffer.byteLength(m.password)>128||typeof m.name!=="string"||!/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ ]{2,19}$/u.test(m.name)||!["Knight","Paladin","Druid","Sorcerer"].includes(m.vocation))throw Error("Confira os dados da conta e do personagem.");
  const now=Date.now();if(now-windowAt>=60000){windowAt=now;attempts=0;}if(busy>=2||attempts>=20)throw Error("Serviço de login ocupado. Tente novamente.");attempts++;busy++;
  try{
   const username=m.username.toLowerCase(),existing=account.get(username),salt=existing?.salt||crypto.randomBytes(16).toString("hex"),key=await hash(m.password,salt);
   if(m.mode==="register"){
    if(existing)throw Error("Não foi possível criar a conta. Use o login se já possui uma.");
    db.exec("BEGIN IMMEDIATE");try{const id=Number(addAccount.run(username,salt,key.toString("hex")).lastInsertRowid);addChar.run(id,m.name,m.vocation);db.exec("COMMIT");return {accountId:id,...character.get(id,m.name),premiumUntil:0};}catch{db.exec("ROLLBACK");throw Error("Conta ou personagem indisponível.");}
   }
   if(!existing||!crypto.timingSafeEqual(key,Buffer.from(existing.password_hash,"hex")))throw Error("Conta ou senha incorreta.");
   if(m.mode==="create"){if(count.get(existing.id).n>=10)throw Error("Limite de personagens atingido.");try{addChar.run(existing.id,m.name,m.vocation);}catch{throw Error("Nome de personagem indisponível.");}}
   const char=character.get(existing.id,m.name);if(!char)throw Error("Personagem não encontrado nesta conta.");
   return {...char,accountId:existing.id,premiumUntil:Number(byId.get(existing.id)?.premium_until||0)};
  }finally{busy--;}
 }
 return {authenticate,premiumUntil:id=>Number(byId.get(id)?.premium_until||0),save:p=>save.run(JSON.stringify(vorvikSaveState(p)),p.characterId,p.accountId)};
}
function vorvikSaveState(p){return {level:p.level,xp:p.xp,hp:p.hp,maxHp:p.maxHp,mp:p.mp,maxMp:p.maxMp,gold:p.gold,loot:p.loot,equipment:p.equipment,skills:p.skills,magicLevel:p.magicLevel,manaSpent:p.manaSpent,lookType:p.lookType,kills:p.kills,bestiary:p.bestiary};}
function vorvikRestoreState(p,row){
 const d=JSON.parse(row.state);if(!d||typeof d!=="object"||Array.isArray(d))throw Error("Invalid stored character");
 // Only server-produced fields from the private database; never accept progress from the client.
 for(const k of ["level","xp","hp","maxHp","mp","maxMp","gold","lookType","kills"])if(Number.isSafeInteger(d[k])&&d[k]>=0)p[k]=d[k];
 for(const k of ["loot","equipment"])if(d[k]&&typeof d[k]==="object"&&!Array.isArray(d[k]))p[k]=d[k];
 if(Array.isArray(d.skills)&&d.skills.length===7&&d.skills.every(k=>Number.isSafeInteger(k?.level)&&k.level>=10&&k.level<=200&&Number.isSafeInteger(k.tries)&&k.tries>=0))p.skills=d.skills;
 for(const k of ["magicLevel","manaSpent"])if(Number.isSafeInteger(d[k])&&d[k]>=0)p[k]=d[k];
 if(d.bestiary&&typeof d.bestiary==="object"&&!Array.isArray(d.bestiary))for(const n of ["Wolf","Slime","Cave Rat","Spider","Troll"])if(Number.isSafeInteger(d.bestiary[n])&&d.bestiary[n]>=0)p.bestiary[n]=d.bestiary[n];
 p.hp=Math.max(1,Math.min(p.hp,p.maxHp));p.mp=Math.min(p.mp,p.maxMp);p.characterId=row.id;p.accountId=row.accountId;p.premiumUntil=row.premiumUntil||0;
}
let vorvikStore=null;
try{vorvikStore=createVorvikStore(process.env.VORVIK_DATA_DIR);}catch(e){console.error("VorviK durable storage unavailable:",e.code||e.name);}

const vorvikArt=createVorvikArt();
const vorvik=createVorvikWorld();
const vorvikWs=new WebSocketServer({noServer:true,maxPayload:2048,perMessageDeflate:false});
const vorvikConnections=new Set();
const vorvikActiveCharacters=new Set();
function persistVorvik(p){if(vorvikStore&&p?.characterId){try{vorvikStore.save(p);}catch(e){console.error("VorviK save failed:",e.code||e.name);p.notice="Falha ao salvar. O servidor tentará novamente.";}}}
const vorvikSaveTimer=setInterval(()=>{for(const c of vorvikConnections)if(c.p?.characterId){try{c.p.premiumUntil=vorvikStore.premiumUntil(c.p.accountId);}catch{c.p.premiumUntil=0;}persistVorvik(c.p);}},10000);vorvikSaveTimer.unref();
const vorvikTick=setInterval(()=>{vorvik.tick(Date.now());for(const c of vorvikConnections){if(c.p&&c.ws.readyState===WebSocket.OPEN){if(c.ws.bufferedAmount>65536){c.ws.terminate();continue;}c.ws.send(JSON.stringify(vorvik.snapshot(c.p)));}}},50);vorvikTick.unref();
function vorvikUpgrade(req,socket,head){
 if(!publicMode||req.headers.origin!==publicOrigin||vorvikConnections.size>=12){socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");return;}
 vorvikWs.handleUpgrade(req,socket,head,ws=>{
  const c={ws,p:null,count:0,window:Date.now(),alive:true,joining:false,closed:false};vorvikConnections.add(c);
  const timeout=setTimeout(()=>{if(!c.p)ws.terminate()},15000);
  const ping=setInterval(()=>{if(!c.alive){ws.terminate();return;}c.alive=false;ws.ping()},25000);
  ws.on("pong",()=>c.alive=true);
  ws.on("message",async(raw,binary)=>{
   if(binary){ws.terminate();return;}const now=Date.now();if(now-c.window>=1000){c.window=now;c.count=0;}if(++c.count>24){ws.terminate();return;}
   let m;try{m=JSON.parse(raw.toString())}catch{return;}if(!m||typeof m!=="object")return;
   if(c.p){vorvik.command(c.p,m);return;}if(m.type!=="join"||c.joining)return;c.joining=true;
   try{
    let row=null;if(m.mode&&m.mode!=="guest"){if(!vorvikStore)throw Error("Contas permanentes ainda não estão habilitadas na VPS.");row=await vorvikStore.authenticate(m);}
    if(c.closed||ws.readyState!==WebSocket.OPEN)return;
    if(row&&vorvikActiveCharacters.has(row.id))throw Error("Este personagem já está conectado.");
    const p=vorvik.join(row?.name||m.name,row?.vocation||m.vocation);if(!p)throw Error("Nome em uso, inválido ou servidor cheio.");
    try{if(row){vorvikRestoreState(p,row);vorvikActiveCharacters.add(row.id);}}catch(e){vorvik.leave(p.id);throw e;}
    c.p=p;clearTimeout(timeout);persistVorvik(p);
   }catch(e){if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify({type:"error",message:String(e.message||"Não foi possível entrar.").slice(0,160)}));}
   finally{c.joining=false;}
  });
  ws.on("error",()=>ws.terminate());ws.on("close",()=>{clearInterval(ping);clearTimeout(timeout);c.closed=true;vorvikConnections.delete(c);if(c.p){persistVorvik(c.p);vorvikActiveCharacters.delete(c.p.characterId);vorvik.leave(c.p.id);}});
 });
}

const server=http.createServer((req,res)=>{
  const pagePath = req.url.split("?")[0];
  if(publicMode&&req.method==="GET"&&pagePath==="/vorvik-world/status")return json(res,200,{persistentAccounts:!!vorvikStore,premiumPayments:false,version:"14"});
  if(publicMode&&req.method==="GET"&&pagePath==="/vorvik-art/navigation.webp"){const data=Buffer.from("UklGRpQHAABXRUJQVlA4WAoAAAAQAAAAfwAAHwAAQUxQSMwBAAARb6C4bSQ1tj86ZoaICGi+Duvzl5IuQq6tPYrk/N09s5BNzZqZmZk9odkOGVKGB8CMGcvskJmXMZLMbOlpuqt6yHlE/ycAJe1kmtwRoYKn/ZVB01GGJj4ib4zDDDfJOMAZIJc3xozIG5N35ExykFRodD5ckXC0sbHxQ2N8POYAeNPoziZsf9jorE3oUjdnAOT+qLs5BLBfPVcl/FT3wVhByC2rAJxncstCAD/JkzMAtjO5pRZAD6ubOYPcH1I3N0fYz6IqSqQkshnI/SJ100FgO4uHyiqcZ/FQmdjwldSTtXdYYPFQqcFzVl9+HHwl9eU9Y7+Kj8ryzDpWr4FltyzVxNKNSbOh6gwshpRmRzlQadanmliNpDQbKm5H5WXLbUv5haVanykz2jK6wnjLmAqgipNS8H9oTwoqyr0Ut9DBfltGp5mbaiCm/RMfmYh1Ih4s9cFz9npsgmkiHtwcAS/Zg5pDoJtUlSVGp4Fhf4nZIQMAvGQPWQRg2D9yy0IABfKUOgAvmNzNIYBp/8gzAoCX6m6OAKBb3acBYNo/dU9E/KW6VyE+7dixazZxPuLrrLX2mrXW1sZw0dpj1lp7/3qUULDHrll77Njxa1kAVlA4IKIFAADQFgCdASqAACAAPs1On0wnpCKiM/5oAPAZiWwAnTlBUZ5dZlfbzjh3E8zsx+irlgPVvzwH4q+7Xeat57/yVpF8CsS7VGl/f7lgMCNLdM/8jH1T7A/6t/9Lsbehn+xo7T1fmhodq9V5KOeTMKR/MbZFkZrYXNA6khEJm5jKtqZFQLc64CluHdkjIg5tqeDDmo/na0EAY2DTZqPIyPnQrs93TebxKjnm7m8vbwObAXljyAXvnQPs51KLZ+K+9Zc4AAD+ep/tDiR854eWYUEUMnLR83QUadY3aJUJ/cSBn+vPTR2Kj7DWSvTckYQHL2x9UO1yEukzUgDDD/cJbq9zeftsPTdjX8FbXdzBDKZdqWWCMe4KTkyyCsha3+oGJiSCrHmOPYIH141FyV1oyf+wIIJz19w6I/GDhIFY1CkgtKcq/WkBfNKIAhrz0a4uTd5GgyxQIQeJhiHziuCXbnabUChGTDh1zm6PAWRX6JSLxWTirEhtrWvNiqHc7Vl3h75+ccG66jH6+KwgieCxPF2BbUko2o5WyUtTmyriUm3v6U88ru+oG7EW9xcBkukDSFlq56M5iiE4ac+kBv0vzfAKIw9vSJ/zZfA7y3meOfXaWMkCCw54yGlKSF9uzxP1LMRSGdxgyqt3DF9hD+Ed+mGq+UBEgUap2wvwELNiLCGfbsCiNrOBPPpAZ6x3BLk1P18djOKl/bIdnXrqQGcA2/BvfQPM0d8LdjCZ4BOz9UyfyoC1uS7fG4mH8kxtmgJIuz5a9zfr9uNkStANrBmmhJhX3mrUIzTFmqnv7hdo+sdKuRkNCOGlsYNFiN3rPGGv/NaGTT+MWBMv992SLEP2aexXmZc3i9W+horiJf4lADfi4+3zVc+LfVgk5sKM8u8b/u/OxLJh+K8RApfGbW1Am19ViFvkM8m7mtfJvbKdmhTtndx/dIDT9l0i37PhmilnTEXn5UClf557uih5DGZeYxcNvij6v9u8tJXEf67a3z2ensjg7oOG9UZqeC7w+LgYGg+WsfhbHR2f6FbcL87hhti/zwk6t8OT/bD3n6o+RpobXG/rP29ZrOiFGQUXqc+DnT5qeaUNXrR/eZkJdAFPk2upcgW3B9E8Q64r1USF8BBzro1bQr9lgt4Hm8qiJNaXLunQyw+rH3+6X2ubH6EAH+HtnDGLCO/JYwHh9vXRwFrFkS+ADnPs8L9TksnI4dfmcbfcd5f26sdVD3AkpxSUQnBFv6ARpIZPl4PCdGUqk/Uev2Gnp1AAryKNcmrFEikgTZaWyZmNM0G451HVt1OAU5UshlcxN8GDGJpNQtGGOo5XJc7kONm8uuvEK0I0dE2I+TMpRG9O2cxiQl6zaLcTDK8ZLOE9gH6zpkkoB5zHQlmUWE9gOH22RAW/50qaHL++hXxiOgqyEvohDnra0l+lRRHg+F+vnyqiLQP58Nz2P1XIdpMAKyx+W0BMX08TpzGh9OIp/rGBCfPsx4OAvbpA6IOCJmBj9u4TnGr/K2i8BG77wRFafFbyE0s1PRgVIi5xAK6JuFrGv+9+8Df2Zrxz9Dg/wPKgLM8UgSn9S9wrepuJn+5DqcfgM6nf1+AQST3mAW5dugT8qZ9Jvkt+44aioTquDpiQ72dLYCmyhWjwtyLNX4BNIx3XMMgm/3TPKVDEAlfSjnvEo1J/KLOPe8L6Xc+FkCtwlje+5U99hoJcQEqfeEDuNpGBSv8w3La6o9qfQat9iGoN4OpZdhFRV5rdOU/boniMecLqTetq2asr4vTMkzpqGtbfH4Spf5yBcoqDnO6/sZ5QV8W/Ibr3w7N7xZ2k/cYM+wN9y/4HtaWdREaVspNSCjBMi2/qTLIdsEqi5SwU/mpT1ba7dDkxTLCels1cpPZjQ/ZPqxQ8++ZI0NRUuHDB4+877mFDs5pck/FSJPuDV+AAAA==","base64");res.writeHead(200,{"Content-Type":"image/webp","Content-Length":data.length,"Cache-Control":"public,max-age=86400","X-Content-Type-Options":"nosniff"});return res.end(data);}
  if(publicMode&&req.method==="GET"&&pagePath==="/vorvik-art/catalog"){try{return json(res,200,vorvikArt.catalog());}catch{return json(res,503,{error:"art_unavailable"});}}
  if(publicMode&&req.method==="GET"&&/^\/vorvik-art\/sheet\/\d{1,10}$/.test(pagePath)){try{const data=vorvikArt.sheet(pagePath.split("/").pop());if(!data)return json(res,404,{error:"unknown_sheet"});res.writeHead(200,{"Content-Type":"application/octet-stream","Content-Encoding":"gzip","Cache-Control":"public,max-age=3600","X-Content-Type-Options":"nosniff"});return res.end(data);}catch{return json(res,503,{error:"sheet_unavailable"});}}

  if(publicMode&&req.method==="GET"&&["/","/world"].includes(pagePath)){
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; img-src 'self'; connect-src 'self' "+publicOrigin.replace(/^https:/,"wss:")+"; frame-ancestors 'none'; base-uri 'none'; form-action 'none'","X-Content-Type-Options":"nosniff"});
    return res.end(vorvikHtml);
  }
  if(publicMode&&req.method==="GET"&&pagePath==="/vorvik-alpha.js"){
    res.writeHead(200,{"Content-Type":"application/javascript; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});return res.end(vorvikClient);
  }
  if(publicMode&&["GET","HEAD"].includes(req.method)&&["/play","/play/","/world/","/client","/client/","/client/otclient.html","/client/index.html","/otclient.html"].includes(pagePath)){res.writeHead(302,{Location:"/world","Cache-Control":"no-store"});return res.end();}

  if(publicMode&&req.method==="GET"&&pagePath==="/access"){res.writeHead(303,{Location:"/account"});return res.end();}
  if(req.method==="GET" && ["/register","/register/","/account/create","/createaccount"].includes(pagePath)) {
    if(!accountSite)return json(res,503,{error:"local_registration_not_ready"});
    res.writeHead(302,{Location:accountSite+"/index.php/account/create","Cache-Control":"no-store"});return res.end();
  }
  if(req.method==="GET" && ["/access/","/status/"].includes(pagePath)) {
    res.writeHead(302,{Location:pagePath.slice(0,-1),"Cache-Control":"no-store"});return res.end();
  }
  if(req.method==="GET" && ["/","/access","/status","/diagnostics","/readyz","/healthz"].includes(pagePath)) req.url=pagePath;
  if(req.method==="GET" && pagePath==="/") {
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'","X-Content-Type-Options":"nosniff"});
    const ready=readiness.game&&readiness.login&&loginHttpReady;
    return res.end("<!doctype html><html lang=\"pt-BR\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>VorviK Online</title><style>*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;min-height:100vh;min-height:100dvh;background:radial-gradient(ellipse at 50% 0%,#30445c 0%,#111e2e 40%,#080e17 80%);color:#eae2d0;font:15px system-ui,sans-serif}body:before{content:\"\";position:fixed;inset:0;pointer-events:none;background:repeating-linear-gradient(120deg,transparent 0 59px,#d9bb7910 60px,transparent 61px);opacity:.3}a{color:#d8bf84}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #efcf88;outline-offset:3px}.shell{position:relative;width:min(100%,510px);margin:auto;padding:26px 18px 38px}.brand{text-align:center;margin:6px 0 25px}.crest{display:block;width:76px;height:86px;margin:0 auto 8px;filter:drop-shadow(0 7px 14px #0008)}.brand strong{display:block;font:bold clamp(42px,12vw,66px) Georgia,serif;letter-spacing:.08em;line-height:1;color:#f0d598;text-shadow:0 3px #7d5b2c}.eyebrow{font-size:10px;letter-spacing:.35em;color:#b6a37a;text-transform:uppercase}.rule{height:1px;background:linear-gradient(90deg,transparent,#af8f50,transparent);margin:20px 0}.panel{position:relative;border:1px solid #9c824d;background:linear-gradient(150deg,#1d2b3b,#101a28 70%);padding:24px 20px;box-shadow:0 16px 55px #0006,inset 0 0 0 3px #0c1622;border-radius:8px}.panel:before,.panel:after{content:\"\";position:absolute;width:13px;height:13px;border:2px solid #d1ac65;pointer-events:none}.panel:before{top:4px;left:4px;border-right:0;border-bottom:0}.panel:after{bottom:4px;right:4px;border-left:0;border-top:0}h1,h2{font-family:Georgia,serif;color:#f1d89e;line-height:1.2}h1{font-size:26px;margin:0 0 12px}h2{font-size:20px;margin:20px 0 12px}p{line-height:1.55;color:#b9c7d5}small,.muted{color:#9eb0c3;font-size:12px;line-height:1.55}.btn,button{display:block;text-align:center;text-decoration:none;width:100%;border:1px solid #aa9055;border-radius:5px;padding:14px 12px;margin:12px 0;background:linear-gradient(#263d55,#18293b);color:#f2e5c7;font:700 15px system-ui;cursor:pointer;min-height:48px}.btn.primary,button.primary{background:linear-gradient(#e1c181,#ae8847);color:#141d28;box-shadow:inset 0 1px #f3dfb5}.btn.secondary,button.secondary{background:transparent;color:#d2c4a6;border-color:#4a5866}.links{text-align:center;margin-top:18px;font-size:13px}.links a{text-decoration:none}.status{display:flex;align-items:center;justify-content:center;gap:8px;margin:15px auto;color:#afc5b4;font-size:12px}.dot{width:8px;height:8px;border-radius:50%;background:#70b68e}.dot.off{background:#aa9471}.status.off{color:#cbbd9d}.features{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:22px}.feature{padding:12px 5px;text-align:center;border-top:1px solid #526071;color:#b9c7d5;font-size:11px}.feature b{display:block;color:#d9bf85;font:16px Georgia;margin-bottom:5px}.foot{text-align:center;margin:24px 0 0;color:#8494a7;font-size:11px}label{display:block;color:#d7cfba;font-size:13px;margin:16px 0 8px}input,select{display:block;width:100%;font:16px system-ui;color:#f4efdf;background:#0b1521;border:1px solid #53647b;border-radius:5px;padding:13px;margin:7px 0;min-height:48px}article.character{display:flex;gap:13px;align-items:center;padding:14px 10px;border:1px solid #415469;border-radius:5px;background:#0e1c2b;margin:10px 0}.medal{display:grid;place-items:center;width:44px;height:48px;flex:none;border:1px solid #9f8551;border-radius:5px;background:linear-gradient(#344d66,#172536);color:#e1c488;font:bold 22px Georgia}.character strong{display:block;font-size:16px;color:#f1e4c5}.character small{display:block;margin-top:4px}.charlevel{margin-left:auto;text-align:center;color:#dbbe83;font:bold 22px Georgia;white-space:nowrap}.charlevel small{font:10px system-ui;text-transform:uppercase;letter-spacing:1px}.empty{border:1px dashed #526175;padding:18px;text-align:center;border-radius:5px}.sectionhead{display:flex;align-items:center;justify-content:space-between;gap:10px}.sectionhead h1{margin:0}.sectionhead small{white-space:nowrap}@media(min-width:700px){.shell{padding-top:40px}.panel{padding:28px}}</style></head><body><main class=\"shell\"><header class=\"brand\"><svg class=\"crest\" viewBox=\"0 0 80 90\" aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M40 4 72 17 69 54Q65 74 40 86 15 74 11 54L8 17Z\" fill=\"#111c2d\" stroke=\"#d4b16c\" stroke-width=\"2\"/><path d=\"M40 12 64 22 61 52Q58 67 40 78 22 67 19 52L16 22Z\" fill=\"#273c53\" stroke=\"#8e7546\"/><path d=\"M23 28h13v3h-4l9 27 9-27h-5v-3h12v3h-4L40 69 26 31h-3Z\" fill=\"#e6ca8d\"/><path d=\"M40 18 43 23 40 27 37 23Z\" fill=\"#8fc5eb\"/></svg><strong>VorviK</strong><span class=\"eyebrow\">Online · MMORPG</span></header><div class=\"panel\"><div class=\"eyebrow\">Bem-vindo ao mundo de VorviK</div><div class=\"rule\"></div><h1>Sua jornada começa aqui.</h1><p>Escolha sua vocação, explore o mundo e desenvolva seu personagem em um MMORPG em tempo real.</p><a class=\"btn primary\" href=\"__LOGIN__\">Entrar</a><a class=\"btn\" href=\"/register\">Criar conta gratuita</a><div class=\"status__STATUS_CLASS__\"><span class=\"dot__STATUS_CLASS__\"></span>__STATUS__</div></div><div class=\"features\"><div class=\"feature\"><b>Explore</b>Mundo aberto</div><div class=\"feature\"><b>Evolua</b>Personagens</div><div class=\"feature\"><b>Combata</b>Tempo real</div></div><footer class=\"foot\">VorviK Online · Nova interface R1<br><a href=\"/status\">Estado dos servidores</a></footer></main></body></html>".replace("__LOGIN__",publicMode?"/account":"/play").replaceAll("__STATUS_CLASS__",ready?"":" off").replace("__STATUS__",ready?"Servidores conectados":"Conexão em verificação"));
  }
  if(req.method==="GET" && req.url==="/healthz") return json(res,200,{gateway:true});
  if(req.method==="GET" && req.url==="/diagnostics") return json(res,200,{gateway:true,gameTcp:readiness.game,loginTcp:readiness.login,loginHttp:loginHttpReady,clientInstalled:!!browserFiles.entry(),graphicsInstalled:browserFiles.graphicsReady(),protectedAccessConfigured:token.length>=32,publicAccounts:publicMode,gameplayVerified:false});
  if(req.method==="GET" && req.url==="/readyz") return json(res,readiness.game&&readiness.login?200:503,{gateway:true,...readiness,protectedAccessConfigured:token.length>=32});
  if(req.method==="GET" && ["/","/access","/status"].includes(req.url) && (token.length<32 || req.url==="/status")) {
    const state = value => value ? "Conectado" : "Indisponível";
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'","X-Content-Type-Options":"nosniff"});
    return res.end(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="30"><title>VorviK | Teste web</title><style>body{background:#171a16;color:#eee9da;font:16px system-ui;margin:0;padding:24px;min-height:85vh;display:grid;place-items:center}main{width:min(100%,460px);box-sizing:border-box;background:#232820;border:1px solid #867650;border-radius:14px;padding:25px}h1{font: bold 40px Georgia;color:#e1c28a;letter-spacing:4px}p{line-height:1.6}dt{color:#b8b9ae;margin-top:14px}dd{margin:4px 0;color:#e5c98f}a{color:#e5c98f}</style><main><small>AMBIENTE DE TESTE WEB</small><h1>VorviK</h1><p>O acesso ao jogo permanece protegido durante a preparação do cliente.</p><dl><dt>Servidor Canary</dt><dd>${state(readiness.game)}</dd><dt>Servidor de login</dt><dd>${state(readiness.login)}</dd><dt>Rota HTTP de login</dt><dd>${state(loginHttpReady)}</dd><dt>Recursos gráficos 15.25</dt><dd>${browserFiles.graphicsReady()?"Instalados":"Pacote pendente"}</dd><dt>Cliente WebAssembly</dt><dd>${browserFiles.entry()?"Instalado — jogabilidade não validada":"Ainda não instalado"}</dd><dt>Acesso ao jogo</dt><dd>${token.length>=32?"Teste privado":"Chave ainda não configurada"}</dd></dl>${browserFiles.previewAvailable()?'<p><a href="/preview">Abrir cliente de teste (sem login e sem gráficos do mundo)</a></p>':""}<p><a href="/register">Criar conta de jogo</a> · <a href="/access">Acessar jogo</a></p><p><a href="/diagnostics">Diagnóstico de conexão</a></p></main></html>`);
  }
  if(req.method==="GET" && req.url==="/access") {
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; form-action 'self'; frame-ancestors 'none'","X-Content-Type-Options":"nosniff"});
    return res.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>VorviK — teste privado</title><h1>VorviK — teste privado</h1><p>Primeiro acesso? <a href="/register">Crie sua conta de jogo</a>.</p><form method="post" action="/access"><label>Chave de teste <input name="key" type="password" required autocomplete="off"></label><button>Autorizar navegador</button></form></html>');
  }
  if(req.method==="POST" && req.url==="/access") {
    if(req.headers.origin!==publicOrigin || token.length<32 || ++accessAttempts>20) return json(res,403,{error:"access_denied"});
    let size=0;const parts=[];
    req.on("data",c=>{size+=c.length;if(size>2048){json(res,413,{error:"payload_too_large"});req.destroy();}else parts.push(c);});
    req.on("error",()=>res.destroy());
    req.on("end",()=>{
      if(size>2048)return;
      if(!equal(new URLSearchParams(Buffer.concat(parts).toString()).get("key")||"",token))return json(res,403,{error:"access_denied"});
      res.writeHead(303,{"Set-Cookie":cookieName+"="+sessionValue()+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=86400","Location":"/play","Cache-Control":"no-store"});
      res.end();
    });
    return;
  }
  if(browserFiles.serve(req,res,authorized))return;
  if(req.method==="GET") {
    res.writeHead(404,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; frame-ancestors 'none'"});
    return res.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VorviK</title><h1>Página não encontrada</h1><p><a href="/access">Acessar jogo</a> · <a href="/register">Criar conta</a> · <a href="/status">Status</a></p></html>');
  }
  if(req.method!=="POST" || req.url!=="/login") return json(res,404,{error:"not_found"});
  if(!authorized(req))return json(res,403,{error:"access_denied"});
  const chunks=[];let size=0;
  req.on("data",chunk=>{size+=chunk.length;if(size>32768){json(res,413,{error:"payload_too_large"});req.destroy();}else chunks.push(chunk);});
  req.on("error",()=>res.destroy());
  req.on("end",()=>{
    if(size>32768)return;
    const body=Buffer.concat(chunks);
    const upstream=http.request({host:loginHost,port:loginPort,path:"/login",method:"POST",headers:{"Content-Type":"application/json","Content-Length":body.length},timeout:10000},reply=>{
      const parts=[];let size=0;
      reply.on("error",()=>res.destroy());
      reply.on("data",c=>{size+=c.length;if(size>2097152){reply.destroy();res.destroy();}else parts.push(c);});
      reply.on("end",()=>{
        const output=rewriteWorlds(Buffer.concat(parts).toString("utf8"));
        res.writeHead(reply.statusCode||502,{"Content-Type":reply.headers["content-type"]||"application/json","Cache-Control":"no-store"});
        res.end(output);
      });
    });
    upstream.on("timeout",()=>upstream.destroy());
    upstream.on("error",()=>{if(!res.headersSent)json(res,502,{error:"login_unavailable"});else res.destroy();});
    res.on("close",()=>upstream.destroy());
    upstream.end(body);
  });
});
server.requestTimeout=15000;
server.headersTimeout=10000;
server.on("upgrade",(req,socket,head)=>{
  socket.on("error",()=>socket.destroy());
  if(req.url==="/vorvik-world")return vorvikUpgrade(req,socket,head);
  if(!["/game","/"].includes(req.url) || (publicMode&&req.headers.origin!==publicOrigin) || !authorized(req) || clients>=maxClients){
    socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");return;
  }
  wsServer.handleUpgrade(req,socket,head,ws=>{
    clients++;
    const tcp=net.createConnection({host:gameHost,port:gamePort});
    tcp.setNoDelay(true);
    tcp.setTimeout(90000);
    let ended=false,alive=true;
    const heartbeat=setInterval(()=>{if(!alive){finish();return;}alive=false;ws.ping();},25000);
    function finish(){if(ended)return;ended=true;clients--;clearInterval(heartbeat);tcp.destroy();ws.terminate();}
    tcp.on("error",finish);tcp.on("close",finish);tcp.on("timeout",finish);
    ws.on("error",finish);ws.on("close",finish);ws.on("pong",()=>{alive=true;});
    ws.on("message",(data,binary)=>{
      if(!binary || tcp.destroyed || tcp.writableLength>262144){finish();return;}
      tcp.write(data);
    });
    tcp.on("data",data=>{
      if(ws.readyState!==WebSocket.OPEN || ws.bufferedAmount>262144){finish();return;}
      ws.send(data,{binary:true},err=>{if(err)finish();});
    });
  });
});
server.listen(Number(process.env.PORT||10000),"0.0.0.0",()=>console.log("Ilhama test gateway started"));
