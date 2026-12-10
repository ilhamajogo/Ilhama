/* Approved original port leader: fixed stance, three poses in four directions. */
(function(root){'use strict';
const previous=typeof module==='object'&&module.exports?require('./fish-vendor-original'):root.IlhamaNpcOriginals;
const id='npc_port_leader',dirs={down:0,up:1,right:2,left:3},ids=[...previous.ids,id],W=60,H=92;let im=null,loading=null;
function stance(now=0){const t=((now%16000)+16000)%16000;return t<3500?'idle':t<8000?'hips':t<13500?'crossed':'idle';}
function frameRect(npc,dir,pose){if(npc!==id)return previous.frameRect(npc,dir,pose);return [(dirs[dir]??0)*W,({idle:0,hips:1,crossed:2}[pose?.leaderPhase]??0)*H,W,H];}
function load(){if(loading)return loading;if(typeof Image==='undefined')return Promise.resolve(false);loading=Promise.all([previous.load(),previous.loadQualityAtlas('port-leader',W,H).then(cv=>{im=cv;return true;}).catch(e=>{console.warn(e);return false;})]);return loading;}
function draw(g,npc,dir,pose,x,y,h,options={}){if(npc!==id)return previous.draw(g,npc,dir,pose,x,y,h,options);if(!im||im.width!==W*4||im.height!==H*3)return false;const phase=options.editing||options.reduced?'idle':stance(options.now??0),r=frameRect(npc,dir,{leaderPhase:phase}),w=h*W/H;g.save();g.imageSmoothingEnabled=h<H;g.imageSmoothingQuality='high';g.drawImage(im,...r,Math.round(x-w/2),Math.round(y-h*90/H),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));g.restore();return true;}
const api={...previous,ids,frameRect,load,draw,leaderStance:stance};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaNpcOriginals=api;
})(typeof window==='undefined'?globalThis:window);
