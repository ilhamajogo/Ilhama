/* Registered appearance layers for approved on-foot and mounted poses.
   Body art stays unchanged. Hair is a separate canvas from the official HQ source. */
(function(root){'use strict';
const styles=['very_short','short','medium','spiky','long'],colors=['black','brown','blond'],tones=['original','light','warm','medium','brown','deep'],directions=['down','downLeft','left','upLeft','up','upRight','right','downRight'];
const hairCache=new Map(),bodyCache=new Map(),hoodCache=new Map(),shirtCache=new Map(),pantsCache=new Map(),bootsCache=new Map(),bagCache=new Map(),anchors=new Map();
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
 if(!N.drawRegisteredShirtV2(g,look,key,original,w,h)&&!N.drawRegisteredShirt(g,look,sourceDirection(dir),frame,fit))return null;
 g.globalCompositeOperation='destination-in';g.drawImage(original,0,0);g.globalCompositeOperation='source-over';
 return cached(shirtCache,k,c,64);
}
/* Target geometry is measured from each displayed pose. Search for the
   original shorts around the expected waist, then follow connected alpha runs
   downward. Never invent a second leg or paint a gap. */
function pantsFit(data,w,h,mounted=false){
 if(!data||data.length!==w*h*4)return null;
 const anchor=headAnchor(data,w,h);if(!anchor)return null;
 const span=anchor.span,rows=[];
 for(let y=0;y<h;y++){const runs=[];for(let x=0;x<w;){if(data[(y*w+x)*4+3]<128){x++;continue;}const l=x;while(x<w&&data[(y*w+x)*4+3]>=128)x++;if(x-l>=3)runs.push([l,x-1]);}rows.push(runs);}
 let last=h-1;while(last>anchor.top&&!rows[last].length)last--;
 const height=last-anchor.top+1,expected=anchor.top+height*(mounted?.54:.49);
 const low=Math.max(anchor.top+Math.round(span*1.45),Math.round(expected-span*.32)),high=Math.min(last-12,Math.round(expected+span*.34));
 function darkBand(y){let l=w,r=-1,n=0;for(const [u,v] of rows[y])for(let x=Math.max(u+1,Math.floor(anchor.cx-span*1.18));x<=Math.min(v-1,Math.ceil(anchor.cx+span*1.18));x++){if(x<0||x>=w)continue;const k=(y*w+x)*4,R=data[k],G=data[k+1],B=data[k+2];if(R>=35&&R<=146&&R-G>=9&&R-G<=57&&G>=B-3&&G-B<=39){l=Math.min(l,x);r=Math.max(r,x);n++;}}return n>=Math.max(5,Math.round(span*.22))?{l,r,n}:null;}
 let top=Math.max(0,Math.round(expected)),hip=null;
 for(let y=low;y<=high-2;y++){const b=darkBand(y);if(b&&darkBand(y+1)&&darkBand(y+2)){top=y;hip=b;break;}}
 if(!hip){const candidate=rows[top].slice().sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]))[0];if(!candidate)return null;hip={l:candidate[0],r:candidate[1]};}
 const bottom=Math.min(last,Math.max(top+10,last-Math.max(4,Math.round(span*.18))));
 if(bottom<=top||hip.r-hip.l<4)return null;
 let prev=[[hip.l,hip.r]],selected=[];
 for(let y=top;y<=bottom;y++){
  const near=rows[y].filter(([l,r])=>r-l+1>=Math.max(3,Math.round(span*.065))&&prev.some(([u,v])=>l<=v+2&&r>=u-2));
  let runs=near;
  // Preserve hanging hands and reins by restricting the upper hip to shorts.
  if(y<top+Math.max(3,Math.round(span*.15))){const b=darkBand(y)||hip,pad=Math.max(1,Math.round(span*.075));runs=near.map(([l,r])=>[Math.max(l,b.l-pad),Math.min(r,b.r+pad)]).filter(([l,r])=>r>=l+2);}
  if(!runs.length){if(y>top+span*.4)break;continue;}
  selected.push({y,runs});prev=runs;
 }
 if(selected.length<Math.max(9,Math.round(span*.6)))return null;
 return {w,h,top:selected[0].y,bottom:selected[selected.length-1].y,rows:selected};
}
function pantsItem(equipment){return equipment?.pants==='cloth_pants'?'cloth_pants':null;}
function pantsLayer(original,key,w,h,look,dir){
 const N=root.IlhamaNewCharacters;if(!N?.ready(look.body))return null;
 const k=[key,look.body,dir].join('|');if(pantsCache.has(k))return pantsCache.get(k);
 const c=canvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(original,0,0);
 const fit=pantsFit(g.getImageData(0,0,w,h).data,w,h,key.startsWith('mount/'));if(!fit)return null;
 g.clearRect(0,0,w,h);const frame=Number(key.split(/[-/]/).at(-1))||0;
 if(!N.drawRegisteredPants(g,look,sourceDirection(dir),frame,fit))return null;
 g.globalCompositeOperation='destination-in';g.drawImage(original,0,0);g.globalCompositeOperation='source-over';
 return cached(pantsCache,k,c,64);
}
/* Locate visible feet by connected components in the lower body band.
   Each component gets its own cuff height; absent legs remain absent. */
