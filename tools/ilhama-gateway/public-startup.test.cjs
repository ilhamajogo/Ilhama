"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),net=require("node:net"),{spawn}=require("node:child_process"),{once}=require("node:events");
test("Full public gateway starts with durable accounts and latest inventory and market client", {timeout:45000},async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"vorvik-startup-")),clientDir=path.join(root,"client"),data=path.join(root,"data");fs.mkdirSync(clientDir);fs.mkdirSync(data);
 for(const [src,dst] of [["central-assets.js","ilhama-central-assets.js"],["native-world.js","ilhama-native-world.js"]])fs.copyFileSync(path.join(__dirname,src),path.join(clientDir,dst));
 const listener=net.createServer();listener.listen(0,"127.0.0.1");await once(listener,"listening");const port=listener.address().port;await new Promise(r=>listener.close(r));
 const child=spawn(process.execPath,["server.cjs"],{cwd:__dirname,env:{...process.env,PORT:String(port),ILHAMA_VPS_MODE:"1",VORVIK_PUBLIC_ACCOUNTS:"1",PUBLIC_ORIGIN:"https://example.test",VORVIK_DATA_DIR:data,CLIENT_DIR:clientDir,GAME_HOST:"127.0.0.1",LOGIN_HOST:"127.0.0.1",GATEWAY_TOKEN:"local-smoke-test-token-not-production"},stdio:["ignore","pipe","pipe"]});
 let output="";child.stdout.on("data",b=>output+=b);child.stderr.on("data",b=>output+=b);
 t.after(async()=>{if(child.exitCode===null){const ended=once(child,"exit");child.kill();await ended;}fs.rmSync(root,{recursive:true,force:true});});
 const origin="http://127.0.0.1:"+port;let status;for(let i=0;i<120;i++){if(child.exitCode!==null)break;try{const r=await fetch(origin+"/vorvik-world/status",{signal:AbortSignal.timeout(1000)});if(r.ok){status=await r.json();break;}}catch{}await new Promise(r=>setTimeout(r,150));}
 assert.ok(status,"Gateway failed to start: "+output);assert.equal(status.persistentAccounts,true,"Durable accounts unavailable: "+output);assert.equal(status.version,"26-separated-store-market-book");assert.deepEqual(status.features,{inventoryDelete:true,valuables:true,market:true,persistentResources:true,sceneLoading:true,marketBook:true});assert.equal(status.valuables.length,3);
 const res=await fetch(origin+"/vorvik-alpha.js");assert.equal(res.status,200);const script=await res.text();assert.match(script,/storage-delete/);assert.match(script,/renderValuables/);assert.match(script,/renderMarket/);new Function(script);
 assert.ok(fs.existsSync(path.join(data,"vorvik.sqlite")));assert.doesNotMatch(output,/durable storage unavailable/i);
});
