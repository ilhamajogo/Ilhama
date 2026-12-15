/* Registered appearance layers for approved on-foot and mounted poses.
   Body art stays unchanged. Hair is a separate canvas from the official HQ source. */
(function(root){'use strict';
const styles=['very_short','short','medium','spiky','long'],colors=['black','brown','blond'],tones=['original','light','warm','medium','brown','deep'],directions=['down','downLeft','left','upLeft','up','upRight','right','downRight'];
const hairCache=new Map(),bodyCache=new Map(),anchors=new Map();
// Registration uses the exact visible frame, with a narrow upper-band fallback.
function fallbackAnchor(data,w,h){if(!data||data.length!==w*h*4)return null;const rows=[];for(let y=0;y<h;y++){let l=w,r=-1,n=0;for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>128){l=Math.min(l,x);r=Math.max(r,x);n++;}if(n>=3)rows.push({y,l,r,n});}if(rows.length<8)return null;const top=rows[0].y,band=rows.filter(r=>r.y<top+Math.max(8,Math.round((rows.at(-1).y-top)*.13)));if(band.length<3)return null;const core=band.sort((a,b)=>b.n-a.n).slice(0,Math.max(3,Math.ceil(band.length/3)));const span=median(core.map(r=>r.r-r.l+1)),cx=median(core.map(r=>(r.l+r.r)/2));if(span<6||span>w*.6)return null;return {cx,top,span};}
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
function anchorFor(original,key,w,h){let anchor=anchors.get(key);if(!anchor){const c=canvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(original,0,0);const data=g.getImageData(0,0,w,h).data;anchor=headAnchor(data,w,h)||fallbackAnchor(data,w,h);if(anchor)anchors.set(key,anchor);}return anchor;}
function hairLayer(original,key,w,h,look,dir){
 if(look.hairStyle==='bald')return null;
 const N=root.IlhamaNewCharacters;if(!N?.ready(look.body))return null;
 const k=[key,look.body,look.hairStyle,look.hairColor,dir].join('|');if(hairCache.has(k))return hairCache.get(k);
 const anchor=anchorFor(original,key,w,h);if(!anchor)return null;
 const c=canvas(w,h),g=c.getContext('2d');g.imageSmoothingEnabled=false;
 if(!N.drawRegisteredHair(g,look,dir,anchor.cx,anchor.top,anchor.span))return null;
 return cached(hairCache,k,c,64);
}
function compose(original,key,w,h,appearance,dir){const look=normalize(appearance);return {body:skinLayer(original,key,w,h,look),hair:hairLayer(original,key,w,h,look,dir),look};}
function invalidate(){hairCache.clear();bodyCache.clear();anchors.clear();}
const api={invalidate,styles,colors,tones,directions,headAnchor,fallbackAnchor,sourceDirection,normalize,compose};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaPoseAppearance=api;
})(typeof window==='undefined'?globalThis:window);