function bootsFit(data,w,h,mounted=false){
 if(!data||data.length!==w*h*4)return null;
 const anchor=headAnchor(data,w,h);if(!anchor)return null;
 const span=anchor.span;let last=-1;for(let y=h-1;y>anchor.top&&last<0;y--){let count=0;for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>=128)count++;if(count>=4)last=y;}
 if(last<0)return null;
 const height=last-anchor.top+1,band=Math.max(Math.round(span*1.20),Math.round(height*(mounted?.32:.26)));
 const start=Math.max(anchor.top+Math.round(height*.58),last-band),seen=new Uint8Array(w*h),parts=[];
 const allowed=i=>i>=start*w&&i<w*(last+1)&&data[i*4+3]>=128;
 for(let i=start*w;i<w*(last+1);i++){if(seen[i]||!allowed(i))continue;const q=[i];seen[i]=1;let bottom=0,top=h;
  for(let j=0;j<q.length;j++){const z=q[j],x=z%w,y=Math.floor(z/w);bottom=Math.max(bottom,y);top=Math.min(top,y);for(const k of [x>0?z-1:-1,x<w-1?z+1:-1,z-w,z+w])if(k>=0&&!seen[k]&&allowed(k)){seen[k]=1;q.push(k);}}
  if(q.length>=Math.max(15,Math.round(span*span*.025))&&bottom>=last-band*.80)parts.push({q,top,bottom});
 }
 if(!parts.length)return null;
 const keep=new Uint8Array(w*h),cuff=Math.max(8,Math.round(span*(mounted?.75:.88)));
 for(const part of parts){const t=Math.max(part.top,part.bottom-cuff+1);for(const i of part.q)if(Math.floor(i/w)>=t)keep[i]=1;}
 const rows=[];for(let y=start;y<=last;y++){const runs=[];for(let x=0;x<w;){if(!keep[y*w+x]){x++;continue;}const l=x;while(x<w&&keep[y*w+x])x++;runs.push([l,x-1]);}if(runs.length)rows.push({y,runs});}
 return rows.length>=5?{w,h,top:rows[0].y,bottom:rows[rows.length-1].y,rows}:null;
}
function bootsItem(equipment){return equipment?.boots==='cloth_boots'?'cloth_boots':null;}
function bootsLayer(original,key,w,h,look,dir){
 const N=root.IlhamaNewCharacters;if(!N?.ready(look.body))return null;
 const k=[key,look.body,dir].join('|');if(bootsCache.has(k))return bootsCache.get(k);
 const c=canvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(original,0,0);
 const fit=bootsFit(g.getImageData(0,0,w,h).data,w,h,key.startsWith('mount/'));if(!fit)return null;
 g.clearRect(0,0,w,h);const frame=Number(key.split(/[-/]/).at(-1))||0;
 if(!N.drawRegisteredBoots(g,look,sourceDirection(dir),frame,fit))return null;
 g.globalCompositeOperation='destination-in';g.drawImage(original,0,0);g.globalCompositeOperation='source-over';
 return cached(bootsCache,k,c,64);
}
/* Select the original front straps, rear body, or profile silhouette.
   Side bags draw behind the rider; rear bags draw in front of the torso. */
function bagPlan(dir){
 const source=sourceDirection(dir);return {source,layer:source==='left'||source==='right'?'bag_back':'bag'};
}
function bagItem(equipment){return equipment?.back==='cloth_bag'?'cloth_bag':null;}
function bagLayer(original,key,w,h,look,dir){
 const N=root.IlhamaNewCharacters;if(!N?.ready(look.body))return null;
 const plan=bagPlan(dir),k=[key,look.body,dir].join('|');if(bagCache.has(k))return bagCache.get(k);
 const c=canvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(original,0,0);
 const fit=shirtFit(g.getImageData(0,0,w,h).data,w,h);if(!fit)return null;
 g.clearRect(0,0,w,h);g.imageSmoothingEnabled=false;
 const frame=Number(key.split(/[-/]/).at(-1))||0;
 if(!N.drawRegisteredBag(g,look,plan.source,frame,fit,plan.layer))return null;
 // Front straps must stay on the body; profile/rear bag volume can project out.
 if(plan.source==='down'){g.globalCompositeOperation='destination-in';g.drawImage(original,0,0);g.globalCompositeOperation='source-over';}
 return cached(bagCache,k,{front:plan.layer==='bag'?c:null,behind:plan.layer==='bag_back'?c:null},64);
}
function shirtItem(equipment){return equipment?.shirt==='cloth_shirt'?'cloth_shirt':null;}
function headItem(equipment){return equipment?.head==='cloth_head'?'cloth_head':null;}
function compose(original,key,w,h,appearance,dir,equipment){
 const look=normalize(appearance),body=skinLayer(original,key,w,h,look),wearsHood=!!headItem(equipment),hood=wearsHood?hoodLayer(original,key,w,h,look,dir):null,hair=hood?null:hairLayer(original,key,w,h,look,dir);
 const wearsShirt=!!shirtItem(equipment),shirt=wearsShirt?shirtLayer(original,key,w,h,look,dir):null;
 const wearsPants=!!pantsItem(equipment),pants=wearsPants?pantsLayer(original,key,w,h,look,dir):null;
 const wearsBoots=!!bootsItem(equipment),boots=wearsBoots?bootsLayer(original,key,w,h,look,dir):null;
 const wearsBag=!!bagItem(equipment),bag=wearsBag?bagLayer(original,key,w,h,look,dir):null;
 return {body,hair,hood,wearsHood,shirt,wearsShirt,pants,wearsPants,boots,wearsBoots,bag,wearsBag,look};
}
const api={styles,colors,tones,directions,headAnchor,sourceDirection,normalize,headItem,shirtItem,shirtFit,pantsItem,pantsFit,bootsItem,bootsFit,bagItem,bagPlan,compose};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaPoseAppearance=api;
})(typeof window==='undefined'?globalThis:window);
