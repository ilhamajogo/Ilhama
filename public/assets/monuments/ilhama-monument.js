/* Original Ilhama monument, transparent WebP, shared by editor and playable port. */
(function(root){'use strict';
let image=null,pending=null;
function load(){if(pending)return pending;if(typeof Image==='undefined')return Promise.resolve(false);pending=new Promise(resolve=>{image=new Image();image.onload=()=>resolve(image.naturalWidth===320&&image.naturalHeight===246);image.onerror=()=>resolve(false);image.src='/assets/monuments/ilhama-monument.webp?v=1';});return pending;}
function draw(g,x,y,cell,tilt,o){if(!image?.complete||image.naturalWidth!==320||image.naturalHeight!==246)return false;const w=cell*o.w,h=cell*o.h;g.save();g.imageSmoothingEnabled=w<320;g.imageSmoothingQuality='high';g.drawImage(image,Math.round(x+cell/2-w/2),Math.round(y+cell*tilt-h),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));g.restore();return true;}
const api={load,draw,get image(){return image;}};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaMonument=api;
})(typeof window==='undefined'?globalThis:window);
