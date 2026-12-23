// Integration test only: use actual Player position reports from TFS.
// Run exclusively inside the isolated smoke test with its disposable database.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile,writeFile,rename} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {createAdventureController} from '../../server/adventures.js';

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
  for(let i=0;i<3;i++){
    state=await settle(controller.tick(++time));
    assert.equal(state.position.x,516+i);
  }
  state=controller.tick(++time,{combatBusy:true});
  assert.equal(state.pending,null);
  state=await settle(controller.stop(++time));
  assert.equal(state.phase,'city');
  assert.deepEqual(state.position,initial.position);
  console.log('PASS: authenticated TFS Player -> transfer -> 3 actual steps -> return.');
}finally{
  client.kill();
}
