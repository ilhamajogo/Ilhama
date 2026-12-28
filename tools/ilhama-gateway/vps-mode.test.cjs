"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {spawn}=require("node:child_process");
test("VPS stage does not direct accounts to Render or expose protected client", {timeout:10000}, async t=>{
  const child=spawn(process.execPath,["server.cjs"],{cwd:__dirname,env:{...process.env,PORT:"19091",ILHAMA_VPS_MODE:"1",PUBLIC_ORIGIN:"https://ilhama-vps.invalid",GAME_HOST:"127.0.0.1",LOGIN_HOST:"127.0.0.1",GATEWAY_TOKEN:"test-only-not-a-real-secret-123456789"},stdio:"ignore"});
  t.after(()=>child.kill());
  const base="http://127.0.0.1:19091";
  let response;
  for(let i=0;i<50;i++){
    try{response=await fetch(base+"/healthz");if(response.ok)break;}catch{}
    await new Promise(r=>setTimeout(r,100));
  }
  assert.equal(response?.status,200);
  const home=await fetch(base+"/");
  assert.match(await home.text(),/<h1>VorviK<\/h1>/);
  const registration=await fetch(base+"/register",{redirect:"manual"});
  assert.equal(registration.status,503);
  assert.equal(registration.headers.get("location"),null);
  assert.equal((await registration.json()).error,"local_registration_not_ready");
  assert.equal((await fetch(base+"/play",{redirect:"manual"})).headers.get("location"),"/access");
  assert.equal((await fetch(base+"/login",{method:"POST",body:"{}"})).status,403);
});
