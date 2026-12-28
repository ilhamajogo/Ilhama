"use strict";
// Existing paid Render service uses npm install at the repository root.
// Other Canary builds are unaffected.
const {spawnSync}=require("node:child_process");
const path=require("node:path");
if(process.env.ILHAMA_CLIENT_ORIGIN!=="https://ilhama.onrender.com"){
  console.log("Skipping paid-domain gateway build: not configured.");
  process.exit(0);
}
const cwd=path.join(__dirname,"..","tools","ilhama-gateway");
function run(args,env=process.env){
  const result=spawnSync("npm",args,{cwd,env,stdio:"inherit"});
  if(result.error)throw result.error;
  if(result.status!==0)process.exit(result.status||1);
}
run(["install","--ignore-scripts","--no-audit","--no-fund"]);
run(["run","build"]);
run(["test"],{...process.env,PUBLIC_ORIGIN:"https://ilhama-gateway-test.onrender.com"});
