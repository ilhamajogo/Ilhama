(function(root){'use strict';
const weights={session:10,map:10,terrain:25,characters:25,fauna:15,icons:10,frame:5};
function progress(done){return Object.entries(weights).reduce((total,[key,value])=>total+(done.has(key)?value:0),0);}
function ready(done){return Object.keys(weights).every(k=>done.has(k));}
function entryPercent(resource,done,verified=false){if(verified&&ready(done))return 100;if(verified)return 99;if(resource?.phase==='downloading'&&resource.total>0)return Math.min(99,Math.max(0,Math.floor(resource.loaded*100/resource.total)));return 0;}
function mapReady(meta,world,player){if(!meta||!world||!player||meta.id!==player.id||world.region!==meta.region||!Array.isArray(meta.tiles)||meta.tiles.length!==(meta.region==='porto'&&Array.isArray(meta.snapshot?.sectors)?57600:1600)||!meta.tiles.every(t=>typeof t==='string'&&t.length>0)||!['players','animals','resources','trees','buildings','drops','loot','npcs'].every(k=>Array.isArray(world[k])))return false;if(meta.region==='porto'&&!meta.snapshot)return false;return world.players.some(p=>p.id===player.id&&Number.isFinite(p.x)&&Number.isFinite(p.y));}
const api={weights,progress,ready,entryPercent,mapReady};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaLoading=api;
})(typeof window==='undefined'?globalThis:window);