/* Ilhama — approved v0.2.0 character atlases, initial integration. */
(function(root){
'use strict';
const bodies=['male','female'],dirs=['down','up','left','right'],counts={idle:2,walk:4,collect:3,use:3,react:2};
const skin={light:[238,193,154],warm:[212,153,95],medium:[177,120,79],brown:[136,87,57],deep:[90,59,46]},hair={black:[40,35,32],brown:[105,66,43],blond:[185,147,78],red:[158,72,42],gray:[157,151,143]};
const slots=['pants','boots','shirt','head'],atlases=new Map(),masks=new Map(),clothes=new Map(),icons=new Map(),cache=new Map(),readyBodies=new Set(),revisionBodies=new Set(),fitFrames=new Map(),joinedBoots=new Map(),seamRows=new Set();let pending;
function decode(src){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Imagem inválida'));im.src=src;});}
function validImage(im,count){return im&&(im.naturalWidth||im.width)===96*count&&(im.naturalHeight||im.height)===128;}
async function requiredPack(fetcher,path){const r=await fetcher(path);if(!r.ok)throw Error('Pacote obrigatório: '+path);return r.json();}
function checkSet(rows,itemIcons){return rows.length===Object.keys(counts).length*dirs.length&&rows.every(row=>slots.every(slot=>validImage(row.layers[slot],row.count)))&&slots.every(slot=>typeof itemIcons['cloth_'+slot]==='string'&&itemIcons['cloth_'+slot].startsWith('data:image/png;base64,'));}
async function readLayers(pack,key,count,decoder,which){const layers={};await Promise.all(which.map(async slot=>{const src=pack?.clothes?.[key+'/'+slot];if(typeof src!=='string')return;try{const layer=await decoder(src);if(validImage(layer,count))layers[slot]=layer;}catch{}}));return layers;}
function load(fetcher=fetch,decoder=decode){if(pending)return pending;pending=Promise.allSettled(bodies.map(async body=>{
 const groups=await Promise.all(Object.entries(counts).map(async ([action,count])=>{
 const [r,revision]=await Promise.all([fetcher('assets/characters-v020/'+body+'/'+action+'.json?v=024'),requiredPack(fetcher,'assets/clothing-v5/'+body+'/'+action+'.json?v=054')]);
 if(!r.ok)throw Error('Pacote '+body+'/'+action);const p=await r.json();
 const rows=await Promise.all(dirs.map(async dir=>{const key=body+'/'+action+'/'+dir,c=p.char?.[key],mask=p.masks?.[key];if(c?.frames!==count||typeof c.url!=='string'||typeof mask!=='string')throw Error('Atlas ausente: '+key);
 const [im,m,layers]=await Promise.all([decoder(c.url),decoder(mask),readLayers(revision,key,count,decoder,slots)]);
 if(!validImage(im,count)||!validImage(m,count))throw Error('Dimensões: '+key);return {key,im,m,layers,p,count};}));
 return {rows,icons:revision?.icons};}));
 const rows=groups.flatMap(group=>group.rows),itemIcons=Object.assign({},...groups.map(group=>group.icons||{}));
 const complete=checkSet(rows,itemIcons);if(!complete)throw Error('Conjunto de roupas incompatível: '+body);
 for(const slot of slots)icons.set(body+'/cloth_'+slot,itemIcons['cloth_'+slot]);revisionBodies.add(body);
 for(const row of rows){if(complete&&root.IlhamaClothingFit&&typeof document!=='undefined'){const [b,a,d]=row.key.split('/');const fitted=root.IlhamaClothingFit.prepare(b,a,d,row.count,row.im,row.layers,()=>document.createElement('canvas'));if(fitted){fitFrames.set(row.key,fitted);const lower=root.IlhamaClothingFit.prepareLower(a,d,row.count,row.im,row.layers,()=>document.createElement('canvas'));if(lower){row.layers.pants=lower.pants;row.layers.boots=lower.boots;joinedBoots.set(row.key,lower.joined);}const upper=root.IlhamaClothingUpper&&root.IlhamaClothingUpper.prepare(b,a,d,row.count,row.im,row.m,row.layers,fitted,()=>document.createElement('canvas'));if(upper){row.layers.head=upper.head;for(const frame of fitted){frame.head=[1,1,0,0];}}if(root.IlhamaClothingSeams){try{const corrected=root.IlhamaClothingSeams.prepare(d,row.count,row.im,row.m,row.layers,fitted,()=>document.createElement('canvas'));row.layers=corrected.layers;joinedBoots.set(row.key,corrected.joined);for(const frame of fitted)for(const slot of slots)frame[slot]=[1,1,0,0];seamRows.add(row.key);}catch(e){console.warn('Encaixe de roupa:',row.key,e.message);}}}}atlases.set(row.key,row.im);masks.set(row.key,row.m);for(const [slot,layer] of Object.entries(row.layers))clothes.set(row.key+'/'+slot,layer);}
 readyBodies.add(body);
 })).then(()=>[...readyBodies]);return pending;}
function tintPixels(p,m,look){const sc=skin[look.skin],hc=hair[look.hairColor];for(let i=0;i<p.length;i+=4){if(!p[i+3]||!m[i+3]||m[i+2]>128)continue;const isSkin=m[i]>128&&m[i+1]<128,isHair=m[i+1]>128&&m[i]<128,target=isSkin?sc:isHair?hc:null;if(!target)continue;const lum=.2126*p[i]+.7152*p[i+1]+.0722*p[i+2],ref=isSkin?145:85,k=Math.max(.22,Math.min(1.55,lum/ref));for(let c=0;c<3;c++)p[i+c]=Math.round(Math.min(255,target[c]*k));}return p;}
function pose({kind,walking=false,elapsed=0,duration=1,reduced=false}={}){const t=Math.max(0,Number(elapsed)||0);if(reduced)return {action:'idle',frame:0};if(kind==='collect')return {action:'collect',frame:Math.min(2,Math.floor(t/Math.max(1,duration)*3))};if(kind==='fish')return {action:'idle',frame:0};if(kind==='cook')return {action:'collect',frame:Math.floor(t/350)%3};if(kind==='chop'||kind==='attack')return {action:'use',frame:Math.floor(t/150)%3};if(walking)return {action:'walk',frame:Math.floor(t/115)%4};return {action:'idle',frame:Math.floor(t/650)%2};}
function draw(g,look,dir,action,frame,footX,footY,height){const body=look?.body||'male';if(!readyBodies.has(body))return false;dir=dirs.includes(dir)?dir:'down';action=Object.hasOwn(counts,action)?action:'idle';frame=Math.max(0,Math.min(counts[action]-1,Math.floor(Number(frame)||0)));const key=body+'/'+action+'/'+dir,im=atlases.get(key),m=masks.get(key),w=height*.75,x=footX-w/2,y=footY-height*123/128;if(!im)return false;
 if(!skin[look?.skin]&&!hair[look?.hairColor]&&(!look?.hairStyle||look.hairStyle==='original')){g.drawImage(im,frame*96,0,96,128,Math.round(x),Math.round(y),Math.round(w),Math.round(height));return true;}
 const ck=[key,frame,look?.skin,look?.hairColor,look?.hairStyle].join('|');let tile=cache.get(ck);if(!tile){tile=document.createElement('canvas');tile.width=96;tile.height=128;const tg=tile.getContext('2d',{willReadFrequently:true});const mc=document.createElement('canvas');mc.width=96;mc.height=128;const mg=mc.getContext('2d',{willReadFrequently:true});tg.drawImage(im,frame*96,0,96,128,0,0,96,128);mg.drawImage(m,frame*96,0,96,128,0,0,96,128);const p=tg.getImageData(0,0,96,128);const mask=mg.getImageData(0,0,96,128).data;const custom=root.IlhamaHairLayers?.styles.includes(look?.hairStyle);tintPixels(p.data,mask,custom?{...look,hairColor:'original'}:look);if(custom)root.IlhamaHairLayers.apply(p.data,mask,look,dir);tg.putImageData(p,0,0);if(cache.size>=128)cache.delete(cache.keys().next().value);cache.set(ck,tile);}g.drawImage(tile,Math.round(x),Math.round(y),Math.round(w),Math.round(height));return true;}
// Small, reversible corrections to the approved v5 frontal standing pose.
// Source pixels remain untouched. Do not extrapolate this fit to walking or side poses.
function layerDestination(body,action,dir,slot,x,y,w,h,revision=true,frame=0){
 const normal=[x,y,w,h];
 const fit=revision&&fitFrames.get(body+'/'+action+'/'+dir)?.[frame]?.[slot];if(fit&&root.IlhamaClothingFit)return root.IlhamaClothingFit.destination(fit,x,y,w,h);
 if(!revision||body!=='female'||action!=='idle'||dir!=='down')return normal;
 const rule=slot==='shirt'?{sx:1.10,sy:1.10,px:48,py:84}:slot==='pants'?{sx:.94,sy:1,px:48,py:98}:null;
 if(!rule)return normal;
 return [x-(rule.sx-1)*rule.px*w/96,y-(rule.sy-1)*rule.py*h/128,w*rule.sx,h*rule.sy].map(Math.round);
}
const npcLayerCache=new WeakMap(),npcShirtFrames=new Map();
function npcShirtFrame(key,frame,layer,tint,dir){
 if(!root.IlhamaNPCClothingFit||typeof document==='undefined')return null;
 const cacheKey=[key,frame,tint.join(',')].join('|');if(npcShirtFrames.has(cacheKey))return npcShirtFrames.get(cacheKey);
 const base=atlases.get(key),mask=masks.get(key);if(!base||!mask)return null;
 const canvas=document.createElement('canvas');canvas.width=96;canvas.height=128;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=false;
 function pixels(im){ctx.clearRect(0,0,96,128);ctx.drawImage(im,frame*96,0,96,128,0,0,96,128);return ctx.getImageData(0,0,96,128).data;}
 const b=pixels(base),m=pixels(mask);ctx.clearRect(0,0,96,128);
 const rule=fitFrames.get(key)?.[frame]?.shirt||[1,1,0,0];ctx.drawImage(layer,frame*96,0,96,128,rule[2],rule[3],96*rule[0],128*rule[1]);
 const im=ctx.getImageData(0,0,96,128);im.data.set(root.IlhamaNPCClothingFit.repair(b,m,im.data,dir));tintClothingPixels(im.data,tint);ctx.putImageData(im,0,0);if(npcShirtFrames.size>=192)npcShirtFrames.delete(npcShirtFrames.keys().next().value);npcShirtFrames.set(cacheKey,canvas);return canvas;
}
function npcLayer(layer,tint){if(!tint||typeof document==='undefined')return layer;let cache=npcLayerCache.get(layer);if(!cache){cache=new Map();npcLayerCache.set(layer,cache);}const key=tint.join(',');if(cache.has(key))return cache.get(key);const canvas=document.createElement('canvas');canvas.width=layer.naturalWidth||layer.width;canvas.height=layer.naturalHeight||layer.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(layer,0,0);const im=ctx.getImageData(0,0,canvas.width,canvas.height);tintClothingPixels(im.data,tint);ctx.putImageData(im,0,0);cache.set(key,canvas);return canvas;}
function tintClothingPixels(data,tint){if(!Array.isArray(tint)||tint.length!==3||!tint.every(v=>Number.isFinite(v)&&v>=0))return data;const rgb=tint.some(v=>v>4),target=rgb?tint.map(v=>Math.min(255,v)/145):tint;for(let i=0;i<data.length;i+=4){if(!data[i+3])continue;const lum=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2],weight=Math.max(0,Math.min(1,(lum-25)/75));for(let j=0;j<3;j++)data[i+j]=Math.round(Math.max(0,Math.min(255,lum*(1-weight)+lum*target[j]*weight)));}return data;}
function drawEquippedFrame(g,look,dir,action,frame,footX,footY,height,equipment,resolve){const body=look?.body||'male';if(!readyBodies.has(body))return false;dir=dirs.includes(dir)?dir:'down';action=Object.hasOwn(counts,action)?action:'idle';frame=Math.max(0,Math.min(counts[action]-1,Math.floor(Number(frame)||0)));const B=root.IlhamaBackpack,bag=B?.plan(body,dir,action,frame,equipment);const base=()=>{if(bag)B.paint(g,bag,footX,footY,height,'behind');if(!draw(g,look,dir,action,frame,footX,footY,height))return false;const w=height*.75,x=Math.round(footX-w/2),y=Math.round(footY-height*123/128);for(const slot of slots){if(equipment?.[slot]!=='cloth_'+slot)continue;const key=body+'/'+action+'/'+dir;const layer=(slot==='boots'&&equipment?.pants==='cloth_pants'&&joinedBoots.get(key))||clothes.get(key+'/'+slot);if(layer){const tint=equipment?.npcPalette?.[slot],fixed=slot==='shirt'&&tint&&!seamRows.has(key)?npcShirtFrame(key,frame,layer,tint,dir):null;if(fixed)g.drawImage(fixed,x,y,Math.round(w),Math.round(height));else g.drawImage(npcLayer(layer,tint),frame*96,0,96,128,...layerDestination(body,action,dir,slot,x,y,Math.round(w),Math.round(height),revisionBodies.has(body),frame));}}if(bag)B.paint(g,bag,footX,footY,height,'front');return true;};const A=root.IlhamaAttachments;if(!equipment||!A||typeof resolve!=='function')return base();return A.compose(g,A.plan(body,dir,action,frame,footX,footY,height,equipment),resolve,base);}
// Idle with clothing uses one fitted native pose, composited before scaling.
 // The breath moves the entire dressed character together, never the bare body independently.
const dressedComposites=new Map(),IDLE_SIZE=224,IDLE_X=112,IDLE_Y=166,COMPOSITE_LIMIT=128;
function idlePlan(action,frame,equipment){const dressed=slots.some(s=>equipment?.[s]==='cloth_'+s);const atomic=action==='idle'&&dressed;return {atomic,frame:atomic?0:frame,breath:atomic&&frame===1?1.016:1};}
function compositePlan(action,frame,equipment){const idle=idlePlan(action,frame,equipment);return {...idle,atomic:slots.some(s=>equipment?.[s]==='cloth_'+s)&&!Number.isFinite(equipment?.rodAngle)};}
function idleDestination(footX,footY,height,breath=1){const s=height/128,sy=s*breath;return [Math.round(footX-IDLE_X*s),Math.round(footY-IDLE_Y*sy),Math.round(IDLE_SIZE*s),Math.round(IDLE_SIZE*sy)];}
function drawEquipped(g,look,dir,action,frame,footX,footY,height,equipment,resolve){
 const N=root.IlhamaNewCharacters;const playerHood=equipment?.head==='cloth_head'&&!equipment?.npcPalette;const playerShirt=equipment?.shirt==='cloth_shirt'&&!equipment?.npcPalette;if(playerHood||playerShirt){if(N?.ready(look?.body||'male'))return N.draw(g,N.selected(look)?look:{...look,body:look?.body||'male',hairStyle:'bald'},dir,action,frame,footX,footY,height,equipment,resolve);equipment={...equipment,head:playerHood?null:equipment?.head,shirt:playerShirt?null:equipment?.shirt};}if(N?.ready(look?.body||'male')&&N.selected(look))return N.draw(g,look,dir,action,frame,footX,footY,height,equipment,resolve);
 const body=look?.body||'male';if(!readyBodies.has(body))return false;
 dir=dirs.includes(dir)?dir:'down';action=Object.hasOwn(counts,action)?action:'idle';frame=Math.max(0,Math.min(counts[action]-1,Math.floor(Number(frame)||0)));
 const plan=compositePlan(action,frame,equipment);
 if(!plan.atomic||typeof document==='undefined')return drawEquippedFrame(g,look,dir,action,plan.frame,footX,footY,height,equipment,resolve);
 const key=JSON.stringify([look,dir,action,plan.frame,equipment]);let tile=dressedComposites.get(key);
 if(!tile){const c=document.createElement('canvas');c.width=c.height=IDLE_SIZE;const ctx=c.getContext('2d');if(!ctx)return drawEquippedFrame(g,look,dir,action,plan.frame,footX,footY,height,equipment,resolve);
 ctx.imageSmoothingEnabled=false;if(!drawEquippedFrame(ctx,look,dir,action,plan.frame,IDLE_X,IDLE_Y,128,equipment,resolve))return false;
 if(dressedComposites.size>=COMPOSITE_LIMIT)dressedComposites.delete(dressedComposites.keys().next().value);dressedComposites.set(key,c);tile=c;
 }else{dressedComposites.delete(key);dressedComposites.set(key,tile);}
 g.drawImage(tile,...idleDestination(footX,footY,height,plan.breath));return true;
}
function clothingReady(body){return readyBodies.has(body)&&Object.keys(counts).every(action=>dirs.every(dir=>slots.every(slot=>clothes.has(body+'/'+action+'/'+dir+'/'+slot))));}
const api={checkSet,idlePlan,compositePlan,idleDestination,tintClothingPixels,load,draw,drawEquipped,pose,tintPixels,layerDestination,ready:b=>readyBodies.has(b),clothingReady,revisionReady:b=>revisionBodies.has(b),fitReady:b=>Object.keys(counts).every(a=>dirs.every(d=>fitFrames.has(b+'/'+a+'/'+d))),seamReady:b=>Object.keys(counts).every(a=>dirs.every(d=>seamRows.has(b+'/'+a+'/'+d))),itemIcon:(id,body)=>id==='cloth_head'?'/assets/gear-hq/cloth-v3/capuz-icon.svg?v=1':id==='cloth_shirt'?'/assets/gear-hq/cloth-shirt-v1/camisa-icon.svg?v=1':icons.get(body+'/'+id)||null,counts,dirs};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaCharacters=api;
})(typeof window==='undefined'?globalThis:window);
