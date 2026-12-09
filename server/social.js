'use strict';
const Chat=require('./chat'),P=require('./presence');
const validId=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
const pair=(a,b)=>a<b?{a,b}:{a:b,b:a};
const pairKey=(a,b)=>[a,b].sort().join(':');
const status=(p,now=Date.now())=>p?.socket?'online':P.present(p,now)?'away':'offline';
const canMessage=(accepted,consent,blocked)=>!blocked&&(accepted||consent);
function memberView(p,now=Date.now()){if(!p||!P.present(p,now))return null;return {id:p.id,name:p.name,level:Chat.senderLevel(p),hp:Math.max(0,Math.min(100,Number(p.hp)||0)),hunger:Math.max(0,Math.min(100,Number(p.hunger)||0)),status:status(p,now)};}
const checked=r=>{if(r.error)throw Error(r.error.message);return r.data;};
function create(db,players,io){
 const invites=new Map(),consents=new Map(),groups=new Map(),membership=new Map(),rates=new Map(),evidence=new Map();
 let serial=Promise.resolve(),nextGroup=0;
 const signal=id=>{const p=players.get(id);if(p?.socket)io.to(p.socket).emit('socialChanged');};
 const notify=(id,event,data)=>{const p=players.get(id);if(p?.socket)io.to(p.socket).emit(event,data);};
 const key=(type,from,to)=>[type,from,to].join(':');
 async function blocks(id){return checked(await db.from('player_blocks').select('owner,blocked').or('owner.eq.'+id+',blocked.eq.'+id));}
 async function hidden(id){return new Set((await blocks(id)).map(b=>b.owner===id?b.blocked:b.owner));}
 async function relation(a,b){const q=pair(a,b);return checked(await db.from('player_friends').select('a,b,requester,status').eq('a',q.a).eq('b',q.b).maybeSingle());}
 async function lookup(id){return checked(await db.from('players').select('id,name').eq('id',id).maybeSingle());}
 function rate(id,op,ms){const k=id+':'+op,n=Date.now();if(n-(rates.get(k)||0)<ms)return true;rates.set(k,n);return false;}
 function leave(id){const gid=membership.get(id);if(!gid)return;membership.delete(id);const group=groups.get(gid);if(!group)return;group.delete(id);for(const member of group)signal(member);if(group.size<2){for(const member of group)membership.delete(member);groups.delete(gid);}signal(id);}
 function sweep(now=Date.now()){for(const [k,v] of invites)if(v.until<=now){invites.delete(k);signal(v.to);signal(v.from);}for(const [k,v] of consents)if(v<=now)consents.delete(k);for(const id of membership.keys())if(!P.present(players.get(id),now))leave(id);for(const [k,v] of rates)if(now-v>600000)rates.delete(k);for(const [k,v] of evidence)if(now-v.at>3600000)evidence.delete(k);}
 function groupOf(id){return groups.get(membership.get(id));}
 function partyView(id,now=Date.now()){return {members:[...(groupOf(id)||[])].map(x=>memberView(players.get(x),now)).filter(Boolean),invites:[...invites.values()].filter(v=>v.to===id&&v.type==='party'&&v.until>now).map(v=>({id:v.from,name:v.name,until:v.until}))};}
 async function list(id){const hide=await hidden(id),rows=checked(await db.from('player_friends').select('a,b,requester,status').or('a.eq.'+id+',b.eq.'+id)),bs=await blocks(id);
 const ids=[...new Set([...rows.map(v=>v.a===id?v.b:v.a),...bs.filter(v=>v.owner===id).map(v=>v.blocked)])];const names=ids.length?checked(await db.from('players').select('id,name').in('id',ids)):[],nm=new Map(names.map(v=>[v.id,v.name]));
 return {friends:rows.map(v=>{const other=v.a===id?v.b:v.a;return {id:other,name:nm.get(other)||'Personagem',relation:v.status==='accepted'?'friend':v.requester===id?'sent':'received',status:v.status==='accepted'?status(players.get(other)):'offline'};}).filter(v=>!hide.has(v.id)),blocked:bs.filter(v=>v.owner===id).map(v=>({id:v.blocked,name:nm.get(v.blocked)||'Personagem'})),invites:[...invites.values()].filter(v=>v.to===id&&!hide.has(v.from)).map(v=>({type:v.type,id:v.from,name:v.name})),conversations:[...consents].filter(([k,until])=>until>Date.now()&&k.split(':').includes(id)).map(([k])=>k.split(':').find(x=>x!==id)).filter(x=>!hide.has(x)).map(x=>({id:x,name:players.get(x)?.name||'Personagem',status:status(players.get(x))})),party:[...(groupOf(id)||[])].filter(x=>!hide.has(x)).map(x=>({id:x,name:players.get(x)?.name||'Personagem',status:status(players.get(x))}))};
 }
 async function handle(p,socketId,op,d){const id=p.id;if(p.socket!==socketId)return {error:'Sessão indisponível.'};sweep();
 if(op==='list'){if(rate(id,op,750))return {error:'Aguarde.'};return list(id);}
 if(rate(id,op,op==='message'?1500:op==='report'?4000:1000))return {error:'Aguarde um instante.'};
 if(op==='leaveParty'){leave(id);return {ok:true};}
 let to=d?.id;
 if(op==='request'&&!to){const name=typeof d?.name==='string'?d.name.trim():'';if(!name||name.length>40)return {error:'Informe o nome exato.'};const found=checked(await db.from('players').select('id').eq('name',name).limit(2));if(found.length!==1)return {error:'Personagem indisponível ou nome não exclusivo.'};to=found[0].id;}
 if(!validId(to)||to===id)return {error:'Personagem inválido.'};const q=pair(id,to),other=players.get(to),hide=await hidden(id);
 if(op==='unblock'){checked(await db.from('player_blocks').delete().eq('owner',id).eq('blocked',to));return {ok:true};}
 if(op==='block'){if(!await lookup(to))return {error:'Personagem indisponível.'};checked(await db.from('player_blocks').upsert({owner:id,blocked:to},{onConflict:'owner,blocked',ignoreDuplicates:true}));checked(await db.from('player_friends').delete().eq('a',q.a).eq('b',q.b));consents.delete(pairKey(id,to));for(const [k,v] of invites)if(pairKey(v.from,v.to)===pairKey(id,to))invites.delete(k);if(groupOf(id)?.has(to))leave(id);signal(to);return {ok:true};}
 if(op==='report'){const e=evidence.get(id+':'+to);if(!e&&!other&&!await relation(id,to))return {error:'Interação indisponível.'};checked(await db.from('player_reports').insert({reporter:id,reported:to,reason:['abuse','privacy','spam','other'].includes(d.reason)?d.reason:'other',evidence:e?.text||null}));return {ok:true};}
 if(hide.has(to))return {error:'Interação indisponível.'};
 const rel=await relation(id,to);
 if(op==='request'){if(rel||!await lookup(to))return {error:'Pedido indisponível ou já existente.'};for(const x of [id,to]){const rows=checked(await db.from('player_friends').select('a').or('a.eq.'+x+',b.eq.'+x).limit(50));if(rows.length>=50)return {error:'Limite de amizades ou pedidos atingido.'};}checked(await db.from('player_friends').insert({...q,requester:id,status:'pending'}));signal(to);return {ok:true};}
 if(op==='acceptFriend'){if(rel?.status!=='pending'||rel.requester===id)return {error:'Pedido inválido.'};checked(await db.from('player_friends').update({status:'accepted'}).eq('a',q.a).eq('b',q.b).eq('status','pending'));signal(to);return {ok:true};}
 if(op==='removeFriend'){if(!rel)return {error:'Pedido indisponível.'};checked(await db.from('player_friends').delete().eq('a',q.a).eq('b',q.b));consents.delete(pairKey(id,to));signal(to);return {ok:true};}
 if(op==='inviteDM'||op==='inviteParty'){const type=op==='inviteDM'?'dm':'party';if(!other?.socket)return {error:'Jogador offline.'};if(type==='dm'&&canMessage(rel?.status==='accepted',consents.has(pairKey(id,to)),false))return {ok:true,open:true};if(type==='party'&&(membership.has(to)||(groupOf(id)?.size||0)>=5))return {error:'Grupo indisponível ou cheio.'};if([...invites.values()].filter(v=>v.to===to||v.from===id).length>=8)return {error:'Limite de convites pendentes.'};const k=key(type,id,to);if(invites.has(k))return {error:'Convite já enviado.'};invites.set(k,{type,from:id,to,name:p.name,until:Date.now()+120000});signal(to);return {ok:true};}
 if(op==='answerInvite'){const type=d.type,k=key(type,to,id),v=invites.get(k);if(!v||!['dm','party'].includes(type))return {error:'Convite expirado.'};invites.delete(k);if(d.accept!==true){signal(to);return {ok:true};}if(!other?.socket)return {error:'Jogador offline.'};if(type==='dm'){consents.set(pairKey(id,to),Date.now()+3600000);signal(to);return {ok:true,open:true};}if(membership.has(id)||(groupOf(to)?.size||0)>=5)return {error:'Grupo indisponível ou cheio.'};let group=groupOf(to);if(group){for(const member of group)if(hide.has(member))return {error:'Grupo indisponível.'};}else{group=new Set([to]);const gid='party-'+(++nextGroup);groups.set(gid,group);membership.set(to,gid);}group.add(id);membership.set(id,membership.get(to));for(const member of group)signal(member);return {ok:true};}
 if(op==='message'){if(!canMessage(rel?.status==='accepted',consents.has(pairKey(id,to)),false))return {error:'Envie um convite de conversa primeiro.'};if(!other?.socket||p.socket!==socketId)return {error:'Jogador desconectado.'};const v=Chat.validate({channel:'local',text:d.text});if(v.error)return v;const m={from:id,to,name:p.name,level:Chat.senderLevel(p),text:v.text,at:Date.now()};evidence.set(to+':'+id,{text:v.text,at:m.at});if(evidence.size>1000)evidence.delete(evidence.keys().next().value);notify(to,'socialMessage',m);return {ok:true,message:m};}
 return {error:'Operação inválida.'};
 }
 function run(p,socketId,d){const op=d?.op;if(!['list','request','acceptFriend','removeFriend','block','unblock','report','inviteDM','inviteParty','answerInvite','message','leaveParty'].includes(op))return Promise.resolve({error:'Operação inválida.'});if(op==='list')return handle(p,socketId,op,d);const result=serial.then(()=>handle(p,socketId,op,d));serial=result.catch(()=>{});return result;}
 async function chatTargets(p,channel){const hide=await hidden(p.id),group=channel==='party'?groupOf(p.id):null;if(channel==='party'&&!group)return [];return [...players.values()].filter(v=>v.socket&&!hide.has(v.id)&&(channel==='party'?group.has(v.id):channel==='global'||Math.abs(v.x-p.x)+Math.abs(v.y-p.y)<=8));}
 function recordChat(sender,targets,text){const at=Date.now();for(const p of targets)if(p.id!==sender){evidence.set(p.id+':'+sender,{text,at});if(evidence.size>1000)evidence.delete(evidence.keys().next().value);}}
 return {run,sweep,chatTargets,recordChat,partyView};
}
module.exports={create,pair,validId,status,canMessage,memberView};