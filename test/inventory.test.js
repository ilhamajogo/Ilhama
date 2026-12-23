import test from 'node:test';
import assert from 'node:assert/strict';
import {createInventory} from '../server/inventory.js';
const cat=[
  {
    "id": "leaf",
    "stack": 10,
    "weight": 100,
    "slot": null,
    "sell": 3,
    "minLevel": 1,
    "vocations": []
  },
  {
    "id": "stone",
    "stack": 10,
    "weight": 200,
    "slot": null,
    "sell": null,
    "minLevel": 1,
    "vocations": []
  },
  {
    "id": "sword",
    "stack": 1,
    "weight": 400,
    "slot": "weapon",
    "sell": 10,
    "minLevel": 8,
    "vocations": [
      "knight"
    ]
  },
  {
    "id": "axe",
    "stack": 1,
    "weight": 500,
    "slot": "weapon",
    "sell": 15,
    "minLevel": 8,
    "vocations": [
      "knight"
    ]
  }
];
const hunt={"phase":"hunt","rewardsAllowed":true};
const city={"phase":"city","level":8,"vocation":"knight"};
function give(i,id,item,quantity){return i.execute(id,{type:"loot",item,quantity},hunt);}
function policy(i,id,item,destination,collect=true){return i.execute(id,{type:"policy",item,destination,collect});}
test("stacking and weight limit",()=>((a)=>{const i=createInventory(cat,{bagSlots:2,capacity:1500});let r=give(i,"1","leaf",20);a(r.collected===15&&r.unclaimed===5);a(i.snapshot().bag.length===2&&i.snapshot().weight===1500);})(assert.ok));
test("no loot with zero stamina or disabled rule",()=>((a)=>{const i=createInventory(cat);a(i.execute("1",{type:"loot",item:"leaf",quantity:1},{phase:"hunt",rewardsAllowed:false}).collected===0);policy(i,"2","leaf","none",false);a(give(i,"3","leaf",2).collected===0);})(assert.ok));
test("idempotent loot and conflicting replay",()=>((a)=>{const i=createInventory(cat);give(i,"1","leaf",3);give(i,"1","leaf",3);let fail=false;try{give(i,"1","leaf",4)}catch{fail=true}a(fail&&i.snapshot().bag[0].quantity===3);})(assert.ok));
test("city depot split transfer and return",()=>((a)=>{const i=createInventory(cat);give(i,"1","leaf",8);let id=i.snapshot().bag[0].id;i.execute("2",{type:"transfer",from:"bag",to:"depot",id,quantity:3},city);let s=i.snapshot();a(s.bag[0].quantity===5&&s.depot[0].quantity===3);i.execute("3",{type:"transfer",from:"depot",to:"bag",id:s.depot[0].id,quantity:3},city);a(i.snapshot().bag[0].quantity===8&&i.snapshot().depot.length===0);})(assert.ok));
test("full destination is atomic",()=>((a)=>{const i=createInventory(cat,{depotSlots:1});give(i,"1","leaf",10);give(i,"2","stone",1);let s=i.snapshot();i.execute("3",{type:"transfer",from:"bag",to:"depot",id:s.bag[0].id,quantity:10},city);s=i.snapshot();let fail=false;try{i.execute("4",{type:"transfer",from:"bag",to:"depot",id:s.bag[0].id,quantity:1},city)}catch{fail=true}a(fail&&JSON.stringify(s)===JSON.stringify(i.snapshot()));})(assert.ok));
test("direct depot access blocked during hunt",()=>((a)=>{const i=createInventory(cat);give(i,"1","leaf",1);let fail=false;try{i.execute("2",{type:"transfer",from:"bag",to:"depot",id:i.snapshot().bag[0].id,quantity:1},hunt)}catch{fail=true}a(fail);})(assert.ok));
test("equipment swaps and requirements",()=>((a)=>{const i=createInventory(cat);give(i,"1","sword",1);give(i,"2","axe",1);let s=i.snapshot(),fail=false;try{i.execute("3",{type:"equip",id:s.bag[0].id},{phase:"city",level:7,vocation:"knight"})}catch{fail=true}a(fail);i.execute("4",{type:"equip",id:s.bag[0].id},city);i.execute("5",{type:"equip",id:s.bag[1].id},city);a(i.snapshot().equipment[0].item==="axe"&&i.snapshot().bag[0].id===s.bag[0].id&&i.snapshot().weight===900);})(assert.ok));
test("dispatch sells sends and protects equipped",()=>((a)=>{const i=createInventory(cat);give(i,"1","leaf",4);give(i,"2","stone",2);give(i,"3","sword",1);i.execute("4",{type:"equip",id:i.snapshot().bag.find(x=>x.item==="sword").id},city);policy(i,"5","leaf","sell");policy(i,"6","stone","depot");policy(i,"7","sword","sell");let r=i.execute("8",{type:"dispatch"},{phase:"hunt",premium:false,now:100});let s=i.snapshot();a(r.moved.length===2&&s.gold===12&&s.depot[0].quantity===2&&s.equipment[0].item==="sword"&&s.bag.length===0);})(assert.ok));
test("free and premium intervals",()=>((a)=>{for(const [premium,interval] of [[false,3600000],[true,1800000]]){const i=createInventory(cat);policy(i,"1","leaf","sell");give(i,"2","leaf",1);i.execute("3",{type:"dispatch"},{phase:"hunt",premium,now:100});give(i,"4","leaf",1);let fail=false;try{i.execute("5",{type:"dispatch"},{phase:"hunt",premium,now:99+interval})}catch{fail=true}a(fail);a(i.execute("6",{type:"dispatch"},{phase:"hunt",premium,now:100+interval}).moved.length===1);}})(assert.ok));
test("failed destinations retain loot and no cooldown",()=>((a)=>{const i=createInventory(cat);give(i,"1","stone",1);give(i,"2","leaf",1);policy(i,"3","stone","sell");policy(i,"4","leaf","guild");let r=i.execute("5",{type:"dispatch"},{phase:"hunt",premium:false,now:0});a(r.skipped.length===2&&r.moved.length===0&&i.snapshot().bag.length===2&&i.snapshot().lastDispatch===null);})(assert.ok));
test("dispatch replay does not sell new loot",()=>((a)=>{const i=createInventory(cat);policy(i,"1","leaf","sell");give(i,"2","leaf",1);let ctx={phase:"hunt",premium:false,now:0};i.execute("3",{type:"dispatch"},ctx);give(i,"4","leaf",1);i.execute("3",{type:"dispatch"},ctx);a(i.snapshot().gold===3&&i.snapshot().bag[0].quantity===1);})(assert.ok));
test("unequip with full bag preserves equipment",()=>((a)=>{const i=createInventory(cat,{bagSlots:1});give(i,"1","sword",1);i.execute("2",{type:"equip",id:i.snapshot().bag[0].id},city);give(i,"3","leaf",1);let s=i.snapshot(),fail=false;try{i.execute("4",{type:"unequip",id:s.equipment[0].id},city)}catch{fail=true}a(fail&&JSON.stringify(s)===JSON.stringify(i.snapshot()));})(assert.ok));
