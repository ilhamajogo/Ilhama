import test from 'node:test';
import assert from 'node:assert/strict';
import {createInventory} from '../server/inventory.js';
const catalog=[
  {id:"potion",stack:10,weight:100,slot:null,buy:5,sell:2,minLevel:1,vocations:[]},
  {id:"sword",stack:1,weight:500,slot:"weapon",buy:20,sell:10,minLevel:8,vocations:["knight"]},
  {id:"leaf",stack:10,weight:10,slot:null,sell:3,minLevel:1,vocations:[]},
  {id:"bound",stack:1,weight:1,slot:null,sell:null,minLevel:1,vocations:[]}
];
const city={phase:"city",merchantAccess:true,level:8,vocation:"knight"};
const buy=(i,id,item,quantity,unitPrice)=>i.execute(id,{type:"buy",item,quantity,unitPrice},city);
const sell=(i,id,item,quantity,unitPrice)=>i.execute(id,{type:"sell",id:item,quantity,unitPrice},city);
const give=(i,id,item,quantity)=>i.execute(id,{type:"loot",item,quantity},{phase:"hunt",rewardsAllowed:true});
test("buy and sell update same inventory and balance",()=>{
  const i=createInventory(catalog,{gold:50});buy(i,"a","potion",4,5);
  assert.equal(i.snapshot().gold,30);const id=i.snapshot().bag[0].id;
  sell(i,"b",id,2,2);assert.equal(i.snapshot().gold,34);assert.equal(i.snapshot().bag[0].quantity,2);
});
test("purchase retry does not charge or deliver twice",()=>{
  const i=createInventory(catalog,{gold:50});buy(i,"a","sword",1,20);buy(i,"a","sword",1,20);
  assert.equal(i.snapshot().gold,30);assert.equal(i.snapshot().bag.length,1);
  assert.throws(()=>buy(i,"a","potion",1,5));
});
test("failed payment or insufficient capacity leaves all state intact",()=>{
  const i=createInventory(catalog,{gold:20,capacity:150});const before=i.snapshot();
  assert.throws(()=>buy(i,"a","potion",5,5));assert.throws(()=>buy(i,"b","potion",2,5));
  assert.deepEqual(i.snapshot(),before);
});
test("merchant requires city and authorized access",()=>{
  const i=createInventory(catalog,{gold:50});const op={type:"buy",item:"potion",quantity:1,unitPrice:5};
  assert.throws(()=>i.execute("a",op,{phase:"hunt",merchantAccess:true}));
  assert.throws(()=>i.execute("b",op,{phase:"city",merchantAccess:false}));
  assert.equal(i.snapshot().gold,50);
});
test("server prices reject stale quote or manipulated price",()=>{
  const i=createInventory(catalog,{gold:50});assert.throws(()=>buy(i,"a","potion",1,1));
  give(i,"b","leaf",3);const id=i.snapshot().bag[0].id;
  assert.throws(()=>sell(i,"c",id,1,1000));assert.equal(i.snapshot().gold,50);
});
test("equipped and depot items are not sold directly",()=>{
  const i=createInventory(catalog,{gold:50});buy(i,"a","sword",1,20);
  let id=i.snapshot().bag[0].id;i.execute("b",{type:"equip",id},city);
  assert.throws(()=>sell(i,"c",id,1,10));give(i,"d","leaf",1);id=i.snapshot().bag[0].id;
  i.execute("e",{type:"transfer",from:"bag",to:"depot",id,quantity:1},city);
  assert.throws(()=>sell(i,"f",i.snapshot().depot[0].id,1,3));
});
test("catalog shows quantities and supports sell-only items",()=>{
  const i=createInventory(catalog);give(i,"a","leaf",3);give(i,"b","bound",1);
  assert.deepEqual(i.merchantCatalog().find(x=>x.id==="leaf"),{id:"leaf",buy:null,sell:3,quantity:3});
  assert.throws(()=>buy(i,"c","leaf",1,3));assert.throws(()=>sell(i,"d",i.snapshot().bag.find(x=>x.item==="bound").id,1,0));
});
test("sale retry and invalid quantity cannot create gold",()=>{
  const i=createInventory(catalog);give(i,"a","leaf",3);const id=i.snapshot().bag[0].id;
  assert.throws(()=>sell(i,"b",id,4,3));assert.throws(()=>sell(i,"c",id,-1,3));
  sell(i,"d",id,2,3);sell(i,"d",id,2,3);assert.equal(i.snapshot().gold,6);assert.equal(i.snapshot().bag[0].quantity,1);
});
