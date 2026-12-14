/* Compatibility API: exclusive approved bodies. */
(function(root){'use strict';
function pose({kind,walking=false,elapsed=0,duration=1,reduced=false}={}){const t=Math.max(0,Number(elapsed)||0);if(reduced)return {action:'idle',frame:0};if(kind==='collect')return {action:'collect',frame:Math.min(2,Math.floor(t/Math.max(1,duration)*3))};if(kind==='fish')return {action:'idle',frame:0};if(kind==='cook')return {action:'collect',frame:Math.floor(t/350)%3};if(kind==='attack')return {action:'attack',frame:Math.floor(t/150)%3};if(kind==='chop')return {action:'use',frame:Math.floor(t/150)%3};if(walking)return {action:'walk',frame:Math.floor(t/115)%4};return {action:'idle',frame:0};}

function load(){return root.IlhamaIdleV1?.load()||Promise.reject(Error('Pacote oficial indisponível'))}
function ready(body){return !!root.IlhamaIdleV1?.readyBody(body)}
function draw(g,look,dir,action,frame,x,y,h,equipment,resolve){return !!root.IlhamaNewCharacters?.draw(g,look,dir,action,frame,x,y,h,equipment,resolve)}
const api={load,draw,drawEquipped:draw,pose,ready,itemIcon:()=>null};
if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaCharacters=api;
})(typeof window==='undefined'?globalThis:window);
