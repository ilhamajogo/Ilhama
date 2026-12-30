"use strict";
/*
 * VorviK Annihilator encounter lifecycle.
 * Source: data-otservbr-global/scripts/quests/the_annihilator/{lever,door}.lua
 *          data-otservbr-global/world/systems/chest.layer.json (storage 10102)
 * This module is server-only. It cannot teleport, spawn, grant rewards or write
 * completion independently. A trusted game adapter and durable store must do so.
 */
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
  requireCondition(ordered.every(p=>!store.hasCompletion(p.characterId,STORAGE)),"Um jogador já resgatou a recompensa.");
  requireCondition(store.dayAvailable(day)===true,"Alavanca indisponível até o próximo reset.");
  requireCondition(adapter.roomEmpty()===true,"Sala ocupada.");
  const specification={day,players:ordered.map((p,i)=>({id:p.id,characterId:p.characterId,accountId:p.accountId,destination:copy(SPAWN[i])})),monsters:MONSTERS.map((position,i)=>({key:"angry-demon-"+(i+1),name:"Angry Demon",position:copy(position),respawn:false}))};
  // Adapter contract: atomic start or throw, including durable daily lock.
  // No partial teleports, partial monster spawns, or consumption of a lock on failure.
  const result=adapter.startAtomic(copy(specification),store);
  requireCondition(result&&typeof result.sessionId==="string"&&result.sessionId.length>0&&result.sessionId.length<=100,"Sessão não confirmada.");
  room={id:result.sessionId,day,startedAt:now,players:new Map(specification.players.map(p=>[p.characterId,{...p,active:true,claimed:false}])),monsters:new Set(specification.monsters.map(m=>m.key)),state:"active"};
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
  requireCondition(!v.claimed&&!store.hasCompletion(p.characterId,STORAGE),"Recompensa já resgatada.");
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
function selfTest(){
 const assert=(x,msg)=>requireCondition(x,msg),reject=(f,msg)=>{let denied=false;try{f();}catch{denied=true;}assert(denied,msg);};
 const complete=new Set(),days=new Set(),roomMembers=new Set();let commitAllowed=true,startAllowed=true,ready=true,closeCount=0,grants=0;
 const store={hasCompletion:(id,s)=>s===STORAGE&&complete.has(id),dayAvailable:d=>!days.has(d),claimAtomic:r=>{if(!commitAllowed||complete.has(r.characterId))return {committed:false};complete.add(r.characterId);grants++;return {committed:true};}};
 const adapter={ready:()=>ready,isEligible:()=>true,originalPosition:p=>p.pos,roomEmpty:()=>roomMembers.size===0,startAtomic(spec){if(!startAllowed)throw Error("start failed");assert(!days.has(spec.day),"daily lock");days.add(spec.day);for(const p of spec.players)roomMembers.add(p.characterId);return {sessionId:"test-session"};},inRoom:p=>roomMembers.has(p.characterId),canUseChest:()=>true,exit(p){roomMembers.delete(p.characterId);return true;},close(){closeCount++;}};
 const players=ENTRY.map((pos,i)=>({id:"p"+i,characterId:i+1,accountId:i+1,level:100,hp:100,pos:copy(pos)})),leader=players[0],session=createAnnihilatorSession({clock:()=>0,adapter,store});
 ready=false;reject(()=>session.start(leader,players),"disabled map accepted");ready=true;
 reject(()=>session.start(leader,players.slice(0,3)),"three players accepted");
 reject(()=>session.start(leader,[...players.slice(0,3),{...players[3],accountId:1}]),"duplicate account accepted");
 reject(()=>session.start(leader,[...players.slice(0,3),{...players[3],level:99}]),"low level accepted");
 reject(()=>session.start(leader,[...players.slice(0,3),{...players[3],pos:copy(ENTRY[0])}]),"wrong tile accepted");
 startAllowed=false;reject(()=>session.start(leader,players),"failed start accepted");assert(!session.snapshot()&&!days.size,"failed start consumed state");startAllowed=true;
 assert(session.start(leader,players).remainingMonsters===6,"wrong spawn count");
 reject(()=>session.start(leader,players),"overlapping session accepted");
 assert(session.monsterDefeated("wrong","angry-demon-1")===false,"wrong session affected");
 assert(session.monsterDefeated("test-session","angry-demon-1")&&session.snapshot().remainingMonsters===5,"kill not counted");
 assert(!session.monsterDefeated("test-session","angry-demon-1"),"duplicate kill counted");
 reject(()=>session.claim(leader,6085),"remote chest claim accepted");leader.pos={x:33227,y:31657,z:13};
 commitAllowed=false;reject(()=>session.claim(leader,6085),"failed commit accepted");assert(!complete.size&&!session.snapshot().players[0].claimed,"failed commit marked completed");commitAllowed=true;
 assert(session.claim(leader,6085).reward.itemId===3388&&grants===1,"reward not granted");
 leader.pos={x:33229,y:31657,z:13};reject(()=>session.claim(leader,6086),"second chest accepted");
 for(const p of players)assert(session.leave(p),"exit failed");assert(!session.snapshot()&&closeCount===1,"room not released");
 const afterRestart=createAnnihilatorSession({clock:()=>0,adapter,store});const fresh=ENTRY.map((pos,i)=>({id:"q"+i,characterId:i+11,accountId:i+11,level:100,hp:100,pos:copy(pos)}));reject(()=>afterRestart.start(fresh[0],fresh),"daily reset bypass after restart");
 return "Annihilator lifecycle: all tests passed";
}
if(typeof module!=="undefined")module.exports={createAnnihilatorSession,selfTest};
if(typeof require!=="undefined"&&require.main===module)console.log(selfTest());
