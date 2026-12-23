// Integration test only: use actual Player position reports from TFS.
// Run exclusively inside the isolated smoke test with its disposable database.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile,writeFile,rename} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {createAdventureController} from '../../server/adventures.js';
import {createHotkeyEngine} from '../../server/hotkeys.js';
import {createHuntAnalyzer} from '../../server/hunt-analyzer.js';
import {createPartyRegistry} from '../../server/party.js';

const directory=resolve(process.argv[2]);
const layout=JSON.parse(await readFile(new URL('./world-layout.json',import.meta.url),'utf8'));
const controller=createAdventureController(layout,{now:0});
const client=spawn('python3',[new URL('./login_fixture.py',import.meta.url).pathname,join(directory,'key.pem')],{stdio:['ignore','ignore','inherit']});
let ended=false;
client.on('exit',()=>{ended=true;});
client.on('error',()=>{ended=true;});
let time=0;
async function dispatch(command){
  assert.ok(command);
  const {id,kind,to}=command;
  const file=join(directory,'ilhama-lab-command.txt');
  await writeFile(file+'.tmp',id+' '+kind+' '+to.x+' '+to.y+' '+to.z+'\n',{mode:0o600});
  await rename(file+'.tmp',file);
  const deadline=Date.now()+10000;
  while(Date.now()<deadline){
    if(ended)throw Error('Fixture connection ended');
    let response;
    try{response=await readFile(join(directory,'ilhama-lab-ack.txt'),'utf8');}
    catch(e){if(e.code!=='ENOENT')throw e;}
    if(response){
      const m=/^(\d+) ([01]) (\d+) (\d+) (\d+)\s*$/.exec(response);
      assert.ok(m,'invalid acknowledgement');
      if(Number(m[1])===id){
        const actual={x:Number(m[3]),y:Number(m[4]),z:Number(m[5])};
        assert.equal(m[2],'1','engine refused movement');
        assert.deepEqual(actual,to,'engine position differs');
        return actual;
      }
    }
    await sleep(50);
  }
  throw Error('No engine acknowledgement for command '+id);
}

async function readFight(){
  const raw=await readFile(join(directory,'ilhama-lab-fight.txt'),'utf8');
  const m=/^(busy|done) (\d+) (\d+) (\d+) (\d+) (\d+) (\d+) (\d+)\s*$/.exec(raw);
  assert.ok(m,'invalid combat report');
  return {status:m[1],encounter:Number(m[2]),stamina:Number(m[3]),hp:Number(m[4]),mana:Number(m[5]),xp:Number(m[6]),gold:Number(m[7]),collected:Number(m[8])};
}
async function awaitFight(encounter,analyzer){
  const deadline=Date.now()+45000;
  while(Date.now()<deadline){
    if(ended)throw Error('Fixture connection ended during combat');
    const report=await readFight();
    if(report.encounter===encounter&&report.status==='done'){
      assert.ok(report.hp>0);
      assert.equal(report.stamina,encounter===1?720:0);
      assert.equal(report.gold,encounter===1?1:0);
      assert.equal(report.collected,report.gold);
      if(encounter===1)assert.ok(report.xp>0);
      else assert.equal(report.xp,0);
      analyzer.record({id:'kill-'+encounter,at:Date.now(),type:'kill',species:'mossling',xp:report.xp,rawXp:null});
      if(report.gold)analyzer.record({id:'gold-'+encounter,at:Date.now(),type:'gold',amount:report.gold});
      console.log('PASS: engine stamina reward gate',JSON.stringify(report));
      return report;
    }
    assert.equal(controller.tick(++time,{combatBusy:true}).pending,null);
    await sleep(150);
  }
  throw Error('Native encounter did not finish');
}

async function readActionFile(file,parse){
  const deadline=Date.now()+10000;
  while(Date.now()<deadline){
    if(ended)throw Error('Fixture connection ended');
    try{
      const raw=await readFile(join(directory,file),'utf8');
      const value=parse(raw.trim());
      if(value!==null)return value;
    }catch(e){if(e.code!=='ENOENT')throw e;}
    await sleep(50);
  }
  throw Error('Missing action state or acknowledgement: '+file);
}
async function checkHealing(){
  const data=await readActionFile('ilhama-lab-action-state.txt',raw=>{
    const m=/^(\d+) (\d+) (\d+) (\d+) (\d+) (\d+)$/.exec(raw);
    return m?m.slice(1).map(Number):null;
  });
  const [hp,maxHp,mana,maxMana,level,magicLevel]=data;
  const engine=createHotkeyEngine([{
    id:'lab_heal',kind:'magic',target:'self',minLevel:8,minMagicLevel:0,
    vocations:[],mana:20,gold:0,cooldownMs:2000,group:'healing',groupCooldownMs:1000,range:0
  }],[{slot:1,actionId:'lab_heal',enabled:true,priority:1,ignore:[],
    conditions:[{field:'self.hp',op:'<=',unit:'percent',value:75}]}]);
  const state={active:true,hp,maxHp,mana,maxMana,level,magicLevel,vocation:'knight',
    gold:0,inventory:{},trapped:false,paralyzed:false,magicShield:false,enemies:[]};
  const cmd=engine.choose(state,0);
  assert.ok(cmd,'real HP and mana should trigger healing');
  assert.equal(cmd.actionId,'lab_heal');
  const file=join(directory,'ilhama-lab-action.txt');
  await writeFile(file+'.tmp',cmd.id+' heal\n',{mode:0o600});
  await rename(file+'.tmp',file);
  const ack=await readActionFile('ilhama-lab-action-ack.txt',raw=>{
    const m=/^(\d+) ([01]) (\d+) (\d+) (\d+) (\d+)$/.exec(raw);
    return m&&Number(m[1])===cmd.id?m.slice(1).map(Number):null;
  });
  const [,accepted,beforeHp,afterHp,beforeMana,afterMana]=ack;
  assert.equal(accepted,1);
  assert.equal(afterHp,Math.min(maxHp,beforeHp+30));
  assert.equal(beforeMana-afterMana,20);
  engine.settle(cmd.id,true,100);
  assert.equal(engine.choose({...state,hp:afterHp,mana:afterMana},101),null);
  console.log('PASS: hotkey selected from real player state, TFS healing and mana cost confirmed.');
}


