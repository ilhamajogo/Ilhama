/* Single native-density renderer. Logical world units never depend on device pixels. */
(function(root){'use strict';
const states=new WeakMap(),MAX_EDGE=4096,MAX_PIXELS=8388608;
function dimensions(w,h,cw,ch,dpr=1){
 w=Math.max(1,Math.round(w)||1);h=Math.max(1,Math.round(h)||1);
 const density=Number.isFinite(dpr)&&dpr>0?dpr:1;
 const requested=Math.max(1,density*Math.max((cw>0?cw:w)/w,(ch>0?ch:h)/h));
 const scale=Math.min(requested,MAX_EDGE/w,MAX_EDGE/h,Math.sqrt(MAX_PIXELS/(w*h)));
 const bw=Math.max(1,Math.floor(w*scale+1e-7)),bh=Math.max(1,Math.floor(h*scale+1e-7));
 return {w,h,bw,bh,sx:bw/w,sy:bh/h,limited:scale<requested-1e-8};
}
function fit(c,w,h,rect=c.getBoundingClientRect(),dpr=root.devicePixelRatio||1){
 const s=dimensions(w,h,rect.width,rect.height,dpr);
 if(c.width!==s.bw)c.width=s.bw;if(c.height!==s.bh)c.height=s.bh;
 states.set(c,s);return s;
}
function width(c){return states.get(c)?.w||c.width;}
function height(c){return states.get(c)?.h||c.height;}
function smooth(g){g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';}
function begin(g){const s=states.get(g.canvas);g.setTransform(s?.sx||1,0,0,s?.sy||1,0,0);smooth(g);return g;}
function prepare(c,w,h){fit(c,w,h);return begin(c.getContext('2d'));}
function point(c,x,y,rect=c.getBoundingClientRect()){return [x/Math.max(1,rect.width)*width(c),y/Math.max(1,rect.height)*height(c)];}
const api={dimensions,fit,width,height,smooth,begin,prepare,point,MAX_EDGE,MAX_PIXELS};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaQuality=api;
})(typeof window==='undefined'?globalThis:window);
