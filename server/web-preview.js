import {createAdventureController} from './adventures.js';
import {createStamina} from './stamina.js';
import {createHuntAnalyzer} from './hunt-analyzer.js';
import {createInventory} from './inventory.js';
import {createHotkeyEngine} from './hotkeys.js';

const catalog=[
 {id:'leaf',stack:100,weight:20,slot:null,sell:3,minLevel:1,vocations:[]},
 {id:'stone',stack:100,weight:40,slot:null,sell:5,minLevel:1,vocations:[]},
 {id:'potion',stack:100,weight:10,slot:null,buy:5,sell:2,minLevel:1,vocations:[]}
];
export function createPreview(layout,{vocation='knight',now=0}={}){
 const adventure=createAdventureController(layout,{now}), stamina=createStamina({now});
 const inventory=createInventory(catalog,{gold:50,capacity:10000});
 inventory.execute('policy-leaf',{type:'policy',item:'leaf',destination:'sell',collect:true});
 inventory.execute('policy-stone',{type:'policy',item:'stone',destination:'depot',collect:true});
 let analyzer=null, hp=100,mana=100,xp=0,level=8,steps=0,seq=0,fight=null,heal=true,last=now,log=['Você chegou à cidade de Ilhama.'],hotkeys;
 function buildKeys(){
  hotkeys=createHotkeyEngine([{id:'heal',kind:'magic',target:'self',minLevel:1,minMagicLevel:0,vocations:[],mana:20,gold:0,cooldownMs:2000,group:'healing',groupCooldownMs:1000,range:0}],
  [{slot:1,actionId:'heal',enabled:heal,priority:1,ignore:[],conditions:[{field:'self.hp',op:'<=',unit:'percent',value:70}]}],{now:last});
 }
 buildKeys();
 function note(s){log=[s,...log].slice(0,8);}
 function advance(t){if(!Number.isSafeInteger(t)||t<last)throw Error('invalid clock');stamina.advance(t);last=t;}
 function settle(s,t){return s.pending?adventure.acknowledge(s.pending.id,s.pending.to,t):s;}
 function start(id,t){
  advance(t);adventure.prepare(id,t);settle(adventure.start(t),t);stamina.transition('hunt',t);
  analyzer=createHuntAnalyzer({startMs:t});steps=0;fight=null;hp=100;mana=100;note('Hunt iniciada.');
  return snapshot();
 }
 function stop(t){
  advance(t);const state=adventure.snapshot();
  if(state.phase!=='hunting')return snapshot();
  settle(adventure.stop(t),t);stamina.transition('idle',t);analyzer.finish(t);fight=null;note('Retornou à cidade.');return snapshot();
 }
 function tick(t){
  advance(t);
  if(adventure.snapshot().phase!=='hunting')return snapshot();
  const key=hotkeys.choose({active:true,hp,maxHp:100,mana,maxMana:100,level,magicLevel:0,vocation,gold:inventory.snapshot().gold,inventory:{},trapped:false,paralyzed:false,magicShield:false,enemies:[]},t);
  if(key){hp=Math.min(100,hp+30);mana-=20;hotkeys.settle(key.id,true,t);note('Cura automática: +30 HP.');}
  if(fight){
   fight.hp=Math.max(0,fight.hp-5);hp=Math.max(0,hp-3);
   analyzer.record({id:'d'+(++seq),at:t,type:'damage',direction:'dealt',source:'Ataque básico',amount:5});
   analyzer.record({id:'d'+(++seq),at:t,type:'damage',direction:'received',source:'Físico',amount:3});
   if(hp===0){adventure.death(t);stamina.transition('idle',t);analyzer.finish(t);fight=null;note('A aventura terminou. Reinicie a prévia para testar novamente.');return snapshot();}
   if(fight.hp===0){
    const ok=stamina.rewardEligibility(t).xp, reward=ok?20:0, kind=adventure.snapshot().hunt==='floresta'?'leaf':'stone';
    xp+=reward;level=8+Math.floor(xp/100);
    analyzer.record({id:'k'+(++seq),at:t,type:'kill',species:fight.name,xp:reward,rawXp:20});
    const grant=inventory.execute('l'+(++seq),{type:'loot',item:kind,quantity:1},{phase:'hunt',rewardsAllowed:ok});
    if(grant.collected)analyzer.record({id:'i'+(++seq),at:t,type:'loot',item:kind,quantity:grant.collected,unitValue:kind==='leaf'?3:5});
    note(ok?'Criatura derrotada: +20 XP.':'Criatura derrotada sem recompensas.');fight=null;
   }
  }else{
   const s=settle(adventure.tick(t),t);steps++;
   if(steps%4===0){const names={floresta:'Mossling',cavernas:'Guardião de pedra',ruinas:'Sentinela'};fight={name:names[s.hunt],hp:15,maxHp:15};note('Criatura encontrada.');}
   mana=Math.min(100,mana+2);
  }
  return snapshot();
 }
 function dispatch(t){if(adventure.snapshot().phase!=='hunting')throw Error('Despacho disponível apenas durante a hunt.');advance(t);const result=inventory.execute('send'+(++seq),{type:'dispatch'},{phase:'hunt',premium:false,now:t});note(result.moved.length?'Mensageiro entregou os itens marcados.':'Nenhum item marcado para despacho.');return snapshot();}
 function trade(kind,t){
  advance(t);const ctx={phase:adventure.snapshot().phase==='city'?'city':'hunt',merchantAccess:true};
  if(kind==='buy'){inventory.execute('trade'+(++seq),{type:'buy',item:'potion',quantity:1,unitPrice:5},ctx);note('Comprou uma poção de teste.');}
  else{const item=inventory.snapshot().bag.find(x=>x.item==='leaf'||x.item==='stone');if(!item)throw Error('Nenhum material disponível para venda.');inventory.execute('trade'+(++seq),{type:'sell',id:item.id,quantity:1,unitPrice:item.item==='leaf'?3:5},ctx);note('Material vendido.');}
  return snapshot();
 }
 function snapshot(){return {adventure:adventure.snapshot(),stamina:stamina.snapshot(),inventory:inventory.snapshot(),analyzer:analyzer?.snapshot(last,{xpToNext:100-xp%100})??null,hp,mana,xp,level,vocation,heal,fight:fight?{...fight}:null,log:[...log]};}
 return Object.freeze({start,stop,tick,dispatch,trade,snapshot,toggleHeal(){heal=!heal;buildKeys();return snapshot();}});
}
