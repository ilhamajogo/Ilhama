 // Internal party and reward model; not connected to live TFS or browser.
export function createPartyRegistry({hunts,inviteMs=60000,bonusBps=[0,0,0,0]}={}){
 const check=(v,m)=>{if(!v)throw Error(m)};
 const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
 const key=s=>typeof s==="string"&&/^[a-zA-Z0-9_-]{1,100}$/.test(s);
 const copy=x=>JSON.parse(JSON.stringify(x));
 check(Array.isArray(hunts)&&hunts.every(h=>key(h.id)&&int(h.minLevel,1))&&new Set(hunts.map(h=>h.id)).size===hunts.length,"invalid hunts");
 check(int(inviteMs,1,3600000)&&Array.isArray(bonusBps)&&bonusBps.length===4&&bonusBps.every(n=>int(n,0,10000)),"invalid configuration");
 const catalog=new Map(hunts.map(h=>[h.id,copy(h)])), bonuses=[...bonusBps];
 const parties=new Map(),membership=new Map(),invites=new Map(),rewards=new Map();
 let last=0,seq=0;
 function clock(t){check(int(t,last,Number.MAX_SAFE_INTEGER-3600000),"invalid clock");last=t;}
 function person(p){check(p&&key(p.id)&&key(p.vocation)&&int(p.level,1,1000000)&&typeof p.available==="boolean","invalid character");return {id:p.id,vocation:p.vocation,level:p.level,available:p.available};}
 function party(id){const p=parties.get(id);check(p,"unknown party");return p;}
 function member(p,id){check(p.members.some(m=>m.id===id),"not a member");}
 function preparing(p){check(p.phase==="preparing","party already hunting");}
 function leader(p,id){check(p.leader===id,"leader required");}
 function view(id){return copy(party(id));}
 function clearInvites(id){for(const [k,v] of invites)if(v.partyId===id)invites.delete(k);}
 function resetReady(p){for(const m of p.members)m.ready=m.id===p.leader;}
 function create(actor,huntId,t,{visibility="private"}={}){
  clock(t);const a=person(actor),h=catalog.get(huntId);
  check(a.available&&!membership.has(a.id)&&h&&a.level>=h.minLevel&&["private","public"].includes(visibility),"cannot create party");
  const id="party-"+(++seq);
  const p={id,leader:a.id,huntId,visibility,phase:"preparing",members:[{...a,ready:true}],sessionId:null};
  parties.set(id,p);membership.set(a.id,id);return view(id);
 }
 function invite(id,actor,target,t,{allowed=false}={}){
  clock(t);const p=party(id);preparing(p);leader(p,actor);
  const a=person(target);
  check(allowed===true&&a.available&&!membership.has(a.id)&&p.members.length<4&&a.level>=catalog.get(p.huntId).minLevel,"invite denied");
  for(const [k,v] of invites)if(v.expiresAt<=t)invites.delete(k);
  const previous=[...invites.values()].find(v=>v.partyId===id&&v.target===a.id);
  if(previous)return copy(previous);
  check([...invites.values()].filter(v=>v.partyId===id).length<12,"too many invitations");
  const v={id:"invite-"+(++seq),partyId:id,target:a.id,expiresAt:t+inviteMs};
  invites.set(v.id,v);return copy(v);
 }
 function join(p,actor){
  preparing(p);const a=person(actor);
  check(a.available&&!membership.has(a.id)&&p.members.length<4&&a.level>=catalog.get(p.huntId).minLevel,"cannot join");
  p.members.push({...a,ready:false});membership.set(a.id,p.id);resetReady(p);
  for(const [k,v] of invites)if(v.target===a.id)invites.delete(k);
  return view(p.id);
 }
 function accept(inviteId,actor,t,{allowed=false}={}){
  clock(t);const v=invites.get(inviteId);
  check(v&&v.target===actor?.id&&t<v.expiresAt&&allowed===true,"invalid invitation");
  return join(party(v.partyId),actor);
 }
 function decline(inviteId,actor,t){clock(t);const v=invites.get(inviteId);check(v&&v.target===actor,"invalid invitation");invites.delete(inviteId);}
 function joinPublic(id,actor,t,{allowed=false}={}){clock(t);const p=party(id);check(p.visibility==="public"&&allowed===true,"private or restricted party");return join(p,actor);}
 function ready(id,actor,value,t){clock(t);const p=party(id);preparing(p);member(p,actor);check(typeof value==="boolean","invalid ready");p.members.find(m=>m.id===actor).ready=value;return view(id);}
 function start(id,actor,t,current){
  clock(t);const p=party(id);preparing(p);leader(p,actor);
  check(Array.isArray(current)&&current.length===p.members.length&&p.members.every(m=>m.ready),"members not ready");
  const currentMap=new Map(current.map(a=>{const q=person(a);return[q.id,q]}));
  check(currentMap.size===p.members.length&&p.members.every(m=>currentMap.get(m.id)?.available&&currentMap.get(m.id).level>=catalog.get(p.huntId).minLevel),"member unavailable");
  p.members=p.members.map(m=>({...currentMap.get(m.id),ready:true}));p.phase="hunting";p.sessionId="hunt-"+(++seq);clearInvites(id);return view(id);
 }
 function leave(id,actor,t){clock(t);const p=party(id);preparing(p);member(p,actor);p.members=p.members.filter(m=>m.id!==actor);membership.delete(actor);
  if(!p.members.length){parties.delete(id);clearInvites(id);return null;}
  if(p.leader===actor){p.leader=p.members[0].id;clearInvites(id);}resetReady(p);return view(id);
 }
 function finish(id,sessionId,t){clock(t);const p=party(id);check(p.phase==="hunting"&&p.sessionId===sessionId,"invalid session");p.phase="preparing";p.sessionId=null;resetReady(p);return view(id);}
 function resolveKill(id,event,draw){
  const p=party(id);
  check(event&&key(event.id)&&key(event.sessionId)&&int(event.baseXp,0,1000000000)&&Array.isArray(event.members)&&Array.isArray(event.loot)&&event.loot.length<=100,"invalid kill");
  const members=event.members.map(m=>{check(m&&key(m.id)&&int(m.level,1,1000000)&&["participated","present","rewardsAllowed"].every(k=>typeof m[k]==="boolean"),"invalid member state");return {id:m.id,level:m.level,participated:m.participated,present:m.present,rewardsAllowed:m.rewardsAllowed};}).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const loot=event.loot.map(x=>{check(x&&key(x.item)&&int(x.quantity,1,100000)&&int(x.chanceBps,0,10000),"invalid loot entry");return {item:x.item,quantity:x.quantity,chanceBps:x.chanceBps};});
  check(new Set(loot.map(x=>x.item)).size===loot.length,"duplicate loot entry");
  const replayKey=JSON.stringify([id,event.sessionId,event.id]),signature=JSON.stringify({baseXp:event.baseXp,members,loot});
  if(rewards.has(replayKey)){const old=rewards.get(replayKey);check(old.signature===signature,"conflicting kill replay");return copy(old.result);}
  check(p.phase==="hunting"&&p.sessionId===event.sessionId&&typeof draw==="function","invalid session or random source");
  check(members.length===p.members.length&&new Set(members.map(m=>m.id)).size===members.length&&members.every(m=>p.members.some(x=>x.id===m.id)),"invalid party roster");
  const active=members.filter(m=>m.present&&m.participated);
  const levels=active.map(m=>m.level);
  const shareAllowed=active.length>0&&Math.min(...levels)*3>=Math.max(...levels)*2;
  const eligible=active.filter(m=>m.rewardsAllowed);
  const vocations=new Set(eligible.map(m=>p.members.find(x=>x.id===m.id).vocation)).size;
  const bonus=shareAllowed&&vocations?bonuses[vocations-1]:0;
  const pool=shareAllowed?Math.floor(event.baseXp*(10000+bonus)/10000):0;
  // Round down equally. Ineligible shares are not redistributed.
  const each=shareAllowed?Math.floor(pool/active.length):0;
  const grants=members.map(m=>{
   const ok=m.present&&m.participated&&m.rewardsAllowed;
   const items=[];
   if(ok)for(const entry of loot){
    const roll=draw();check(int(roll,0,9999),"invalid random result");
    if(roll<entry.chanceBps)items.push({item:entry.item,quantity:entry.quantity});
   }
   return {characterId:m.id,xp:ok?each:0,loot:items};
  });
  const result={sessionId:event.sessionId,killId:event.id,shareAllowed,bonusBps:bonus,xpPool:pool,grants};
  rewards.set(replayKey,{signature,result:copy(result)});return copy(result);
 }
 return Object.freeze({create,invite,accept,decline,joinPublic,ready,start,leave,finish,view,resolveKill});
}
