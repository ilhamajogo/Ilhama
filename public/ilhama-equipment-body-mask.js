(function(root){'use strict';
function clean(strokes,w,h,M){return M.clean(strokes,w,h).filter(s=>s.mode==='erase'||s.mode==='restore');}
function apply(original,strokes,w,h,M){const data=new Uint8ClampedArray(original),mask=M.raster(clean(strokes,w,h,M),w,h);let count=0;for(let i=0;i<mask.length;i++)if(mask[i]===2&&data[i*4+3]){data.fill(0,i*4,i*4+4);count++;}return {data,count,mask};}
const api={clean,apply};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaEquipmentBodyMask=api;
})(typeof window==='undefined'?globalThis:window);