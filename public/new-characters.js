/* Original bald player bodies and independent hair overlays, phase 1.
   Each source cell is 192x256, rendered in the original 96x128 logical space. Rows: down, up, left, right.
   Base columns: idle, stride, ready. Hair: very short, short, medium, spiky, long.
   Body and hair only. */
(function(root){'use strict';
const W=96,H=128,S=2,SW=W*S,SH=H*S,dirs=['down','up','left','right'],styles=['very_short','short','medium','spiky','long'],bodies=['male','female'];
const palettes={black:[.48,.57,.65],brown:[1,1,1],blond:[1.65,2.0,2.25]},skin={original:[1,1,1],light:[1.10,1.19,1.28],warm:[.96,.91,.79],medium:[.81,.75,.68],brown:[.65,.57,.52],deep:[.47,.41,.39]};
// Measured on the approved HQ cells in 96x128 logical coordinates.
// Rows are directions, columns are idle, stride and ready. Profile entries are mapped to anatomical hands by handSocket; hidden idle hands share the projected position but draw behind the body.
const sockets={
 male:{down:[[26,77,67,77],[26,71,63,70],[20,56,69,62]],up:[[68,77,26,77],[67,59,27,75],[77,48,24,57]],left:[[51,76],[69,70,27,65],[19,52,49,60]],right:[[45,77],[24,76,69,65],[76,53,46,60]]},
 female:{down:[[28,78,66,78],[27,72,63,69],[23,56,68,61]],up:[[67,78,29,78],[65,58,28,77],[75,49,26,56]],left:[[52,74],[70,70,26,64],[19,53,48,62]],right:[[45,75],[24,76,71,65],[74,53,45,61]]}
};
const gearIcons=['campfire','bandage'];
const loaded=new Map(),cache=new Map();let pending;
const visualImages=new Map();let visualVersion=0;
function itemIcon(id){if(id==='cloth_head')return '/assets/item-icons/cloth_head.png?v=2';if(id==='cloth_boots')return '/api/boots/icon.png?v=1';if(['wood_sword','wood_shield','wood_bow','wood_arrow'].includes(id))return '/assets/wood-gear-v1/'+id+'/icon.png?v='+(['wood_bow','wood_arrow'].includes(id)?2:1);if(['axe','pickaxe'].includes(id))return '/assets/stone-tools-v1/'+id+'/icon.png?v=2';return gearIcons.includes(id)?'/assets/item-icons/'+id+'.webp?v=1':null;}
const clamp=n=>Math.max(0,Math.min(255,Math.round(n)));
function selected(look){return !!look&&(look.hairStyle==='bald'||styles.includes(look.hairStyle));}
function poseIndex(action,frame,dir){frame=Math.max(0,Math.floor(Number(frame)||0));if(action==='walk')return {col:frame%2===0?0:1,flip:frame%4===3&&(dir==='down'||dir==='up')};if(action==='use')return {col:frame%3===0?0:2,flip:false};return {col:0,flip:false};}
function handSocket(body,dir,action,frame,slot='main'){
 const p=poseIndex(action,frame,dir),row=sockets[body]?.[dir]?.[p.col];
 if(!row||!['main','off'].includes(slot))return null;
 // main = anatomical right, off = anatomical left. In mirrored frontal
 // strides the original left-hand pixels now depict the right hand.
 let i=slot==='main'?0:2;
 if(p.flip)i=2-i;
 if(dir==='left'&&p.col===1)i=2-i;
 if(dir==='right'&&p.col===2)i=2-i;
 // In idle profile the far hand is occluded; project it at the same
 // point as the near hand and draw its equipment behind the silhouette.
 if((dir==='left'||dir==='right')&&row.length===2)i=0;
 if(row.length<=i+1)return null;
 return [p.flip?W-row[i]:row[i],row[i+1]];
}
function handBehind(dir,slot){return dir==='up'||(dir==='left'&&slot==='main')||(dir==='right'&&slot==='off');}
// Collection transition keeps the existing modular artwork and planted foot baseline.
function collectPose(action,frame,dir){
 if(action!=='collect')return {scale:1,lean:0};
 const amount=[.12,1,.45][Math.max(0,Math.floor(Number(frame)||0))%3];
 return {scale:1-.34*amount,lean:(dir==='left'?1:dir==='right'?-1:0)*.19*amount};
}
function attachmentPlan(body,dir,action,frame,x,y,h,equipment){
 const A=root.IlhamaAttachments;if(!A)return [];
 const p=poseIndex(action,frame,dir),w=h*W/H,box={x:Math.round(x)-Math.round(w/2),y:Math.round(y)-Math.round(h*123/H),w:Math.round(w),h:Math.round(h)};
 const gear=typeof equipment==='string'?{main:equipment}:equipment||{};
 // Rotation is a visual animation parameter only; the item pivot stays on the actual hand.
 const phase=Math.max(0,Math.floor(Number(frame)||0))%3;
 const swing=action==='use'?[0,-.48,.64][phase]*(dir==='left'?-1:1):0;
 return A.plan(body,dir,action,frame,x,y,h,gear,{
 box,anchor:slot=>handSocket(body,dir,action,frame,slot),
 angle:(id,slot)=>slot==='main'&&['axe','pickaxe','wood_sword'].includes(id)?swing:0,
 behind:(id,slot)=>handBehind(dir,slot),
 flip:(id,slot,defaultFlip)=>p.flip?!defaultFlip:defaultFlip,
 handRadius:4.2
 });
}
function validAnchors(a){return Array.isArray(a)&&a.length===4&&a.every(row=>Array.isArray(row)&&row.length===3&&row.every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)&&v[0]>=0&&v[0]<W&&v[1]>=0&&v[1]<H&&v[2]>0));}
function hairPlacement(anchors,di,col){const a=anchors[di][0],b=anchors[di][col],s=b[2]/a[2];return {scale:s,x:b[0]-a[0]*s,y:b[1]-a[1]*s};}
function recolorSkin(p,tone){const v=skin[tone];if(!v||tone==='original')return p;for(let i=0;i<p.length;i+=4){const r=p[i],g=p[i+1],b=p[i+2];if(p[i+3]<32||r<118||r-g<34||g-b<12||(r-g)/Math.max(1,r)<.20)continue;const weight=Math.min(1,(r-118)/24,(r-g-34)/12+.3);for(let c=0;c<3;c++)p[i+c]=clamp(p[i+c]*(1+(v[c]-1)*weight));}return p;}
function recolorHair(p,color){const v=palettes[color]||palettes.brown;for(let i=0;i<p.length;i+=4){if(!p[i+3])continue;for(let c=0;c<3;c++)p[i+c]=clamp(p[i+c]*v[c]);}return p;}
function decode(src){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Sprite inválida'));im.src=src;});}
function size(im,w,h){return (im.naturalWidth||im.width)===w&&(im.naturalHeight||im.height)===h;}

function load(fetcher=fetch,decoder=decode){if(pending)return pending;pending=(async()=>{const r=await fetcher('/assets/characters-v3/hq/manifest.json?v=3');if(!r.ok)throw Error('Pacote de personagens indisponível');const pack=await r.json();const all=await Promise.all(bodies.map(async b=>{const p=pack[b];if(!p||!validAnchors(p.anchors))throw Error('Âncoras inválidas '+b);const hair=await decoder(p.hair);if(!size(hair,5*SW,4*SH))throw Error('Dimensões do cabelo inválidas '+b);return [b,{hair,anchors:p.anchors}];}));for(const [b,p] of all)loaded.set(b,p);return bodies.slice();})().catch(e=>{pending=null;throw e;});return pending;}
function canvas(){const c=document.createElement('canvas');c.width=SW;c.height=SH;return c;}
// Eight render directions from the four approved source textures. Diagonal
// projections are reversible transforms, not newly painted hair artwork.
const hairViews={down:{source:'down',skew:0},up:{source:'up',skew:0},left:{source:'left',skew:0},right:{source:'right',skew:0},downLeft:{source:'left',skew:-.16},downRight:{source:'right',skew:.16},upLeft:{source:'up',skew:-.18},upRight:{source:'up',skew:.18}};
function registeredHairPlan(dir,span,anchors){const view=hairViews[dir],di=dirs.indexOf(view?.source);if(di<0||!Number.isFinite(span)||span<6||!anchors?.[di]?.[0])return null;const [ax,ay,aw]=anchors[di][0],s=span/(aw*S);return {di,ax:ax*S,ay:ay*S,scale:Math.max(.12,Math.min(2.5,s)),skew:view.skew};}
const hairCells=new Map();
function drawRegisteredHair(g,look,dir,cx,top,span){const p=loaded.get(look.body==='female'?'female':'male'),style=styles.indexOf(look.hairStyle),plan=p&&registeredHairPlan(dir,span,p.anchors);if(!p||!plan||style<0)return false;const key=[look.body,style,plan.di,look.hairColor].join('|');let hc=hairCells.get(key);if(!hc){hc=canvas();const hg=hc.getContext('2d',{willReadFrequently:true});hg.drawImage(p.hair,style*SW,plan.di*SH,SW,SH,0,0,SW,SH);if(look.hairColor!=='brown'){const a=hg.getImageData(0,0,SW,SH);recolorHair(a.data,look.hairColor);hg.putImageData(a,0,0);}hairCells.set(key,hc);}g.save();try{g.translate(cx,top);g.transform(plan.scale,0,plan.skew*plan.scale,plan.scale,0,0);g.drawImage(hc,-plan.ax,-plan.ay);return true;}finally{g.restore();}}
function draw(g,look,dir,action,frame,x,y,h,equipment,resolve){
 const pack=root.IlhamaIdleV1;if(!pack)return false;
 const tool=typeof equipment==='string'?equipment:equipment?.main;
 const session=action==='attack'&&tool==='wood_bow'?'ataque_arco':({idle:'parado',walk:'caminhada',collect:'coleta_agachamento',use:'uso_ferramentas',attack:'ataques',fish:'pescaria'})[action]||'parado';
 const counts={parado:1,caminhada:4,coleta_agachamento:2,uso_ferramentas:3,ataques:3,ataque_arco:4,pescaria:3};
 const direction=['down','downRight','right','upRight','up','upLeft','left','downLeft'].includes(dir)?dir:'down';
 const i=session==='pescaria'?2:Math.max(0,Math.floor(Number(frame)||0))%counts[session];
 return pack.draw(g,look,direction,null,x,y,h,session,i,tool,equipment?.off,equipment?.ammo,equipment)||pack.draw(g,look,direction,null,x,y,h,'parado',0,tool,equipment?.off,equipment?.ammo,equipment);
}
const api={idleReference:(look,dir)=>root.IlhamaIdleV1?.frame(look?.body==='female'?'female':'male',dir,null,'parado',0),drawRegisteredHair,registeredHairPlan,hairViews,visualRevision:()=>visualVersion+(root.IlhamaSpriteOverrides?.revision()||0)+(root.IlhamaIdleV1?.ready()||0)+(root.IlhamaQuiver?.ready()||0)+(root.IlhamaHelmetVisual?.ready()||0)+(root.IlhamaClothBoots?.ready()||0),selected,itemIcon,poseIndex,handSocket,handBehind,collectPose,attachmentPlan,hairPlacement,recolorSkin,recolorHair,validAnchors,load,draw,ready:b=>loaded.has(b),styles,dirs,sourceWidth:SW,sourceHeight:SH};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaNewCharacters=api;
})(typeof window==='undefined'?globalThis:window);
