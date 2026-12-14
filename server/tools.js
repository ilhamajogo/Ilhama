'use strict';
// Persist per-unit condition inside the existing saved skills JSON, without changing the inventory schema.
const limits=Object.freeze({axe:40,pickaxe:40,fishing_rod:35,wood_sword:40,wood_bow:40});
function sync(p){p.skills??={};const prev=p.skills.toolDurability,store={};for(const [id,max] of Object.entries(limits)){const n=Math.max(0,Math.min(999,Math.floor(Number(p.bag?.[id])||0)));if(!n)continue;const old=Array.isArray(prev?.[id])?prev[id].filter(v=>Number.isInteger(v)&&v>0&&v<=max):[];const units=old.slice(0,n);while(units.length<n)units.push(max);store[id]=units.sort((a,b)=>a-b);}p.skills.toolDurability=store;return store;}
function has(p,id){return Object.hasOwn(limits,id)&&(p.bag?.[id]||0)>0;}
function wear(p,id,cost){if(!has(p,id)||!Number.isInteger(cost)||cost<=0)return {used:false,broken:false};const store=sync(p),units=store[id];units[0]-=cost;let broken=false;if(units[0]<=0){units.shift();broken=true;if(--p.bag[id]===0){delete p.bag[id];delete store[id];if(p.equipped===id)p.equipped=null;}}return {used:true,broken,remaining:units[0]||0};}
function view(p){const store=sync(p);return Object.fromEntries(Object.entries(store).map(([id,units])=>[id,{max:limits[id],current:units[0],units:[...units]}]));}
module.exports={limits,sync,has,wear,view};