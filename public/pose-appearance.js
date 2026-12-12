/* Registered appearance layers for approved on-foot and mounted poses.
   Body art stays unchanged. Hair is a separate canvas from the official HQ source. */
(function(root){'use strict';
const styles=['very_short','short','medium','spiky','long'],colors=['black','brown','blond'],tones=['original','light','warm','medium','brown','deep'],directions=['down','downLeft','left','upLeft','up','upRight','right','downRight'];
const hairCache=new Map(),bodyCache=new Map(),hoodCache=new Map(),shirtCache=new Map(),anchors=new Map();
function median(a){a.sort((x,y)=>x-y);const i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;}
function headAnchor(data,w,h){
 if(!data||data.length!==w*h*4)return null;
 const rows=[];for(let y=0;y<h;y++){let lo=w,hi=-1,n=0;for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>128){lo=Math.min(lo,x);hi=Math.max(hi,x);n++;}rows.push({lo,hi,n});}
 const top=rows.findIndex(r=>r.n>=6);if(top<0)return null;
 const band=rows.slice(top,Math.min(h,top+Math.floor(h*.14))).filter(r=>r.n>=6).sort((a,b)=>b.n-a.n);
 if(band.length<5)return null;const core=band.slice(0,Math.max(3,Math.floor(band.length/4)));
 const cx=median(core.map(r=>(r.lo+r.hi)/2)),span=median(core.map(r=>r.hi-r.lo+1));
 if(span<12||span>w*.45)return null;return {cx,top,span};
}
function sourceDirection(dir){if(dir==='downLeft')return 'left';if(dir==='downRight')return 'right';if(dir==='upLeft'||dir==='upRight')return 'up';return directions.includes(dir)?dir:'down';}
function normalize(look){const style=look?.hairStyle==='bald'?'bald':styles.includes(look?.hairStyle)?look.hairStyle:'short';return {body:look?.body==='female'?'female':'male',hairStyle:style,hairColor:colors.includes(look?.hairColor)?look.hairColor:'brown',skin:tones.includes(look?.skin)?look.skin:'original'};}
function canvas(w,h){const c=root.document.createElement('canvas');c.width=w;c.height=h;return c;}
function cached(map,key,value,limit){if(map.size>=limit)map.delete(map.keys().next().value);map.set(key,value);return value;}
function skinLayer(original,key,w,h,look){
 if(look.skin==='original')return original;
 const k=key+'|'+look.skin;if(bodyCache.has(k))return bodyCache.get(k);
 const N=root.IlhamaNewCharacters;if(!N)return original;const c=canvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(original,0,0);const a=g.getImageData(0,0,w,h);N.recolorSkin(a.data,look.skin);g.putImageData(a,0,0);return cached(bodyCache,k,c,48);
}
function anchorFor(original,key,w,h){let anchor=anchors.get(key);if(!anchor){const c=canvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(original,0,0);anchor=headAnchor(g.getImageData(0,0,w,h).data,w,h);if(anchor)anchors.set(key,anchor);}return anchor;}
function hoodLayer(original,key,w,h,look,dir){
 const N=root.IlhamaNewCharacters;if(!N?.ready(look.body))return null;
 const k=[key,look.body,dir].join('|');if(hoodCache.has(k))return hoodCache.get(k);
 const anchor=anchorFor(original,key,w,h);if(!anchor)return null;const c=canvas(w,h),g=c.getContext('2d');g.imageSmoothingEnabled=false;
 const source=sourceDirection(dir),shift=dir==='upLeft'?-anchor.span*.055:dir==='upRight'?anchor.span*.055:0;
 if(!N.drawRegisteredHood(g,look,source,anchor.cx+shift,anchor.top,anchor.span))return null;return cached(hoodCache,k,c,64);
}
function hairLayer(original,key,w,h,look,dir){
 if(look.hairStyle==='bald')return null;
 const N=root.IlhamaNewCharacters;if(!N?.ready(look.body))return null;
 const k=[key,look.body,look.hairStyle,look.hairColor,dir].join('|');if(hairCache.has(k))return hairCache.get(k);
 const anchor=anchorFor(original,key,w,h);if(!anchor)return null;
 const c=canvas(w,h),g=c.getContext('2d');g.imageSmoothingEnabled=false;
 const source=sourceDirection(dir),shift=dir==='upLeft'?-anchor.span*.055:dir==='upRight'?anchor.span*.055:0;
 if(!N.drawRegisteredHair(g,look,source,anchor.cx+shift,anchor.top,anchor.span))return null;
 return cached(hairCache,k,c,64);
}
/* Derive the shoulder band and waist from the displayed rider/body, not the horse.
   The original fitted shirt supplies color and alpha. Never paint outside the body. */
function shirtFit(data,w,h){
 if(!data||data.length!==w*h*4)return null;
 const rows=[];for(let y=0;y<h;y++){let l=w,r=-1;for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>128){l=Math.min(l,x);r=Math.max(r,x);}rows.push({l,r,width:r>=l?r-l+1:0});}
 const top=rows.findIndex(r=>r.width>=6);if(top<0)return null;
 const skull=rows.slice(top,Math.min(h,top+Math.max(12,Math.round(h*.10)))).filter(r=>r.width>=6).sort((a,b)=>b.width-a.width);
 if(skull.length<5)return null;const span=median(skull.slice(0,Math.max(3,Math.floor(skull.length/3))).map(r=>r.width));
 if(span<12||span>w*.42)return null;
 const y=Math.max(0,Math.round(top+span*.84)),end=Math.min(h-1,Math.round(top+span*2.23));
 const shoulders=rows.slice(Math.min(end,y+Math.round(span*.25)),Math.min(end+1,y+Math.round(span*.70))).filter(r=>r.width>=8).sort((a,b)=>b.width-a.width);
 if(!shoulders.length||end-y<10)return null;
 const chosen=shoulders.slice(0,Math.min(5,shoulders.length)),cx=median(chosen.map(r=>(r.l+r.r)/2)),width=Math.min(w,median(chosen.map(r=>r.width)));
 const x=Math.max(0,Math.round(cx-width/2)),rw=Math.min(w-x,Math.round(width));return rw>=8?{x,y,width:rw,height:end-y+1}:null;
}
function shirtLayer(original,key,w,h,look,dir){
 const N=root.IlhamaNewCharacters;if(!N?.ready(look.body))return null;
 const k=[key,look.body,dir].join('|');if(shirtCache.has(k))return shirtCache.get(k);
 const c=canvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(original,0,0);
 const fit=shirtFit(g.getImageData(0,0,w,h).data,w,h);if(!fit)return null;
 g.clearRect(0,0,w,h);g.imageSmoothingEnabled=false;
 const frame=Number(key.split(/[-/]/).at(-1))||0;
 if(!N.drawRegisteredShirt(g,look,sourceDirection(dir),frame,fit))return null;
 g.globalCompositeOperation='destination-in';g.drawImage(original,0,0);g.globalCompositeOperation='source-over';
 return cached(shirtCache,k,c,64);
}
function shirtItem(equipment){return equipment?.shirt==='cloth_shirt'?'cloth_shirt':null;}
function headItem(equipment){return equipment?.head==='cloth_head'?'cloth_head':null;}
function compose(original,key,w,h,appearance,dir,equipment){
 const look=normalize(appearance),body=skinLayer(original,key,w,h,look),wearsHood=!!headItem(equipment),hood=wearsHood?hoodLayer(original,key,w,h,look,dir):null,hair=hood?null:hairLayer(original,key,w,h,look,dir);
 const wearsShirt=!!shirtItem(equipment),shirt=wearsShirt?shirtLayer(original,key,w,h,look,dir):null;
 return {body,hair,hood,wearsHood,shirt,wearsShirt,look};
}
const api={styles,colors,tones,directions,headAnchor,sourceDirection,normalize,headItem,shirtItem,shirtFit,compose};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaPoseAppearance=api;
})(typeof window==='undefined'?globalThis:window);
