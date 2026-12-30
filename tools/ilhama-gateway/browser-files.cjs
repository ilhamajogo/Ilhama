"use strict";
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(process.env.CLIENT_DIR||path.join(__dirname,"client-dist"));
const mime={".html":"text/html; charset=utf-8",".js":"application/javascript",".mjs":"application/javascript",".wasm":"application/wasm",".data":"application/octet-stream",".json":"application/json",".css":"text/css",".png":"image/png",".ico":"image/x-icon",".map":"application/json",".txt":"text/plain; charset=utf-8"};
function entry(){
  for(const name of ["otclient.html","index.html"]){
    if(fs.existsSync(path.join(root,name)))return name;
  }
  return null;
}
function graphicsReady(){
  try{return !!entry()&&JSON.parse(fs.readFileSync(path.join(root,"ilhama-assets-manifest.json"),"utf8")).ready===true;}catch{return false;}
}
function previewAvailable(){
  try{
    return !!entry() && JSON.parse(fs.readFileSync(path.join(root,"ilhama-assets-manifest.json"),"utf8")).ready===false;
  }catch{return false;}
}
function isolation(res){
  res.setHeader("Cross-Origin-Opener-Policy","same-origin");
  res.setHeader("Cross-Origin-Embedder-Policy","require-corp");
  res.setHeader("Cross-Origin-Resource-Policy","same-origin");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Cache-Control","private, no-store");
}
function serve(req,res,authorized){
  if(!["GET","HEAD"].includes(req.method))return false;
  const url=new URL(req.url,"http://localhost");
  const preview=url.pathname==="/preview"||url.pathname==="/preview/"||url.pathname.startsWith("/preview/");
  if(!preview&&url.pathname!=="/play"&&!url.pathname.startsWith("/client/"))return false;
  isolation(res);
  if(preview&&!previewAvailable()){res.writeHead(404);res.end();return true;}
  if(!preview&&!authorized(req)){
    res.writeHead(303,{Location:"/access"});res.end();return true;
  }
  if(url.pathname==="/play"||url.pathname==="/preview"||url.pathname==="/preview/"){
    const name=entry();
    if(name){res.writeHead(302,{Location:(preview?"/preview/":"/client/")+name});res.end();}
    else{res.writeHead(503,{"Content-Type":"text/html; charset=utf-8"});res.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>VorviK</title><h1>VorviK — ambiente de teste</h1><p>Cliente WebAssembly ainda não publicado.</p><p><a href="/readyz">Estado dos serviços</a></p></html>');}
    return true;
  }
  let rel;
  try{rel=decodeURIComponent(url.pathname.slice((preview?"/preview/":"/client/").length));}catch{res.writeHead(400);res.end();return true;}
  const ext=path.extname(rel).toLowerCase();
  const isAsset=/^assets-1525\/[A-Za-z0-9_.-]+$/.test(rel);
  if((preview&&(isAsset||rel.includes("/"))) || (!mime[ext] && !isAsset) || rel.includes("\\") || rel.split("/").some(x=>!x||x==="."||x==="..")||rel.includes("\0")){
    res.writeHead(404);res.end();return true;
  }
  const filename=path.resolve(root,rel);
  try{
    const actualRoot=fs.realpathSync(root);
    const actual=fs.realpathSync(filename);
    if(!actual.startsWith(actualRoot+path.sep))throw Error("outside bundle");
    const stat=fs.statSync(actual);
    if(!stat.isFile())throw Error("not a file");
    res.writeHead(200,{"Content-Type":isAsset?"application/octet-stream":mime[ext],"Content-Length":stat.size});
    if(req.method==="HEAD"){res.end();return true;}
    const stream=fs.createReadStream(actual);
    stream.on("error",()=>res.destroy());
    res.on("close",()=>stream.destroy());
    stream.pipe(res);
  }catch{res.writeHead(404);res.end();}
  return true;
}
module.exports={serve,entry,previewAvailable,graphicsReady};

/* Server-only VorviK encounter module. Bundled in the existing allowlisted
 * gateway helper so the pinned VPS deployment controller needs no changes.
 * Entry requires explicit alpha flag; unsupported native mechanics remain gated. */
(function(){
const STORAGE=10102,LEVEL=100;
const ENTRY=[33225,33224,33223,33222].map(x=>({x,y:31671,z:13}));
const SPAWN=[33222,33221,33220,33219].map(x=>({x,y:31659,z:13}));
const MONSTERS=[[33219,31657],[33221,31657],[33223,31659],[33224,31659],[33220,31661],[33222,31661]].map(([x,y])=>({x,y,z:13}));
const CHESTS=[
 {uid:6085,x:33227,y:31656,z:13,itemId:3388,container:null,count:1},
 {uid:6086,x:33229,y:31656,z:13,itemId:3288,container:null,count:1},
 {uid:6087,x:33231,y:31656,z:13,itemId:3319,container:null,count:1},
 {uid:6088,x:33233,y:31656,z:13,itemId:3213,container:2856,count:1}
];
const positive=v=>Number.isSafeInteger(v)&&v>0;
const equal=(a,b)=>a?.x===b?.x&&a?.y===b?.y&&a?.z===b?.z;
const near=(a,b)=>a?.z===b?.z&&Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1;
const requireCondition=(v,message)=>{if(!v)throw Error(message);};
const copy=v=>JSON.parse(JSON.stringify(v));
const utcDay=now=>new Date(now).toISOString().slice(0,10);
function createAnnihilatorSession({clock=Date.now,dayKey=utcDay,adapter,store}={}){
 requireCondition(adapter&&store,"Trusted adapter and persistent store required");
 let room=null;
 // Must read the persistent lock; an in-memory flag alone cannot survive restarts.
 function start(leader,members){
  requireCondition(!room,"Sala ocupada.");
  requireCondition(adapter.ready()===true,"Mapa, colisões e combate ainda não validados.");
  const now=clock(),day=dayKey(now);
  requireCondition(typeof day==="string"&&day.length>0&&day.length<=32,"Dia inválido.");
  requireCondition(Array.isArray(members)&&members.length===4&&members.some(p=>p.id===leader.id),"Quatro jogadores são necessários.");
  requireCondition(members.every(p=>positive(p.characterId)&&positive(p.accountId)&&Number.isFinite(p.level)&&p.level>=LEVEL&&p.hp>0&&adapter.isEligible(p,leader)===true),"Personagem não elegível.");
  requireCondition(new Set(members.map(p=>p.accountId)).size===4&&new Set(members.map(p=>p.characterId)).size===4,"Jogadores duplicados.");
  const ordered=ENTRY.map(pos=>members.find(p=>equal(adapter.originalPosition(p),pos)));
  requireCondition(ordered.every(Boolean)&&new Set(ordered.map(p=>p.id)).size===4,"Ocupe as quatro posições originais.");
  requireCondition(store.dayAvailable(day)===true,"Alavanca indisponível até o próximo reset.");
  requireCondition(adapter.roomEmpty()===true,"Sala ocupada.");
  const specification={day,players:ordered.map((p,i)=>({id:p.id,characterId:p.characterId,accountId:p.accountId,destination:copy(SPAWN[i])})),monsters:MONSTERS.map((position,i)=>({key:"angry-demon-"+(i+1),name:"Angry Demon",position:copy(position),respawn:false}))};
  // Adapter contract: atomic start or throw, including durable daily lock.
  // No partial teleports, partial monster spawns, or consumption of a lock on failure.
  const result=adapter.startAtomic(copy(specification),store);
  requireCondition(result&&typeof result.sessionId==="string"&&result.sessionId.length>0&&result.sessionId.length<=100,"Sessão não confirmada.");
  room={id:result.sessionId,day,startedAt:now,players:new Map(specification.players.map(p=>[p.characterId,{...p,active:true,claimed:!!store.hasCompletion(p.characterId,STORAGE)}])),monsters:new Set(specification.monsters.map(m=>m.key)),state:"active"};
  return snapshot();
 }
 function member(p){
  const v=room?.players.get(p?.characterId);
  return v&&v.id===p.id&&v.accountId===p.accountId&&v.active?v:null;
 }
 // Called exclusively by trusted simulation, not websocket messages.
 function monsterDefeated(sessionId,key){
  if(!room||room.id!==sessionId||room.state!=="active")return false;
  return room.monsters.delete(key);
 }
 function claim(p,uid){
  requireCondition(room?.state==="active"&&member(p),"Você não está nesta sessão.");
  const v=member(p),chest=CHESTS.find(x=>x.uid===uid);
  requireCondition(chest&&adapter.inRoom(p,room.id)===true&&p.hp>0&&near(adapter.originalPosition(p),chest)&&adapter.canUseChest(p,chest)===true,"Aproxime-se do baú original.");
  requireCondition(!v.claimed&&!store.hasCompletion(p.characterId,STORAGE),"Você já resgatou sua recompensa desta quest.");
  // Original chest contract: one selection per character; no invented kill quota.
  // Adapter must atomically grant item/container, save storage 10102 and achievement.
  // Claim success may be reported only after commit.
  const receipt=store.claimAtomic({characterId:p.characterId,accountId:p.accountId,sessionId:room.id,storage:STORAGE,achievement:"Annihilator",reward:copy(chest)});
  requireCondition(receipt?.committed===true,"Não foi possível concluir o resgate.");
  v.claimed=true;
  return {reward:copy(chest),completed:true};
 }
 function leave(p,reason="exit"){
  const v=member(p);if(!v)return false;
  // Adapter must move player safely before clearing ownership. Reward completion is never removed.
  requireCondition(adapter.exit(p,room.id,reason)===true,"Saída não confirmada.");
  v.active=false;
  if([...room.players.values()].every(v=>!v.active)){adapter.close(room.id);room=null;}
  return true;
 }
 function snapshot(){return room?{id:room.id,day:room.day,state:room.state,startedAt:room.startedAt,remainingMonsters:room.monsters.size,players:[...room.players.values()].map(({characterId,active,claimed})=>({characterId,active,claimed}))}:null;}
 return {start,monsterDefeated,claim,leave,snapshot};
}

const LOOT=[{"name":"purple tome","id":2848,"chance":1180,"max":1},{"name":"gold coin","id":3031,"chance":60000,"max":100},{"name":"platinum coin","id":3035,"chance":60000,"max":6},{"name":"small emerald","id":3032,"chance":9690,"max":5},{"name":"small amethyst","id":3033,"chance":7250,"max":5},{"name":"small ruby","id":3030,"chance":7430,"max":5},{"name":"small topaz","id":9057,"chance":7470,"max":5},{"name":"red gem","id":3039,"chance":2220,"max":1},{"name":"demonic essence","id":6499,"chance":14630,"max":1},{"name":"talon","id":3034,"chance":3430,"max":1},{"name":"might ring","id":3048,"chance":1890,"max":1},{"name":"stealth ring","id":3049,"chance":2170,"max":1},{"name":"platinum amulet","id":3055,"chance":680,"max":1},{"name":"orb","id":3060,"chance":2854,"max":1},{"name":"gold ring","id":3063,"chance":1050,"max":1},{"name":"ring of healing","id":3098,"chance":1990,"max":1},{"name":"giant sword","id":3281,"chance":1980,"max":1},{"name":"ice rapier","id":3284,"chance":1550,"max":1},{"name":"golden sickle","id":3306,"chance":1440,"max":1},{"name":"fire axe","id":3320,"chance":4030,"max":1},{"name":"devil helmet","id":3356,"chance":1180,"max":1},{"name":"golden legs","id":3364,"chance":440,"max":1},{"name":"magic plate armor","id":3366,"chance":130,"max":1},{"name":"mastermind shield","id":3414,"chance":480,"max":1},{"name":"demon shield","id":3420,"chance":740,"max":1},{"name":"fire mushroom","id":3731,"chance":19660,"max":6},{"name":"demon horn","id":5954,"chance":14920,"max":1},{"name":"assassin star","id":7368,"chance":12550,"max":10},{"name":"demonrage sword","id":7382,"chance":70,"max":1},{"name":"demon trophy","id":7393,"chance":90,"max":1},{"name":"great mana potion","id":238,"chance":22220,"max":3},{"name":"ultimate health potion","id":7643,"chance":19540,"max":3},{"name":"great spirit potion","id":7642,"chance":18510,"max":3}];
const FIRE={"name":"Fire Elemental","hp":280,"xp":220,"lookType":49,"speed":95,"armor":18,"defense":15,"corpse":8136,"attacks":[{"name":"melee","interval":2000,"chance":100,"minDamage":0,"maxDamage":-100},{"name":"combat","interval":2000,"chance":20,"type":"COMBAT_FIREDAMAGE","minDamage":-45,"maxDamage":-160,"range":7,"radius":2,"target":true},{"name":"firefield","interval":2000,"chance":25,"range":7,"radius":1,"target":true}],"resistances":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":100,"LIFEDRAIN":100,"MANADRAIN":0,"DROWNDAMAGE":100,"ICEDAMAGE":-25,"HOLYDAMAGE":0,"DEATHDAMAGE":100},"source":"data-otservbr-global/monster/elementals/fire_elemental.lua"};
const AREA=[[0,0,0,0,0,0,8,0,0,0,0,0,0],[0,0,0,0,8,8,7,8,8,0,0,0,0],[0,0,0,8,7,6,6,6,7,8,0,0,0],[0,0,8,7,6,5,5,5,6,7,8,0,0],[0,8,7,6,5,4,4,4,5,6,7,8,0],[0,8,6,5,4,3,2,3,4,5,6,8,0],[8,7,6,5,4,2,1,2,4,5,6,7,8],[0,8,6,5,4,3,2,3,4,5,6,8,0],[0,8,7,6,5,4,4,4,5,6,7,8,0],[0,0,8,7,6,5,5,5,6,7,8,0,0],[0,0,0,8,7,6,6,6,7,8,0,0,0],[0,0,0,0,8,8,7,8,8,0,0,0,0],[0,0,0,0,0,0,8,0,0,0,0,0,0]],FIELD_STAGES=[{"id":2118,"duration":200000,"tick":10000,"count":7,"damage":20,"decayTo":2119},{"id":2119,"duration":148000,"tick":10000,"count":7,"damage":10,"decayTo":2120},{"id":2120,"duration":98000,"tick":0,"count":0,"damage":0,"decayTo":0}];
const ROOM="quest-annihilator",QUEUE="quest-annihilator-entry";
function createQuestRuntime(api){
 const {clock,players,mobs,types,corpses,geometry,getStore,partyOf,partyMembers,enterCity,enabled,validated,randomId}=api;
 let lifecycle=null,storeRef=null;

 // Owner-only solo trial, independent of the durable four-player quest.
 // Test completion is separately recorded; no durable official quest reward, XP or gold.
 let trial=null;
 const approach={"x":33213,"y":31671,"z":13},exitPortal={"x":33235,"y":31659,"z":13,"itemId":1949},entryPortal={"x":33211,"y":31667,"z":13,"itemId":1949};
 function soloAllowed(p){return !!p&&p.level>=1000&&api.soloAuthorized?.(p)===true;}
 function soloMapReady(){const g=geometry(),plan=g?.plan(api.reference.sourceRoom);if(!g||!plan?.coordinatesValid||plan.missingIds?.length)return false;return [ENTRY[0],SPAWN[0],...MONSTERS].every(v=>{const p=g.toLocal(v);return p&&g.walk(p.x,p.y);});}
 function soloReason(p){
 if(!p||api.soloAuthorized?.(p)!==true)return "Autorização do personagem não confirmada.";
 if(p.level<1000)return "Felipe ainda não está no nível 1000.";
 if(p.zone!=="city")return "Retorne à cidade antes de entrar.";
 if(p.hp<=0)return "Recupere a vida na cidade.";
 if(partyOf(p))return "Saia da party para iniciar o teste solo.";
 if(trial||lifecycle?.snapshot()||[...players.values()].some(q=>q.zone===ROOM||q.zone===QUEUE)||!adapter.roomEmpty())return "Sala ocupada.";
 const g=geometry();if(!g)return "Recursos gráficos do mapa indisponíveis no servidor.";
 const plan=g.plan(api.reference.sourceRoom);
 if(!plan.coordinatesValid)return "Coordenadas originais não validadas.";
 if(plan.missingIds?.length)return "Faltam atributos de colisão de "+plan.missingIds.length+" IDs.";
 const required=[approach,ENTRY[0],SPAWN[0],...MONSTERS];
 if(!required.every(v=>{const p=g.toLocal(v);return p&&g.walk(p.x,p.y);}))return "Há posições originais bloqueadas no mapa.";const entryDoors=g.doorStates().filter(d=>d.zone===QUEUE),roomDoors=g.doorStates().filter(d=>d.zone===ROOM);if(entryDoors.length!==2||roomDoors.length!==2||[...entryDoors,...roomDoors].some(d=>!d.passable))return "Atributos dos sprites das portas abertas indisponíveis.";
 return "";
 }
 function soloReady(p){return soloReason(p)==="";}
 function soloQueue(p){const reason=soloReason(p);if(reason)throw Error(reason);const local=geometry().toLocal(approach);if(api.checkpoint?.(p)!==true)throw Error("Não foi possível salvar o estado anterior ao teste.");const backup=api.clonePlayer(p);trial={owner:p.id,character:p.characterId,account:p.accountId,backup,sessionId:null,remaining:new Set(),claimed:!!api.rewardRecorded?.(p)||!!getStore()?.hasCompletion(p.characterId,STORAGE)};p.questTrial=true;reset(p,QUEUE,local);p.notice="Teste solo: toque nas portas e acione a alavanca. Portal de retorno antes das portas.";return true;}
 function soloEnter(p){return soloQueue(p);}
 function isTrial(p){return !!trial&&p?.questTrial===true&&p.id===trial.owner&&p.characterId===trial.character&&p.accountId===trial.account;}
 function soloStart(p){if(!isTrial(p)||p.zone!==QUEUE||trial.sessionId||!soloAllowed(p)||!soloMapReady()||!equal(pos(p),ENTRY[0])||!adapter.roomEmpty())throw Error("Aproxime-se da alavanca original.");const monsters=MONSTERS.map((position,i)=>({key:"angry-demon-"+(i+1),name:"Angry Demon",position:copy(position),respawn:false}));const result=adapter.startAtomic({players:[{id:p.id,characterId:p.characterId,accountId:p.accountId,destination:copy(SPAWN[0])}],monsters},{reserve(){return true;}});trial.sessionId=result.sessionId;trial.remaining=new Set(monsters.map(m=>m.key));tickDoors();p.notice="Teste solo iniciado: seis Angry Demons. Progresso temporário.";return true;}
 function soloClaim(p,uid){const chest=CHESTS.find(v=>v.uid===uid);if(!isTrial(p)||p.zone!==ROOM||!trial.sessionId||p.questSessionId!==trial.sessionId||p.hp<=0||!chest||!near(pos(p),chest))throw Error("Aproxime-se de um baú original.");if(trial.claimed||api.rewardRecorded?.(p)||getStore()?.hasCompletion(p.characterId,STORAGE))throw Error("Você já resgatou sua recompensa desta quest.");const id=chest.container||chest.itemId,sealed=!!chest.container,next={...p.loot},n=(next[id]||0)+chest.count;if(sealed&&p.questPresent||!Number.isSafeInteger(n)||n<1||!next[id]&&Object.keys(next).length>=api.trialCapacity(p))throw Error("Mochila cheia ou presente já existente.");next[id]=n;const saved=api.clonePlayer(trial.backup);if(api.commitTrialReward(p,saved,uid)!==true)throw Error("Recompensa já registrada ou falha ao salvar.");trial.backup=saved;p.loot=next;if(sealed){p.questPresent=true;trial.sealed=true;}trial.claimed=true;p.autoActionDirty=true;p.notice="Recompensa permanente recebida: "+({6085:"Demon Armor",6086:"Magic Sword",6087:"Stonecutter Axe",6088:"Present — Annihilation Bear"})[uid]+". Veja o inventário.";return true;}
 function soloOpenPresent(p){if(!isTrial(p)||p.zone!==ROOM||!trial.sealed||!p.questPresent||!(p.loot[2856]>0)||p.hp<=0)throw Error("Presente de teste indisponível.");const next={...p.loot};if(--next[2856]===0)delete next[2856];const n=(next[3213]||0)+1;if(!Number.isSafeInteger(n)||!next[3213]&&Object.keys(next).length>=api.trialCapacity(p))throw Error("Mochila cheia.");next[3213]=n;const saved=api.clonePlayer(trial.backup);if(api.commitTrialGift(p,saved)!==true)throw Error("Falha ao salvar presente.");trial.backup=saved;p.loot=next;p.questPresent=false;trial.sealed=false;p.autoActionDirty=true;p.notice="Annihilation Bear recebido no inventário de teste.";return true;}
 function usePortal(p){if(p?.zone===QUEUE&&p.hp>0){const at=pos(p);if(!near(at,entryPortal)&&!equal(at,entryPortal))throw Error("Aproxime-se do portal de retorno à cidade.");if(!isTrial(p)&&(!positive(p.characterId)||!positive(p.accountId)))throw Error("Personagem não autorizado.");if(!exit(p,"cancel"))throw Error("Não foi possível retornar à cidade.");p.notice="Retorno à cidade. Tentativa não utilizada.";p.autoActionDirty=true;return true;}if(!p||p.zone!==ROOM||p.hp<=0||!near(pos(p),exitPortal))throw Error("Aproxime-se do portal de saída.");if(isTrial(p)?!(trial.claimed||api.rewardRecorded?.(p)||getStore()?.hasCompletion(p.characterId,STORAGE)):!getStore()?.hasCompletion(p.characterId,STORAGE))throw Error("Escolha uma recompensa antes de sair pelo portal.");return exit(p,"exit");}
 function entryPortalReached(p){return p?.zone===QUEUE&&equal(pos(p),entryPortal);}
 function trialPaused(){const p=trial&&players.get(trial.owner);return !!p?.disconnectedUntil;}
 function soloExit(p,reason){if(!isTrial(p))return false;const saved=trial.backup,id=trial.sessionId;trial=null;if(id)adapter.close(id);burns.delete(p.id);contacts.delete(p.id);for(const k of Object.keys(p))delete p[k];Object.assign(p,saved);tickDoors();p.notice=reason==="death"?"Teste encerrado. Recompensa resgatada preservada.":"Retorno à cidade. Recompensa resgatada preservada.";return true;}


 // Original AreaCombat::setupArea(radius) matrix and items.xml decay chain.
 const radiusContains=(center,p,r)=>{const dx=p.x-center.x,dy=p.y-center.y,v=AREA[dy+6]?.[dx+6];return Number.isInteger(dx)&&Number.isInteger(dy)&&v>0&&v<=r;};
 const fields=new Map(),burns=new Map(),contacts=new Map();let fieldRevision=0;
 function stage(f,now){let age=now-f.at;for(const s of FIELD_STAGES){if(age<s.duration)return s;age-=s.duration;}return null;}
 function castField(m,target,a,now,ctx){
  const g=geometry();if(!g||!Number.isInteger(a.radius))return;
  for(let y=Math.max(0,target.y-6);y<Math.min(22,target.y+7);y++)for(let x=Math.max(0,target.x-6);x<=target.x+6;x++){const p={x,y},k=x+","+y;if(!radiusContains(target,p,a.radius)||!g.walk(x,y)||!ctx.line(target,p)||!ctx.line(m,p))continue;
   fields.set(k,{x,y,at:now,revision:++fieldRevision,session:m.questSessionId,owner:m.id});
  }
 }
 function fieldView(p,now){if(p.zone!==ROOM)return [];return [...fields.values()].filter(f=>f.session===p.questSessionId).map(f=>({x:f.x,y:f.y,item:stage(f,now)?.id})).filter(f=>f.item);}
 function tickFields(now,ctx){
  for(const [k,f] of fields)if(!stage(f,now))fields.delete(k);
  for(const p of players.values()){
   if(p.disconnectedUntil&&isTrial(p))continue;if(p.zone!==ROOM||!p.questSessionId||p.hp<=0){burns.delete(p.id);contacts.delete(p.id);continue;}
   const key=p.x+","+p.y,f=fields.get(key),s=f?.session===p.questSessionId?stage(f,now):null,contact=s?key+":"+f.revision:"";
   if(contacts.get(p.id)!==contact){contacts.set(p.id,contact);if(s?.damage&&s.count&&s.tick){const old=burns.get(p.id);if(!old||old.damage*old.left<s.damage*s.count)burns.set(p.id,{damage:s.damage,left:s.count,next:now+s.tick,tick:s.tick,session:p.questSessionId,owner:f.owner});}}
   const burn=burns.get(p.id);if(!burn||burn.session!==p.questSessionId)continue;
   while(burn.left>0&&now>=burn.next&&p.zone===ROOM&&p.hp>0){burn.left--;burn.next+=burn.tick;const amount=ctx.hit(p,burn.damage,now,"FIREDAMAGE");p.hp-=amount;p.lastDamage=amount;p.autoActionDirty=true;ctx.emit(ROOM,"magic",mobs.get(burn.owner)||p,p,amount,now);if(p.hp===0)ctx.death(p);}
   if(!burn.left||p.zone!==ROOM)burns.delete(p.id);
  }
 }

 function stateStore(){const store=getStore();if(!store)return null;if(store!==storeRef){if(lifecycle?.snapshot())throw Error("Quest storage changed");storeRef=store;lifecycle=createAnnihilatorSession({clock,store,adapter});}return store;}
 function ready(){return enabled()===true&&!!stateStore()&&!!geometry()?.plan(api.reference.sourceRoom).spawnTilesOpen&&validated()===true;}
 function pos(p){return p.zone===QUEUE||p.zone===ROOM?geometry()?.toOriginal(p):null;}
 function at(p,q){return equal(pos(p),q);}
 function reset(p,zone,local,sessionId=null){p.zone=zone;Object.assign(p,local,{fromX:local.x,fromY:local.y,moveAt:0,goal:null,target:null,auto:false,chase:false,walk:null,travel:false,lootGoal:null,enterAuto:false,nextMove:0,questSessionId:sessionId,familiar:null});p.questSlowUntil=0;p.questSlowAmount=0;p.staminaAt=clock();if(p.huntReport?.end===null)p.huntReport.end=clock();}
 function occupied(zone,local){return [...players.values(),...mobs.values()].some(p=>p.zone===zone&&p.hp>0&&p.x===local.x&&p.y===local.y);}
 function queue(p){if(trial)throw Error("Sala reservada para teste.");if(!ready()||p.zone!=="city"||!positive(p.characterId)||!positive(p.accountId)||p.level<LEVEL||p.hp<=0)throw Error("Quest indisponível ou requisitos não atendidos.");const local=[0,1,2,3].map(i=>geometry().toLocal({...approach,x:approach.x-i})).find(p=>p&&geometry().walk(p.x,p.y)&&!occupied(QUEUE,p));if(!local)throw Error("Entrada ocupada.");reset(p,QUEUE,local);p.notice="Abra as portas e forme a party de quatro jogadores na alavanca. Portal de retorno antes das portas.";return true;}
 

 function useDoor(p,x,y){
  if(!p||![QUEUE,ROOM].includes(p.zone)||p.hp<=0||!Number.isInteger(x)||!Number.isInteger(y)||Math.abs(p.x-x)+Math.abs(p.y-y)!==1)throw Error("Aproxime-se da porta e toque nela.");
  const g=geometry(),d=g?.doorInfo(x,y);
  if(!d||d.zone!==p.zone||!d.passable)throw Error("Porta original indisponível.");if(p.zone===ROOM&&equal(d.position,exitPortal))return usePortal(p);
  if(p.zone===ROOM){
   if(d.kind!=="ordinaryDoor")throw Error("Porta inválida nesta sala.");
   if(isTrial(p)){if(!soloAllowed(p)||!trial.sessionId||p.questSessionId!==trial.sessionId)throw Error("Teste não autorizado.");}
   else {const s=lifecycle?.snapshot();if(!p.questSessionId||!s||!s.players.some(v=>v.characterId===p.characterId&&v.active)||!adapter.inRoom(p,s.id))throw Error("Sessão da quest indisponível.");}
  }else{
   if(isTrial(p)){if(!soloAllowed(p)||trial.sessionId)throw Error("Teste não autorizado.");}else if(trial||!ready()||!positive(p.characterId)||!positive(p.accountId))throw Error("Entrada indisponível.");
   if(d.kind==="levelDoor"&&p.level<d.aid-1000)throw Error("Nível "+(d.aid-1000)+" necessário.");
  }
  if(occupied(p.zone,{x,y}))throw Error("A porta está ocupada.");
  if(!g.setDoor(x,y,true)||!g.walk(x,y))throw Error("Não foi possível abrir a porta.");
  Object.assign(p,{x,y,fromX:x,fromY:y,moveAt:0,goal:null,target:null,walk:null,travel:false,auto:false,chase:false,nextMove:clock()+200});
  p.notice=d.kind==="levelDoor"?"Porta de nível "+(d.aid-1000)+" aberta.":d.kind==="ordinaryDoor"?"Porta aberta.":"Porta da quest aberta.";return true;
 }
 function tickDoors(){const g=geometry();if(!g)return;for(const d of g.doorStates())if(d.open&&!occupied(d.zone,d))g.setDoor(d.x,d.y,false);}

 function activate(p){if(isTrial(p))return soloStart(p);if(trial)throw Error("Sala reservada para teste.");if(!ready()||p.zone!==QUEUE||partyOf(p)?.leader!==p.id||!near(pos(p),{x:33226,y:31671,z:13}))throw Error("Líder: aproxime-se da alavanca original.");lifecycle.start(p,partyMembers(p));p.notice="Annihilator iniciada.";return true;}
 function claim(p,uid){if(isTrial(p))return soloClaim(p,uid);if(!lifecycle||p.zone!==ROOM)throw Error("Nenhuma sessão ativa.");const result=lifecycle.claim(p,uid);p.notice="Recompensa recebida.";p.autoActionDirty=true;return result.completed;}
 function exit(p,reason="exit"){if(isTrial(p))return soloExit(p,reason);burns.delete(p.id);contacts.delete(p.id);if(p.zone===QUEUE){if(reason==="disconnect"){p.questSessionId=null;return true;}return enterCity(p);}if(p.zone!==ROOM||!lifecycle||!p.questSessionId)return false;return lifecycle.leave(p,reason);}
 const adapter={
  ready:()=>ready(),originalPosition:pos,isEligible:(p,leader)=>p.zone===QUEUE&&partyOf(leader)?.leader===leader.id&&partyMembers(leader).includes(p),
  roomEmpty:()=>![...players.values(),...mobs.values()].some(p=>p.zone===ROOM&&p.hp>0),
  startAtomic(spec,store){
   const g=geometry(),id=randomId(),moves=spec.players.map(v=>({p:players.get(v.id),local:g.toLocal(v.destination)})),monsters=spec.monsters.map((v,i)=>({key:v.key,local:g.toLocal(v.position),id:"m-quest-"+id+"-"+i}));const d=types["Angry Demon"];
   if(!d||moves.some(v=>!v.p||!v.local||!g.walk(v.local.x,v.local.y)||occupied(ROOM,v.local))||monsters.some(v=>!v.local||!g.walk(v.local.x,v.local.y)||occupied(ROOM,v.local)||mobs.has(v.id)))throw Error("Posições da sessão indisponíveis.");
   const now=clock(),spawned=monsters.map(v=>({id:v.id,name:"Angry Demon",zone:ROOM,...v.local,sx:v.local.x,sy:v.local.y,fromX:v.local.x,fromY:v.local.y,lookType:d.lookType,hp:d.hp,maxHp:d.hp,dir:2,deadUntil:Infinity,nextHit:now+1000,nextMove:now,moveAt:0,moveDuration:420,lastDamage:0,hitAt:0,rangedAt:[],questSessionId:id,questKey:v.key,noRespawn:true}));
   store.reserve(spec,id); // SQLite commits all memberships before touching world state.
   for(const v of moves){reset(v.p,ROOM,v.local,id);v.p.notice="Annihilator: sobreviva e alcance os baús.";}
   for(const m of spawned)mobs.set(m.id,m);
   return {sessionId:id};
  },
  inRoom:(p,id)=>p.zone===ROOM&&p.questSessionId===id,canUseChest:(p,chest)=>near(pos(p),chest),
  exit(p,id,reason){if(p.questSessionId!==id)return false;if(reason==="disconnect"){p.questSessionId=null;return true;}p.questSessionId=null;if(enterCity(p)){p.questSlowUntil=0;p.questSlowAmount=0;return true;}p.questSessionId=id;return false;},
  close(id){for(const [k,f] of fields)if(f.session===id)fields.delete(k);for(const [k,b] of burns)if(b.session===id)burns.delete(k);contacts.clear();for(const [k,m] of mobs)if(m.questSessionId===id)mobs.delete(k);for(const [k,c] of corpses)if(c.zone===ROOM)corpses.delete(k);}
 };
 function defeat(m){for(const [id,v] of mobs)if(v.summoner===m.id)mobs.delete(id);if(trial?.sessionId&&trial.sessionId===m.questSessionId)return trial.remaining.delete(m.questKey);return !!lifecycle&&lifecycle.monsterDefeated(m.questSessionId,m.questKey);}
 function status(p){const s=lifecycle?.snapshot(),v=s?.players.find(v=>v.characterId===p.characterId);const ownTrial=isTrial(p);return {enabled:ready()&&!trial,soloAuthorized:soloAllowed(p),soloReady:soloReady(p),soloReason:p.name==="Felipe"?soloReason(p):null,solo:ownTrial,active:p.zone===ROOM&&(ownTrial||!!v?.active),queued:p.zone===QUEUE,remaining:ownTrial&&trial.sessionId?trial.remaining.size:v?.active?s.remainingMonsters:null,trialClaimed:ownTrial&&trial.claimed,testReward:!!api.rewardRecorded?.(p),testCompleted:!!api.testCompleted?.(p),completed:!!getStore()?.hasCompletion(p.characterId,STORAGE)};}
 function mapFor(p){if(p.zone!==ROOM&&p.zone!==QUEUE)return null;const m=api.map;return {origin:m.origin,palette:m.palette,alphabet:m.alphabet,rows:m.rows,objects:m.objects,doors:(geometry()?.doorStates()||[]).filter(d=>d.zone===p.zone&&!(d.position.x===exitPortal.x&&d.position.y===exitPortal.y)),exitPortal:p.zone===ROOM?{...geometry().toLocal(exitPortal),itemId:exitPortal.itemId}:null,entryPortal:p.zone===QUEUE?{...geometry().toLocal(entryPortal),itemId:entryPortal.itemId}:null,leverUsed:!!(trial?.sessionId||lifecycle?.snapshot()||getStore()&&!getStore().dayAvailable(utcDay(clock()))),rewards:m.rewards,start:p.zone===QUEUE?16:0,end:p.zone===QUEUE?38:22,fields:fieldView(p,clock()),...status(p)};}
 const d=api.reference.monsterReference;types[d.name]={lookType:d.lookType,hp:d.hp,xp:d.xp,speed:d.speed,armor:d.armor,defense:d.defense,corpse:d.corpse,damage:Math.abs(d.attacks[0].maxDamage),minDamage:Math.abs(d.attacks[0].minDamage),interval:d.attacks[0].interval,runHealth:0,loot:LOOT,elements:Object.fromEntries(Object.entries(d.resistances).map(([k,v])=>[k.replace(/^COMBAT_/,""),v])),ranged:[],source:d.source};
 
 /* Quest spell execution: original radius matrix, directional beam and source spell parameters; native parity still requires playtesting. */
 function tickSpecial(m,now,ctx){
  if(!m.noRespawn||!m.hp||m.zone!==ROOM||trialPaused())return;
  const source=m.name==="Angry Demon"?api.reference.monsterReference: m.name==="Fire Elemental"?FIRE:null;if(!source)return;
  const targets=[...players.values()].filter(p=>p.zone===ROOM&&p.questSessionId===m.questSessionId&&p.hp>0),distance=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y)),target=targets.filter(p=>distance(m,p)<=7&&ctx.line(m,p)).sort((a,b)=>distance(m,a)-distance(m,b))[0];
  m.specialAt??={};const due=(key,a)=>{if(now<(m.specialAt[key]||0))return false;m.specialAt[key]=now+a.interval;return ctx.rng()*100<Math.min(100,a.chance);};
  const magnitude=a=>ctx.roll(Math.min(Math.abs(a.minDamage),Math.abs(a.maxDamage)),Math.max(Math.abs(a.minDamage),Math.abs(a.maxDamage)));
  for(const [i,a] of (source.defenses||[]).entries()){if(!due("d"+i,a))continue;if(a.type==="COMBAT_HEALING"){const amount=Math.min(m.maxHp-m.hp,magnitude(a));if(amount>0){m.hp+=amount;ctx.emit(ROOM,"heal",m,m,amount,now);}}else if(a.name==="speed"){m.questHasteUntil=now+a.duration;m.questHasteAmount=a.speedChange;}}
  if(!target)return;
  for(const [i,a] of source.attacks.entries()){
   if(a.name==="melee"||!due("a"+i,a)||target.hp<=0||target.zone!==ROOM)continue;
   if(a.range&&distance(m,target)>a.range)continue;
   if(a.name==="firefield"){castField(m,target,a,now,ctx);continue;}
   let victims;
   if(a.length){const dx=target.x-m.x,dy=target.y-m.y,sx=Math.abs(dx)>=Math.abs(dy)?Math.sign(dx):0,sy=sx?0:Math.sign(dy);if(!sx&&!sy)continue;victims=targets.filter(p=>{const x=p.x-m.x,y=p.y-m.y,forward=x*sx+y*sy;return forward>0&&forward<=a.length&&(sx?y===0:x===0)&&ctx.line(m,p);});}
   else if(a.radius){const center=a.target?target:m;victims=targets.filter(p=>radiusContains(center,p,a.radius)&&ctx.line(center,p)&&ctx.line(m,p));}
   else victims=[target];
   for(const p of victims){if(p.hp<=0||p.zone!==ROOM||p.questSessionId!==m.questSessionId||!ctx.line(m,p))continue;if(a.name==="speed"){p.questSlowUntil=now+a.duration;p.questSlowAmount=a.speedChange;ctx.emit(ROOM,"magic",m,p,0,now);}
    else if(a.type==="COMBAT_MANADRAIN"){const amount=Math.min(p.mp,Math.max(0,Math.round(magnitude(a)*ctx.resistance(p,"MANADRAIN"))));p.mp-=amount;p.autoActionDirty=true;ctx.emit(ROOM,"magic",m,p,amount,now);}
    else if(a.type?.startsWith("COMBAT_")){const amount=ctx.hit(p,magnitude(a),now,a.type.slice(7));p.hp-=amount;p.lastDamage=amount;ctx.emit(ROOM,"magic",m,p,amount,now);if(p.hp===0)ctx.death(p);}
   }
  }
  if(source.summon&&due("summon",source.summon)&&![...mobs.values()].some(v=>v.summoner===m.id&&v.hp>0)){
   const g=geometry(),spot=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:m.x+dx,y:m.y+dy})).find(p=>p.y<22&&g?.canStep(m,p)&&!occupied(ROOM,p));
   if(spot){const id="m-fire-"+m.id+"-"+now,d=types["Fire Elemental"];mobs.set(id,{id,name:"Fire Elemental",zone:ROOM,...spot,sx:spot.x,sy:spot.y,fromX:spot.x,fromY:spot.y,hp:d.hp,maxHp:d.hp,lookType:d.lookType,dir:2,nextHit:now+1000,nextMove:now,moveAt:0,moveDuration:420,hitAt:0,lastDamage:0,rangedAt:[],noRespawn:true,questSessionId:m.questSessionId,summoner:m.id});}
  }
 }

 types[FIRE.name]={...FIRE,damage:100,minDamage:0,interval:2000,runHealth:0,loot:[],elements:FIRE.resistances,ranged:[]};
 return {queue,soloQueue,soloEnter,soloOpenPresent,activate,claim,exit,defeat,status,mapFor,tickSpecial,tickFields,useDoor,tickDoors,usePortal,entryPortalReached,trialPaused};
}
module.exports.createQuestRuntime=createQuestRuntime;
})();


 // Only the authorized Felipe trial may grant one durable reward. Trial loot,
 // XP and supplies are otherwise discarded; the receipt and saved character
 // are committed together, including the one-time repair of a legacy claim.
 function createTrialRewards(db,serialize,prepareReward,prepareGift){
  db.exec("CREATE TABLE IF NOT EXISTS vorvik_trial_rewards(character_id INTEGER PRIMARY KEY REFERENCES characters(id),account_id INTEGER NOT NULL REFERENCES accounts(id),item INTEGER NOT NULL,claimed_at INTEGER NOT NULL)");
  const receipt=db.prepare("SELECT item FROM vorvik_trial_rewards WHERE character_id=? AND account_id=?"),owner=db.prepare("SELECT 1 FROM characters WHERE id=? AND account_id=? AND name='Felipe' COLLATE NOCASE"),authorized=db.prepare("SELECT 1 FROM vorvik_test_level_receipts WHERE request_id='level-test-20261230-felipe-1000' AND character_id=? AND account_id=? AND new_level=1000"),legacy=db.prepare("SELECT 1 FROM vorvik_quest_trial_complete WHERE character_id=? AND account_id=?"),complete=db.prepare("INSERT INTO vorvik_quest_trial_complete VALUES(?,?,?) ON CONFLICT(character_id) DO NOTHING"),add=db.prepare("INSERT INTO vorvik_trial_rewards VALUES(?,?,?,?)"),save=db.prepare("UPDATE characters SET state=? WHERE id=? AND account_id=?");
  function transaction(fn){db.exec("BEGIN IMMEDIATE");try{const v=fn();db.exec("COMMIT");return v;}catch(e){try{db.exec("ROLLBACK");}catch{}throw e;}}
  const valid=p=>!!p?.characterId&&!!p?.accountId&&!!owner.get(p.characterId,p.accountId)&&!!authorized.get(p.characterId,p.accountId);
  function grant(p,backup,uid,repair=false){
   const id=({6085:3388,6086:3288,6087:3319,6088:3213})[uid];
   if(!id||!valid(p)||backup?.characterId!==p.characterId||backup.accountId!==p.accountId||backup.questTrial||(!repair&&!p.questTrial)||repair&&(uid!==6086||!legacy.get(p.characterId,p.accountId)))throw Error("Recompensa de teste não autorizada.");
   return transaction(()=>{if(receipt.get(p.characterId,p.accountId)||db.prepare("SELECT 1 FROM vorvik_quest_rewards WHERE character=? AND storage=10102").get(p.characterId))return false;if(!prepareReward(backup,id,repair))throw Error("Sem espaço para guardar a recompensa.");if(save.run(JSON.stringify(serialize(backup)),p.characterId,p.accountId).changes!==1)throw Error("Falha ao salvar recompensa.");const now=Date.now();add.run(p.characterId,p.accountId,id,now);complete.run(p.characterId,p.accountId,now);return true;});
  }
  function openGift(p,backup){if(!valid(p)||receipt.get(p.characterId,p.accountId)?.item!==3213||backup.characterId!==p.characterId||backup.accountId!==p.accountId||!backup.questPresent)return false;return transaction(()=>{if(!prepareGift(backup))throw Error("Presente indisponível ou mochila cheia.");if(save.run(JSON.stringify(serialize(backup)),p.characterId,p.accountId).changes!==1)throw Error("Falha ao salvar presente.");return true;});}
  return {grant,openGift,has:p=>!!p?.characterId&&!!receipt.get(p.characterId,p.accountId),legacy:p=>valid(p)&&!!legacy.get(p.characterId,p.accountId)};
 }
 module.exports.createTrialRewards=createTrialRewards;
