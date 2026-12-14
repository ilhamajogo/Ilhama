/* No separate old diagonal atlas. */
(function(root){'use strict';
const dirs=['downLeft','upLeft','upRight','downRight'],bodies=['male','female'];
function frameIndex(walking,elapsed){return walking?Math.floor(Math.max(0,Number(elapsed)||0)/115)%4:0}
function compatible(){return true}
function frameKey(body,dir,frame){return body+'-'+dir+'-'+frame}
function draw(g,player,local,dir,walking,elapsed,x,y,h){
 if(!dirs.includes(dir)||root.IlhamaMount?.active(player.id))return false;
 const source=local&&player.id===local.id?local:player,look=source.appearance||{},pack=root.IlhamaIdleV1;
 if(!pack)return false;
 return pack.draw(g,look,dir,null,x,y,h,walking?'caminhada':'parado',frameIndex(walking,elapsed))||pack.draw(g,look,dir,null,x,y,h,'parado',0);
}
const api={reference:(body,dir)=>root.IlhamaIdleV1?.frame(body,dir,null,'parado',0),load:()=>root.IlhamaIdleV1?.load(),compatible,draw,frameIndex,frameKey,dirs,bodies,ready:()=>bodies.every(b=>root.IlhamaIdleV1?.readyBody(b))};
if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaDiagonalBody=api;
})(typeof window==='undefined'?globalThis:window);
