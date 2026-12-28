"use strict";
const {spawnSync}=require("node:child_process");
const result=spawnSync("python3",["install-client.py"],{cwd:__dirname,stdio:"inherit"});
if(result.error)throw result.error;
process.exitCode=result.status===0?0:1;