let storageSequence=0;
async function storage(kind,accepted,bag,depot){
  const id=++storageSequence;
  const file=join(directory,'ilhama-lab-storage.txt');
  await writeFile(file+'.tmp',id+' '+kind+'\n',{mode:0o600});
  await rename(file+'.tmp',file);
  const result=await readActionFile('ilhama-lab-storage-ack.txt',raw=>{
    const m=/^(\d+) ([01]) (\d+) (\d+)$/.exec(raw);
    return m&&Number(m[1])===id?m.slice(1).map(Number):null;
  });
  assert.deepEqual(result,[id,accepted?1:0,bag,depot]);
  console.log('PASS: native storage '+kind,JSON.stringify({accepted,bag,depot}));
}


let memberClient;
async function checkNativeParty(){
  const registry=createPartyRegistry({hunts:[{id:"cavernas",minLevel:8}]});
  const a={id:"leader",level:8,vocation:"knight",available:true};
  const b={id:"member",level:8,vocation:"druid",available:true};
  const party=registry.create(a,"cavernas",0);
  const invitation=registry.invite(party.id,a.id,b,1,{allowed:true});
  registry.accept(invitation.id,b,2,{allowed:true});
  registry.ready(party.id,b.id,true,3);
  const session=registry.start(party.id,a.id,4,[a,b]);
  assert.equal(session.members.length,2);
  memberClient=spawn('python3',[new URL('./login_fixture.py',import.meta.url).pathname,join(directory,'key.pem'),'member'],{stdio:['ignore','ignore','inherit']});
  let memberEnded=false;
  memberClient.on('exit',()=>{memberEnded=true;});
  memberClient.on('error',()=>{memberEnded=true;});
  const file=join(directory,'ilhama-lab-party-start.txt');
  await writeFile(file+'.tmp','start\n',{mode:0o600});
  await rename(file+'.tmp',file);
  const deadline=Date.now()+20000;
  while(Date.now()<deadline){
    if(ended||memberEnded)throw Error('Party fixture connection ended');
    let raw;
    try{raw=await readFile(join(directory,'ilhama-lab-party-ack.txt'),'utf8');}
    catch(e){if(e.code!=='ENOENT')throw e;}
    if(raw){
      const m=/^done (\d+) (\d+) 1\s*$/.exec(raw);
      assert.ok(m,'invalid party result');
      assert.ok(Number(m[1])>0);
      assert.equal(m[1],m[2]);
      registry.finish(party.id,session.sessionId,5);
      console.log('PASS: two native players, shared XP, disband, return and save',JSON.stringify({leaderXp:Number(m[1]),memberXp:Number(m[2])}));
      return;
    }
    await sleep(100);
  }
  throw Error('Native party integration timed out');
}

async function settle(state){
  const p=state.pending;
  return controller.acknowledge(p.id,await dispatch(p),++time);
}
try{
  const initial=controller.snapshot();
  await dispatch({id:0,kind:'observe',to:initial.position});
  controller.prepare('floresta',++time);
  let state=await settle(controller.start(++time));
  assert.equal(state.phase,'hunting');
  assert.deepEqual(state.position,{x:515,y:259,z:7});
  const analyzer=createHuntAnalyzer({startMs:Date.now()});
  await checkHealing();
  for(let i=0;i<3;i++){
    state=await settle(controller.tick(++time));
    assert.equal(state.position.x,516+i);
  }
  const report=await awaitFight(1,analyzer);
  await storage('dispatch',true,0,1);
  await storage('dispatch',false,0,1);
  await storage('withdraw',false,0,1);
  for(let i=0;i<4;i++){
    state=await settle(controller.tick(++time));
    assert.equal(state.position.x,519+i);
  }
  await awaitFight(2,analyzer);
  state=await settle(controller.tick(++time));
  assert.equal(state.position.x,523);
  const totals=analyzer.finish(Date.now());
  assert.equal(totals.kills,2);
  assert.equal(totals.xp,report.xp);
  assert.equal(totals.gold,1);
  console.log("PASS: analyzer received real encounter results",JSON.stringify(totals));
  state=await settle(controller.stop(++time));
  assert.equal(state.phase,'city');
  assert.deepEqual(state.position,initial.position);
  await storage('withdraw',true,1,0);
  await storage('deposit',true,0,1);
  await checkNativeParty();
  console.log('PASS: authenticated TFS Player -> transfer -> movement -> native encounter -> loot -> resume -> return.');
}finally{
  memberClient?.kill();
  client.kill();
}
