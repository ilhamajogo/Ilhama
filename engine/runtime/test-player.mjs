// Integration test only: use actual Player position reports from TFS.
// Run exclusively inside the isolated smoke test with its disposable database.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile,writeFile,rename} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {createAdventureController} from '../../server/adventures.js';
import {createHotkeyEngine} from '../../server/hotkeys.js';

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
  const m=/^(busy|done) (\d+) (\d+) (\d+) (\d+) (\d+)\s*$/.exec(raw);
  assert.ok(m,'invalid combat report');
  return {status:m[1],hp:Number(m[2]),mana:Number(m[3]),xp:Number(m[4]),gold:Number(m[5]),collected:Number(m[6])};
}
async function awaitFight(){
  let report=await readFight();
  assert.equal(report.status,'busy','native combat must start');
  assert.equal(controller.tick(++time,{combatBusy:report.status==='busy'}).pending,null);
  const deadline=Date.now()+45000;
  while(Date.now()<deadline){
    if(ended)throw Error('Fixture connection ended during combat');
    report=await readFight();
    if(report.status==='done'){
      assert.ok(report.hp>0);
      assert.ok(report.xp>0);
      assert.equal(report.gold,1);
      assert.equal(report.collected,1);
      console.log('PASS: TFS native attack, XP and loot transfer',JSON.stringify(report));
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
  await checkHealing();
  for(let i=0;i<3;i++){
    state=await settle(controller.tick(++time));
    assert.equal(state.position.x,516+i);
  }
  const report=await awaitFight();
  state=await settle(controller.tick(++time,{combatBusy:report.status==="busy"}));
  assert.equal(state.position.x,519);
  state=await settle(controller.stop(++time));
  assert.equal(state.phase,'city');
  assert.deepEqual(state.position,initial.position);
  console.log('PASS: authenticated TFS Player -> transfer -> movement -> native encounter -> loot -> resume -> return.');
}finally{
  client.kill();
}
