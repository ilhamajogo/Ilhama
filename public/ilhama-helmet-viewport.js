(function(root){'use strict';
function bounds(data,w,h){let l=w,t=h,r=-1,b=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>0){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}if(r<l)throw Error('Sprite vazia');return {x:l,y:t,w:r-l+1,h:b-t+1};}
function viewport(body,helmet,p,box,zoom,full){if(full){const l=Math.min(body.x,helmet?.x??body.x),t=Math.min(body.y,helmet?.y??body.y),r=Math.max(body.x+body.w,helmet?helmet.x+helmet.w:body.x+body.w),b=Math.max(body.y+body.h,helmet?helmet.y+helmet.h:body.y+body.h),side=Math.max(r-l,b-t)*1.12;return {cx:(l+r)/2,cy:(t+b)/2,side:Math.max(36,side)};}const side=Math.max(36,Math.max(box.w,box.h)*p.scale*1.75/zoom);return {cx:p.cx,cy:p.cy,side};}
const api={bounds,viewport};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaHelmetViewport=api;
})(typeof window==='undefined'?globalThis:window);
