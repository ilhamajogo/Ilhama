import test from 'node:test';
import assert from 'node:assert/strict';
import {createHotkeyEngine} from '../server/hotkeys.js';
const catalog=[
  {
    "id": "lab_heal",
    "kind": "magic",
    "target": "self",
    "minLevel": 8,
    "minMagicLevel": 1,
    "vocations": [],
    "mana": 20,
    "gold": 0,
    "cooldownMs": 2000,
    "group": "healing",
    "groupCooldownMs": 1000,
    "range": 7
  },
  {
    "id": "lab_mana",
    "kind": "item",
    "target": "self",
    "minLevel": 1,
    "minMagicLevel": 0,
    "vocations": [],
    "mana": 0,
    "gold": 5,
    "cooldownMs": 1000,
    "group": "supplies",
    "groupCooldownMs": 1000,
    "range": 7
  },
  {
    "id": "lab_area",
    "kind": "rune",
    "target": "area",
    "minLevel": 10,
    "minMagicLevel": 2,
    "vocations": [
      "sorcerer",
      "druid"
    ],
    "mana": 10,
    "gold": 0,
    "itemId": "lab_rune",
    "cooldownMs": 3000,
    "group": "attack",
    "groupCooldownMs": 1500,
    "range": 3
  },
  {
    "id": "lab_attack",
    "kind": "attack",
    "target": "target",
    "minLevel": 1,
    "minMagicLevel": 0,
    "vocations": [],
    "mana": 0,
    "gold": 0,
    "cooldownMs": 2000,
    "group": "attack",
    "groupCooldownMs": 1500,
    "range": 1
  }
];
function state(patch={}){return {active:true,hp:40,maxHp:100,mana:50,maxMana:100,level:20,magicLevel:3,vocation:"sorcerer",gold:10,inventory:{lab_rune:2},trapped:false,paralyzed:false,magicShield:false,targetId:"a",enemies:[{id:"a",species:"mossling",hp:10,maxHp:20,distance:1,visible:true,attackable:true},{id:"b",species:"stonebug",hp:20,maxHp:20,distance:2,visible:true,attackable:true}],...patch};}
function slot(n,id,conditions=[],ignore=[],extra={}){return {slot:n,actionId:id,conditions,ignore,priority:n,enabled:true,...extra};}
function cond(field,op,value,unit="percent"){return {field,op,value,unit};}
const make=slots=>createHotkeyEngine(catalog,slots);
test("healing priority and simultaneous AND conditions",()=>((make,a)=>{const e=make([slot(1,"lab_heal",[cond("self.hp","<=",50),cond("self.mana",">=",20,"number")]),slot(2,"lab_attack")]);a(e.choose(state(),0).actionId==="lab_heal");})(make,assert.ok));
test("false condition falls through",()=>((make,a)=>{const e=make([slot(1,"lab_heal",[cond("self.hp","<=",50),cond("self.mana",">=",60)]),slot(2,"lab_attack")]);a(e.choose(state(),0).actionId==="lab_attack");})(make,assert.ok));
test("area counts only eligible nonignored enemies",()=>((make,a)=>{const e=make([slot(1,"lab_area",[cond("area.count",">=",2,"number")],["stonebug"])]);a(e.choose(state(),0)===null);const e2=make([slot(1,"lab_area",[cond("area.count",">=",2,"number")])]);a(e2.choose(state(),0).eligibleTargetIds.length===2);})(make,assert.ok));
test("ignored target replaced by eligible target",()=>((make,a)=>{const e=make([slot(1,"lab_area",[],["mossling"])]);a(e.choose(state(),0).targetId==="b");})(make,assert.ok));
test("mana gold item and level checks",()=>((make,a)=>{for(const [id,patch] of [["lab_heal",{mana:19}],["lab_mana",{gold:4}],["lab_area",{inventory:{}}],["lab_area",{level:9}],["lab_area",{magicLevel:1}],["lab_area",{vocation:"knight"}]])a(make([slot(1,id)]).choose(state(patch),0)===null);})(make,assert.ok));
test("shared cooldown and duplicate action cooldown",()=>((make,a)=>{const e=make([slot(1,"lab_area"),slot(2,"lab_area"),slot(3,"lab_attack")]);const c=e.choose(state(),0);e.settle(c.id,true,10);a(e.choose(state(),1509)===null);a(e.choose(state(),1510).actionId==="lab_attack");})(make,assert.ok));
test("pending action and rejection backoff",()=>((make,a)=>{const e=make([slot(1,"lab_heal")]);const c=e.choose(state(),0);a(e.choose(state(),100)===null);e.settle(c.id,false,100);a(e.choose(state(),349)===null);a(e.choose(state(),350).actionId==="lab_heal");})(make,assert.ok));
test("success uses engine acknowledgement time",()=>((make,a)=>{const e=make([slot(1,"lab_heal")]);const c=e.choose(state(),0);e.settle(c.id,true,100);a(e.choose(state(),2099)===null);a(e.choose(state(),2100).actionId==="lab_heal");})(make,assert.ok));
test("boolean self status and target HP",()=>((make,a)=>{const e=make([slot(1,"lab_attack",[cond("self.paralyzed","=",false,"boolean"),cond("target.hp","<=",50)])]);a(e.choose(state({paralyzed:true}),0)===null);a(e.choose(state(),1).targetId==="a");})(make,assert.ok));
test("dead inactive disabled and out of range",()=>((make,a)=>{for(const p of [{active:false},{hp:0},{enemies:[]}])a(make([slot(1,"lab_attack")]).choose(state(p),0)===null);a(make([slot(1,"lab_attack",[],[],{enabled:false})]).choose(state(),0)===null);})(make,assert.ok));
test("invalid rule and stale acknowledgement",()=>((make,a)=>{let n=0;try{make([slot(1,"lab_heal",[cond("self.hp","invalid",50)])])}catch{n++}const e=make([slot(1,"lab_heal")]);const c=e.choose(state(),0);try{e.settle(c.id+1,true,1)}catch{n++}a(e.snapshot().pending.id===c.id);e.settle(c.id,true,2);try{e.settle(c.id,true,3)}catch{n++}a(n===3);})(make,assert.ok));
test("invalid duplicate enemy cannot inflate area",()=>((make,a)=>{const e=make([slot(1,"lab_area")]);const s=state();s.enemies.push(s.enemies[0]);let failed=false;try{e.choose(s,0)}catch{failed=true}a(failed);})(make,assert.ok));
test("slot ignore list does not affect other slots",()=>((make,a)=>{const e=make([slot(1,"lab_area",[cond("area.count",">=",2,"number")],["stonebug"]),slot(2,"lab_area",[cond("area.count",">=",2,"number")])]);a(e.choose(state(),0).slot===2);})(make,assert.ok));
