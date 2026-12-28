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
    ["/modules/game_interface/gameinterface.lua",invalid?"unexpected":"function onGameStart()\n  show()\nend\nfunction onGameEnd()\n  hide()\nend"],
    ...["inventory/inventory","battle/battle","viplist/viplist","skills/skills"].map(n=>["/modules/game_"+n+".lua","-- fixture"])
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
  assert.match(once[1],/gameLeftPanel:hide\(\)/);
  assert.match(once[1],/pcall\(callback\)/);
  assert.match(once[1],/gameMapPanel:setDrawLights\(false\)/);
  assert.match(once[1],/gameMapPanel:setAntiAliasingMode\(0\)/);
  assert.match(once[1],/g_map.getTile\(player:getPosition\(\)\)/);
  assert.match(once[1],/setupViewMode\(1\)/);
  assert.doesNotMatch(once[1],/setupViewMode\(2\)/);
  assert.match(once[1],/gameMapPanel:breakAnchors\(\)/);
  assert.match(once[1],/gameMapPanel:fill\('parent'\)/);
  assert.match(once[1],/gameMapPanel:setZoom\(11\)/);
  assert.match(once[1],/gameBottomActionPanel:breakAnchors\(\)/);
  assert.match(once[1],/gameTopPanel:breakAnchors\(\)/);
  assert.match(once[1],/step\('viewport'/);
  assert.match(once[1],/ILHAMA-M4/);
  assert.match(once[1],/ilhamaMobileBar/);
  assert.match(once[1],/gameBottomPanel:hide\(\)/);
  f.apply();
  assert.deepEqual([...f.files.values()],once);
});
test("incompatible client is not partially modified",()=>{
  const f=fixture(true),original=[...f.files.values()];
  assert.throws(f.apply,/incompatível/);
  assert.deepEqual([...f.files.values()],original);
});
