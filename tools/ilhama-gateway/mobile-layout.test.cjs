"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const code=fs.readFileSync(path.join(__dirname,"central-assets.js"),"utf8");
function fixture(invalid=false){
  const files=new Map([
    ["/modules/game_tutorial/controller/tutorial_controller.lua","function TutorialController:show()\n  self:loadHtml('desktop')\nend\nfunction TutorialController:hide()\nend"],
    ["/modules/game_interface/gameinterface.lua",invalid?"unexpected":"function onGameStart()\n  show()\nend"]
  ]);
  const context=vm.createContext({document:{addEventListener(){}},console:{info(){}},fs:{readFile:p=>files.get(p),writeFile:(p,v)=>files.set(p,v)}});
  vm.runInContext(code,context);
  return {files,apply:()=>vm.runInContext("applyIlhamaMobileLayout(fs)",context)};
}
test("mobile layout preserves underlying game calls and applies once",()=>{
  const f=fixture();
  f.apply();
  const once=[...f.files.values()];
  assert.match(once[0],/self:confirmVocation\(\)/);
  assert.match(once[0],/self:loadHtml\('desktop'\)/);
  assert.match(once[1],/showLeftPanel', false, true/);
  f.apply();
  assert.deepEqual([...f.files.values()],once);
});
test("incompatible client is not partially modified",()=>{
  const f=fixture(true),original=[...f.files.values()];
  assert.throws(f.apply,/incompatível/);
  assert.deepEqual([...f.files.values()],original);
});
