"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const http=require("node:http");
const net=require("node:net");
const {spawn}=require("node:child_process");
const {once}=require("node:events");
const {WebSocket}=require("ws");
const token="local-integration-test-token-not-a-production-secret";
const auth={Authorization:"Bearer "+token};
test("gateway readiness, access control, HTTP and binary relay", {timeout:15000},async t=>{
  const login=http.createServer((req,res)=>{
    assert.equal(req.url,"/login");
    req.pipe(res);
  });
  const game=net.createServer(socket=>socket.pipe(socket));
  login.listen(8088,"127.0.0.1");game.listen(7172,"127.0.0.1");
  await Promise.all([once(login,"listening"),once(game,"listening")]);
  const child=spawn(process.execPath,["server.cjs"],{cwd:__dirname,env:{...process.env,PORT:"19090",GAME_HOST:"127.0.0.1",LOGIN_HOST:"127.0.0.1",GATEWAY_TOKEN:token},stdio:"inherit"});
  t.after(()=>{child.kill();login.close();game.close();});
  const base="http://127.0.0.1:19090";
  let response;
  for(let i=0;i<50;i++){
    try{response=await fetch(base+"/readyz");if(response.ok)break;}catch{}
    await new Promise(r=>setTimeout(r,100));
  }
  assert.equal(response?.status,200);
  assert.deepEqual(await response.json(),{gateway:true,game:true,login:true,protectedAccessConfigured:true});
  assert.equal((await fetch(base+"/login",{method:"POST",body:"{}"})).status,403);
  response=await fetch(base+"/login",{method:"POST",body:'{"mock":true}',headers:auth});
  assert.equal(response.status,200);
  assert.equal(await response.text(),'{"mock":true}');
  assert.equal((await fetch(base+"/unknown")).status,404);
  const unauthorized=new WebSocket("ws://127.0.0.1:19090/game");
  const denied=await once(unauthorized,"error");
  assert.match(denied[0].message,/403/);
  const ws=new WebSocket("ws://127.0.0.1:19090/game",{headers:auth});
  t.after(()=>ws.terminate());
  await once(ws,"open");
  const payload=Buffer.from([0,1,2,127,255]);
  const echoed=once(ws,"message");
  ws.send(payload);
  const [data,binary]=await echoed;
  assert.equal(binary,true);
  assert.deepEqual(data,payload);
  ws.close();
  await once(ws,"close");
});
