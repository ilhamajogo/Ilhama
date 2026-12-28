"use strict";
const {spawnSync}=require("node:child_process");
if(!process.env.CLIENT_BUNDLE_URL&&!process.env.CLIENT_BUNDLE_SHA256){
  console.log("No client bundle configured; gateway-only build.");
}else{
  const result=spawnSync("python3",["install-client.py"],{cwd:__dirname,stdio:"inherit"});
  if(result.error)throw result.error;
  process.exitCode=result.status===0?0:1;
}
