/* Original bald player bodies and independent hair overlays, phase 1.
   Each source cell is 192x256, rendered in the original 96x128 logical space. Rows: down, up, left, right.
   Base columns: idle, stride, ready. Hair: very short, short, medium, spiky, long.
   Equipment v1 is registered to these same HQ cells; never mix in legacy clothing. */
(function(root){'use strict';
const W=96,H=128,S=2,SW=W*S,SH=H*S,dirs=['down','up','left','right'],styles=['very_short','short','medium','spiky','long'],bodies=['male','female'];
const palettes={black:[.48,.57,.65],brown:[1,1,1],blond:[1.65,2.0,2.25]},skin={original:[1,1,1],light:[1.10,1.19,1.28],warm:[.96,.91,.79],medium:[.81,.75,.68],brown:[.65,.57,.52],deep:[.47,.41,.39]};
// Measured on the approved HQ cells in 96x128 logical coordinates.
// Rows are directions, columns are idle, stride and ready. Profile entries are mapped to anatomical hands by handSocket; hidden idle hands share the projected position but draw behind the body.
const sockets={
 male:{down:[[26,77,67,77],[26,71,63,70],[20,56,69,62]],up:[[68,77,26,77],[67,59,27,75],[77,48,24,57]],left:[[51,76],[69,70,27,65],[19,52,49,60]],right:[[45,77],[24,76,69,65],[76,53,46,60]]},
 female:{down:[[28,78,66,78],[27,72,63,69],[23,56,68,61]],up:[[67,78,29,78],[65,58,28,77],[75,49,26,56]],left:[[52,74],[70,70,26,64],[19,53,48,62]],right:[[45,75],[24,76,71,65],[74,53,45,61]]}
};
const garmentSlots=["shirt","pants","boots","head","bag","bag_back"],gearIcons=["axe","fishing_rod","pickaxe","campfire","bandage","cloth_head","cloth_pants","cloth_shirt","cloth_boots","cloth_bag"];
const gearRoot='/assets/gear-hq/';
const loaded=new Map(),cache=new Map();let pending;
const visualImages=new Map();let visualVersion=0;
function visualImage(url,w,h){if(typeof url!=='string'||!url.startsWith('/assets/'))return null;let v=visualImages.get(url);if(!v){v={image:null};visualImages.set(url,v);decode(url).then(im=>{if(w&&!size(im,w,h))return;v.image=im;visualVersion++;cache.clear();}).catch(()=>{});}return v.image;}
function visualSet(body,equipment){const d=root.IlhamaVisuals?.entry(equipment?.visualSet);if(d?.slot!=='set')return null;const a=d.atlas?.[body];if(!a?.front)return null;const front=visualImage(a.front,3*SW,4*SH),behind=a.behind?visualImage(a.behind,3*SW,4*SH):null;if(!front||(a.behind&&!behind))return null;return {id:equipment.visualSet,front,behind,hideHair:!!d.hideHair};}
function visualWeapon(equipment){const d=root.IlhamaVisuals?.entry(equipment?.visualWeapon);if(d?.slot!=='weapon'||!equipment?.main)return null;return visualImage(d.held?.[equipment.main]);}

function itemIcon(id){if(id==='cloth_bag')return gearRoot+'cloth-bag-v1/bag-icon.webp?v=1';if(id==='cloth_boots')return gearRoot+'cloth-boots-v1/boots-icon.webp?v=1';if(id==='cloth_pants')return gearRoot+'cloth-pants-v1/pants-icon.webp?v=1';if(id==='cloth_shirt')return gearRoot+'cloth-shirt-v1/camisa-icon.svg?v=1';if(id==='cloth_head')return gearRoot+'cloth-v3/capuz-icon.svg?v=1';return gearIcons.includes(id)?gearRoot+'items/'+id+'.webp?v=1':null;}
function layerPlan(equipment){const e=equipment||{},bag=e.back==='cloth_bag';return {behind:bag?['bag_back']:[],front:[...(e.pants==='cloth_pants'?['pants']:[]),...(e.shirt==='cloth_shirt'?['shirt']:[]),...(e.boots==='cloth_boots'?['boots']:[]),...(e.head==='cloth_head'?['head']:[]),...(bag?['bag']:[])],hideHair:e.head==='cloth_head'};}
const clamp=n=>Math.max(0,Math.min(255,Math.round(n)));
function selected(look){return !!look&&(look.hairStyle==='bald'||styles.includes(look.hairStyle));}
function poseIndex(action,frame,dir){frame=Math.max(0,Math.floor(Number(frame)||0));if(action==='walk')return {col:frame%2===0?0:1,flip:frame%4===3&&(dir==='down'||dir==='up')};if(action==='use'||action==='react')return {col:frame%3===0?0:2,flip:false};return {col:0,flip:false};}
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
// Local aperture correction, measured on the twelve lateral HQ cells.
const sleevePatches={male:{left:[[107,101,12,5],[108,102,13,4],[109,104,19,4]],right:[[85,101,10,4],[70,103,15,5],[74,104,20,4]]},female:{left:[[104,101,8,3],[110,101,10,3],[105,105,12,3]],right:[[86,101,8,3],[75,103,10,4],[77,104,15,4]]}};
function repairSleeve(data,body,dir,col){
 const p=sleevePatches[body]?.[dir]?.[col];if(!p)return 0;
 const [cx,cy,rx,ry]=p,src=new Uint8ClampedArray(data);let count=0;
 for(let y=cy-ry;y<=cy+ry;y++)for(let x=cx-rx;x<=cx+rx;x++){
 const distance=((x-cx)/rx)**2+((y-cy)/ry)**2;if(distance>=1)continue;
 const i=(y*SW+x)*4;if(src[i+3]<128||src[i]>135)continue;
 let sample=-1;for(let off=12;off>=6;off--){const k=((y-off)*SW+x)*4;if(src[k+3]>200&&src[k]>145){sample=k;break;}}
 if(sample<0)continue;
 const blend=Math.min(1,(1-distance)*3)*.90;
 for(let c=0;c<3;c++)data[i+c]=clamp(src[i+c]*(1-blend)+src[sample+c]*.78*blend);
 count++;
 }return count;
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

// Original raster cloth artwork, registered using the alpha silhouettes of the approved pose atlas.
// The old shirt's RGB pixels are never used. All output outside the fitted silhouette has zero alpha.
function fitShirtPixels(mask,base,tex){
 const w=192,h=256,n=w*h,sw=36,sh=36;if(mask.length!==n*4||base.length!==n*4||tex.length!==sw*sh*4)throw Error('Quadro da camisa inválido');
 const valid=new Uint8Array(n),seen=new Uint8Array(n),out=new Uint8ClampedArray(n*4);
 // Confine the shirt to the body and its immediate outline, excluding stray marks.
 for(let y=65;y<148;y++)for(let x=16;x<176;x++){const i=y*w+x;if(mask[i*4+3]<100)continue;let near=false;for(let dy=-3;dy<=3&&!near;dy++)for(let dx=-3;dx<=3;dx++)if(base[((y+dy)*w+x+dx)*4+3]>=100){near=true;break;}if(near)valid[i]=1;}
 let largest=[];const components=[];for(let i=0;i<n;i++){if(!valid[i]||seen[i])continue;const q=[i];seen[i]=1;for(let j=0;j<q.length;j++){const k=q[j],x=k%w;for(const z of [x>0?k-1:-1,x<w-1?k+1:-1,k-w,k+w])if(z>=0&&z<n&&valid[z]&&!seen[z]){seen[z]=1;q.push(z);}}components.push(q);if(q.length>largest.length)largest=q;}
 if(largest.length<100)throw Error('Silhueta da camisa ausente');
 let l=w,r=-1,t=h,b=-1;for(const i of largest){const x=i%w,y=Math.floor(i/w);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
 const keep=new Uint8Array(n);for(const q of components){if(q.length<18)continue;for(const i of q){const x=i%w,y=Math.floor(i/w);if(x>=l-13&&x<=r+13&&y>=t-3&&y<=b+3)keep[i]=1;}}
 // Fill only small gaps over the central torso, never the collar, cuffs or exterior.
 for(let y=t+12;y<b-3;y++){let a=w,z=-1;for(let x=l;x<=r;x++)if(keep[y*w+x]){a=Math.min(a,x);z=Math.max(z,x);}if(z-a<10)continue;for(let x=Math.ceil(a+(z-a)*.27);x<=Math.floor(z-(z-a)*.27);x++){const i=y*w+x;if(!keep[i]&&base[i*4+3]>=180){let left=false,right=false;for(let dx=1;dx<=7;dx++){left||=!!keep[i-dx];right||=!!keep[i+dx];}if(left&&right)keep[i]=1;}}}
 const opaque=[];for(let j=0;j<sw*sh;j++)if(tex[j*4+3]>=128)opaque.push(j);if(!opaque.length)throw Error('Textura vazia');
 // Use nearest actual fabric pixels inside source apertures, with the pose mask defining the real openings.
 const sample=new Int32Array(sw*sh);for(let j=0;j<sample.length;j++){if(tex[j*4+3]>=128){sample[j]=j;continue;}let best=opaque[0],dist=Infinity;const x=j%sw,y=Math.floor(j/sw);for(const k of opaque){const dd=(k%sw-x)**2+(Math.floor(k/sw)-y)**2;if(dd<dist){best=k;dist=dd;}}sample[j]=best;}
 for(let y=Math.max(0,t-3);y<=Math.min(h-1,b+3);y++){let a=w,z=-1;for(let x=0;x<w;x++)if(keep[y*w+x]){a=Math.min(a,x);z=Math.max(z,x);}if(z<a)continue;const sy=Math.max(0,Math.min(35,Math.round((y-t)*35/Math.max(1,b-t))));for(let x=a;x<=z;x++){const i=y*w+x;if(!keep[i])continue;const sx=Math.max(0,Math.min(35,Math.round((x-a)*35/Math.max(1,z-a))));const j=sample[sy*sw+sx]*4,k=i*4;out[k]=tex[j];out[k+1]=tex[j+1];out[k+2]=tex[j+2];out[k+3]=255;}}
 return out;
}
function buildShirtAtlas(body,base,template,texture){const atlas=document.createElement('canvas');atlas.width=3*SW;atlas.height=4*SH;const g=atlas.getContext('2d');const c=canvas(),ctx=c.getContext('2d',{willReadFrequently:true});const tc=document.createElement('canvas');tc.width=tc.height=36;const tg=tc.getContext('2d',{willReadFrequently:true});const read=(im,x,y)=>{ctx.clearRect(0,0,SW,SH);ctx.drawImage(im,x,y,SW,SH,0,0,SW,SH);return ctx.getImageData(0,0,SW,SH).data;};for(let d=0;d<4;d++){tg.clearRect(0,0,36,36);tg.drawImage(texture,[0,1,3,2][d]*36,(body==='female'?1:0)*36,36,36,0,0,36,36);const tex=tg.getImageData(0,0,36,36).data;for(let col=0;col<3;col++){const x=col*SW,y=d*SH,p=fitShirtPixels(read(template,x,y),read(base,x,y),tex),im=ctx.createImageData(SW,SH);im.data.set(p);g.putImageData(im,x,y);}}return atlas;}


// Preserve the original per-body, per-pose trousers geometry. Only the approved
// texture supplies visible color. Each leg run is sampled independently.
function fitPantsPixels(mask,base,tex){
 const w=192,h=256,tw=96,th=112,n=w*h;
 if(mask.length!==n*4||base.length!==n*4||tex.length!==tw*th*4)throw Error('Quadro da calça inválido');
 const valid=new Uint8Array(n),seen=new Uint8Array(n),keep=new Uint8Array(n),out=new Uint8ClampedArray(n*4);
 for(let y=119;y<235;y++)for(let x=10;x<182;x++){const i=y*w+x;if(mask[i*4+3]<112)continue;let near=false;for(let dy=-3;dy<=3&&!near;dy++)for(let dx=-3;dx<=3;dx++){if(base[((y+dy)*w+x+dx)*4+3]>=112){near=true;break;}}if(near)valid[i]=1;}
 const components=[];for(let i=0;i<n;i++){if(!valid[i]||seen[i])continue;const q=[i];seen[i]=1;for(let j=0;j<q.length;j++){const k=q[j],x=k%w;for(const z of [x>0?k-1:-1,x<w-1?k+1:-1,k-w,k+w])if(z>=0&&z<n&&valid[z]&&!seen[z]){seen[z]=1;q.push(z);}}components.push(q);}
 components.sort((a,b)=>b.length-a.length);const main=components[0]||[];
 if(main.length<100)throw Error('Silhueta da calça ausente');
 let l=w,r=-1,t=h,b=-1;for(const i of main){l=Math.min(l,i%w);r=Math.max(r,i%w);t=Math.min(t,Math.floor(i/w));b=Math.max(b,Math.floor(i/w));keep[i]=1;}
 for(const q of components.slice(1)){if(q.length<Math.max(20,main.length*.035))continue;let ql=w,qr=-1,qt=h,qb=-1;for(const i of q){ql=Math.min(ql,i%w);qr=Math.max(qr,i%w);qt=Math.min(qt,Math.floor(i/w));qb=Math.max(qb,Math.floor(i/w));}if(qb<t+29||qt>b+8||qr<l-12||ql>r+12)continue;for(const i of q)keep[i]=1;}
 t=h;b=-1;for(let i=0;i<n;i++)if(keep[i]){t=Math.min(t,Math.floor(i/w));b=Math.max(b,Math.floor(i/w));}
 function runs(width,yes){const a=[];for(let x=0;x<width;){if(!yes(x)){x++;continue;}const first=x;while(x<width&&yes(x))x++;a.push([first,x-1]);}return a;}
 const srcRows=Array.from({length:th},(_,y)=>runs(tw,x=>tex[(y*tw+x)*4+3]>=128));let st=srcRows.findIndex(a=>a.length),sb=th-1;while(sb>=0&&!srcRows[sb].length)sb--;if(st<0)throw Error('Textura da calça vazia');
 for(let y=t;y<=b;y++){const dst=runs(w,x=>keep[y*w+x]);if(!dst.length)continue;let sy=Math.round(st+(sb-st)*(y-t)/Math.max(1,b-t));if(!srcRows[sy].length){for(let d=1;d<th;d++){if(srcRows[sy-d]?.length){sy-=d;break;}if(srcRows[sy+d]?.length){sy+=d;break;}}}const sr=srcRows[sy],lo=sr[0][0],hi=sr.at(-1)[1],dl=dst[0][0],dr=dst.at(-1)[1];
 for(let j=0;j<dst.length;j++){const [a,z]=dst[j],matching=dst.length===sr.length&&dst.length<=2;for(let x=a;x<=z;x++){let sx=matching?Math.round(sr[j][0]+(sr[j][1]-sr[j][0])*(x-a)/Math.max(1,z-a)):Math.round(lo+(hi-lo)*(x-dl)/Math.max(1,dr-dl));if(tex[(sy*tw+sx)*4+3]<128){let near=lo,dist=Infinity;for(const [u,v] of sr){const q=Math.max(u,Math.min(v,sx));if(Math.abs(q-sx)<dist){dist=Math.abs(q-sx);near=q;}}sx=near;}const p=(sy*tw+sx)*4,i=(y*w+x)*4;out.set([tex[p],tex[p+1],tex[p+2],255],i);}}}
 return out;
}
function buildPantsAtlas(base,template,texture){const atlas=document.createElement('canvas');atlas.width=3*SW;atlas.height=4*SH;const g=atlas.getContext('2d'),ctx=canvas().getContext('2d',{willReadFrequently:true});const tc=document.createElement('canvas');tc.width=96;tc.height=112;const tg=tc.getContext('2d',{willReadFrequently:true});const read=(im,x,y)=>{ctx.clearRect(0,0,SW,SH);ctx.drawImage(im,x,y,SW,SH,0,0,SW,SH);return ctx.getImageData(0,0,SW,SH).data;};for(let d=0;d<4;d++)for(let col=0;col<3;col++){const x=col*SW,y=d*SH;tg.clearRect(0,0,96,112);tg.drawImage(texture,col*96,d*112,96,112,0,0,96,112);const tex=tg.getImageData(0,0,96,112).data,p=fitPantsPixels(read(template,x,y),read(base,x,y),tex),im=ctx.createImageData(SW,SH);im.data.set(p);g.putImageData(im,x,y);}return atlas;}


// Boots are an independent raster overlay. Fit the approved art only to the
// corresponding native foot silhouettes; never copy the old boot's RGB.
function fitBootsPixels(mask,base,tex,dir='down',col=0){
 const w=192,h=256,tw=96,th=80,n=w*h;
 if(mask.length!==n*4||base.length!==n*4||tex.length!==tw*th*4)throw Error('Quadro das botas inválido');
 const valid=new Uint8Array(n),seen=new Uint8Array(n),keep=new Uint8Array(n),out=new Uint8ClampedArray(n*4);
 for(let y=181;y<253;y++)for(let x=7;x<185;x++){const i=y*w+x;if(mask[i*4+3]<112)continue;let near=false;for(let dy=-4;dy<=4&&!near;dy++)for(let dx=-4;dx<=4;dx++){const yy=y+dy,xx=x+dx;if(yy>=h||xx>=w||yy<0||xx<0)continue;if(base[(yy*w+xx)*4+3]>=112){near=true;break;}}if(near)valid[i]=1;}
 const parts=[];for(let i=0;i<n;i++){if(!valid[i]||seen[i])continue;const q=[i];seen[i]=1;for(let j=0;j<q.length;j++){const k=q[j],x=k%w;for(const z of [x>0?k-1:-1,x<w-1?k+1:-1,k-w,k+w])if(z>=0&&z<n&&valid[z]&&!seen[z]){seen[z]=1;q.push(z);}}parts.push(q);}
 parts.sort((a,b)=>b.length-a.length);const biggest=parts[0]?.length||0;if(biggest<30)throw Error('Silhueta das botas ausente');
 const bounds=(indices,width)=>{let l=width,r=-1,t=Infinity,b=-1;for(const i of indices){const x=i%width,y=Math.floor(i/width);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}return {l,r,t,b};};
 const dstParts=parts.filter(p=>p.length>=Math.max(18,biggest*.035));for(const p of dstParts)for(const i of p)keep[i]=1;
 const source=[];for(let j=0;j<tw*th;j++)if(tex[j*4+3]>=128)source.push(j);if(source.length<30)throw Error('Textura das botas vazia');const bb=bounds(source,tw);
 // Split two neighboring boots at the lowest-coverage central column. Even
 // overlapping source boots retain separate material and cuff placement.
 const hist=new Int32Array(tw);for(const j of source)hist[j%tw]++;
 let cut=Math.round((bb.l+bb.r)/2),best=Infinity;for(let x=Math.floor(bb.l+(bb.r-bb.l)*.37);x<=Math.ceil(bb.l+(bb.r-bb.l)*.63);x++){const score=hist[x]+.25*Math.abs(x-(bb.l+bb.r)/2);if(score<best){best=score;cut=x;}}
 const halves=[source.filter(i=>i%tw<=cut),source.filter(i=>i%tw>cut)];const profile=(dir==='left'||dir==='right')&&col===0;
 function transfer(indices,srcIndices){if(!srcIndices.length)srcIndices=source;const a=bounds(indices,w),b=bounds(srcIndices,tw),rows=Array.from({length:th},()=>[]),targetRows=Array.from({length:h},()=>[]);for(const i of srcIndices)rows[Math.floor(i/tw)].push(i%tw);for(const i of indices)targetRows[Math.floor(i/w)].push(i%w);
 for(let y=a.t;y<=a.b;y++){const dx=targetRows[y];if(!dx.length)continue;dx.sort((u,v)=>u-v);let sy=Math.round(b.t+(b.b-b.t)*(y-a.t)/Math.max(1,a.b-a.t));if(!rows[sy].length)for(let off=1;off<th;off++){if(rows[sy-off]?.length){sy-=off;break;}if(rows[sy+off]?.length){sy+=off;break;}}const sx=rows[sy];sx.sort((u,v)=>u-v);for(let j=0;j<dx.length;j++){const k=sx[Math.round(j*(sx.length-1)/Math.max(1,dx.length-1))],p=(sy*tw+k)*4,i=(y*w+dx[j])*4;out.set([tex[p],tex[p+1],tex[p+2],255],i);}}}
 const main=dstParts.filter(p=>p.length>=biggest*.24).sort((a,b)=>bounds(a,w).l-bounds(b,w).l);
 if(main.length===2){transfer(main[0],halves[0]);transfer(main[1],halves[1]);for(const p of dstParts)if(!main.includes(p)){const a=bounds(p,w);transfer(p,halves[(a.l+a.r)/2<(bounds(main[0],w).r+bounds(main[1],w).l)/2?0:1]);}}
 else if(profile){transfer(dstParts.flat(),halves[dir==='left'?0:1]);}
 else{transfer(dstParts.flat(),source);}
 return out;
}
function buildBootsAtlas(base,template,texture){const atlas=document.createElement('canvas');atlas.width=3*SW;atlas.height=4*SH;const g=atlas.getContext('2d'),ctx=canvas().getContext('2d',{willReadFrequently:true});const tc=document.createElement('canvas');tc.width=96;tc.height=80;const tg=tc.getContext('2d',{willReadFrequently:true});const read=(im,x,y)=>{ctx.clearRect(0,0,SW,SH);ctx.drawImage(im,x,y,SW,SH,0,0,SW,SH);return ctx.getImageData(0,0,SW,SH).data;};for(let d=0;d<4;d++)for(let col=0;col<3;col++){const x=col*SW,y=d*SH;tg.clearRect(0,0,96,80);tg.drawImage(texture,col*96,d*80,96,80,0,0,96,80);const tex=tg.getImageData(0,0,96,80).data,p=fitBootsPixels(read(template,x,y),read(base,x,y),tex,dirs[d],col),im=ctx.createImageData(SW,SH);im.data.set(p);g.putImageData(im,x,y);}return atlas;}


// Cloth backpack: the approved raster supplies all visible RGB. The old
// layers supply only per-pose placement, not appearance.
function bagComponent(mask,x0,x1,y0,y1){
 const w=192,h=256,seen=new Uint8Array(w*h);let best=[];
 const yes=i=>{const x=i%w,y=Math.floor(i/w);return x>=x0&&x<x1&&y>=y0&&y<y1&&mask[i*4+3]>=120;};
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=y*w+x;if(seen[i]||!yes(i))continue;const q=[i];seen[i]=1;for(let j=0;j<q.length;j++){const k=q[j];for(const z of [k-1,k+1,k-w,k+w])if(z>=0&&z<w*h&&!seen[z]&&yes(z)){seen[z]=1;q.push(z);}}if(q.length>best.length)best=q;}
 if(best.length<20)return null;let l=w,r=0,t=h,b=0;for(const i of best){l=Math.min(l,i%w);r=Math.max(r,i%w);t=Math.min(t,Math.floor(i/w));b=Math.max(b,Math.floor(i/w));}return {l,r,t,b,pixels:best};
}
function fitBagPixels(mask,views,dir,layer){
 const w=192,h=256,tw=128,th=160,out=new Uint8ClampedArray(w*h*4);
 if(mask.length!==out.length||views.length!==4||views.some(v=>v.length!==tw*th*4))throw Error('Quadro da mochila inválido');
 const front=layer==='bag'&&dir==='down',back=layer==='bag'&&dir==='up',profile=layer==='bag_back'&&(dir==='left'||dir==='right');
 if(!front&&!back&&!profile)return out;
 const specs=front?[[2,50,96],[3,96,145]]:back?[[0,42,151]]:dir==='left'?[[1,80,155]]:[[1,37,112]];
 for(const [view,x0,x1] of specs){
  const c=bagComponent(mask,x0,x1,65,157);if(!c)throw Error('Encaixe da mochila ausente: '+dir+' '+layer);
  const tex=views[view];let sl=tw,sr=-1,st=th,sb=-1;for(let y=0;y<th;y++)for(let x=0;x<tw;x++)if(tex[(y*tw+x)*4+3]>=128){sl=Math.min(sl,x);sr=Math.max(sr,x);st=Math.min(st,y);sb=Math.max(sb,y);}if(sr<sl)throw Error('Textura da mochila vazia');
  if(front){
   // Map each strap along its own fitted silhouette. The space between
   // straps remains transparent, including over the shirt.
   const rows=new Map();for(const i of c.pixels){const y=Math.floor(i/w),x=i%w;const row=rows.get(y)||[w,-1];row[0]=Math.min(row[0],x);row[1]=Math.max(row[1],x);rows.set(y,row);}
   for(const i of c.pixels){const x=i%w,y=Math.floor(i/w),[l,r]=rows.get(y),sy=Math.round(st+(sb-st)*(y-c.t)/Math.max(1,c.b-c.t));let a=tw,z=-1;for(let sx=sl;sx<=sr;sx++)if(tex[(sy*tw+sx)*4+3]>=128){a=Math.min(a,sx);z=Math.max(z,sx);}if(z<a)continue;let sx=Math.round(a+(z-a)*(x-l)/Math.max(1,r-l));if(tex[(sy*tw+sx)*4+3]<128){let best=-1,dist=Infinity;for(let k=a;k<=z;k++)if(tex[(sy*tw+k)*4+3]>=128&&Math.abs(k-sx)<dist){best=k;dist=Math.abs(k-sx);}if(best<0)continue;sx=best;}const p=(sy*tw+sx)*4;out.set([tex[p],tex[p+1],tex[p+2],255],i*4);}
  }else{
   // Preserve the complete new bag silhouette and the opening of the side
   // strap, anchored to the original torso. The left view mirrors the right.
   for(let y=c.t;y<=c.b;y++)for(let x=c.l;x<=c.r;x++){const u=(x-c.l)/Math.max(1,c.r-c.l),sx=Math.round(sl+(sr-sl)*(profile&&dir==='left'?1-u:u)),sy=Math.round(st+(sb-st)*(y-c.t)/Math.max(1,c.b-c.t)),p=(sy*tw+sx)*4,i=(y*w+x)*4;if(tex[p+3]>=128)out.set([tex[p],tex[p+1],tex[p+2],255],i);}
  }
 }
 return out;
}
function buildBagAtlas(template,texture,layer){const atlas=document.createElement('canvas');atlas.width=3*SW;atlas.height=4*SH;const g=atlas.getContext('2d'),ctx=canvas().getContext('2d',{willReadFrequently:true});const tc=document.createElement('canvas');tc.width=128;tc.height=160;const tg=tc.getContext('2d',{willReadFrequently:true}),views=[];for(let i=0;i<4;i++){tg.clearRect(0,0,128,160);tg.drawImage(texture,i*128,0,128,160,0,0,128,160);views.push(tg.getImageData(0,0,128,160).data);}for(let d=0;d<4;d++)for(let col=0;col<3;col++){const x=col*SW,y=d*SH;ctx.clearRect(0,0,SW,SH);ctx.drawImage(template,x,y,SW,SH,0,0,SW,SH);const p=fitBagPixels(ctx.getImageData(0,0,SW,SH).data,views,dirs[d],layer),im=ctx.createImageData(SW,SH);im.data.set(p);g.putImageData(im,x,y);}return atlas;}

function load(fetcher=fetch,decoder=decode){if(pending)return pending;pending=(async()=>{const r=await fetcher('/assets/characters-v3/hq/manifest.json?v=2');if(!r.ok)throw Error('Pacote de personagens indisponível');const pack=await r.json();const [texture,pantsTexture,bagTexture]=await Promise.all([decoder(gearRoot+'cloth-shirt-v1/shirt-8.webp?v=1'),decoder(gearRoot+'cloth-pants-v1/pants-texture.webp?v=1'),decoder(gearRoot+'cloth-bag-v1/bag-views.webp?v=1')]);if(typeof document!=='undefined'&&!size(bagTexture,512,160))throw Error('Arte da mochila inválida');if(typeof document!=='undefined'&&!size(pantsTexture,288,448))throw Error('Arte da calça inválida');if(typeof document!=='undefined'&&!size(texture,144,72))throw Error('Arte da camisa inválida');const all=await Promise.all(bodies.map(async b=>{const p=pack[b];if(!p||!validAnchors(p.anchors)||typeof p.base!=='string'||typeof p.hair!=='string')throw Error('Âncoras inválidas '+b);const [base,hair,...layers]=await Promise.all([decoder(p.base),decoder(p.hair),...garmentSlots.map(slot=>decoder(slot==='head'?gearRoot+'cloth-v3/'+b+'-head.svg?v=1':gearRoot+b+'/'+slot+'.webp?v=1'))]);if(!size(base,3*SW,4*SH)||!size(hair,5*SW,4*SH))throw Error('Dimensões inválidas '+b);if(layers.some(im=>!size(im,3*SW,4*SH)))throw Error('Equipamento incompatível '+b);const gear=Object.fromEntries(garmentSlots.map((slot,i)=>[slot,layers[i]]));if(typeof document!=='undefined'){const bootsTexture=await decoder(gearRoot+'cloth-boots-v1/'+b+'-boots.webp?v=1');if(!size(bootsTexture,288,320))throw Error('Arte das botas inválida '+b);gear.boots=buildBootsAtlas(base,gear.boots,bootsTexture);gear.shirt=buildShirtAtlas(b,base,gear.shirt,texture);gear.pants=buildPantsAtlas(base,gear.pants,pantsTexture);gear.bag=buildBagAtlas(gear.bag,bagTexture,'bag');gear.bag_back=buildBagAtlas(gear.bag_back,bagTexture,'bag_back');}return [b,{base,hair,anchors:p.anchors,gear,shirtTexture:texture}];}));for(const [b,p] of all)loaded.set(b,p);return bodies.slice();})().catch(e=>{pending=null;throw e;});return pending;}
function canvas(){const c=document.createElement('canvas');c.width=SW;c.height=SH;return c;}
function tile(look,dir,col,equipment){const body=bodies.includes(look.body)?look.body:'male',p=loaded.get(body),di=Math.max(0,dirs.indexOf(dir)),outfit=visualSet(body,equipment),plan=outfit?{behind:[],front:[],hideHair:outfit.hideHair}:layerPlan(equipment),style=plan.hideHair?-1:styles.indexOf(look.hairStyle),key=[body,di,col,look.skin,style,look.hairColor,outfit?.id||'',...plan.front].join('|');if(!p)return null;if(cache.has(key))return cache.get(key);
 const c=canvas(),g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;g.drawImage(p.base,col*SW,di*SH,SW,SH,0,0,SW,SH);
 if(look.skin&&look.skin!=='original'){const im=g.getImageData(0,0,SW,SH);recolorSkin(im.data,look.skin);g.putImageData(im,0,0);}
 if(style>=0){const hc=canvas(),hg=hc.getContext('2d',{willReadFrequently:true});hg.imageSmoothingEnabled=false;hg.drawImage(p.hair,style*SW,di*SH,SW,SH,0,0,SW,SH);if(look.hairColor!=='brown'){const im=hg.getImageData(0,0,SW,SH);recolorHair(im.data,look.hairColor);hg.putImageData(im,0,0);}const a=hairPlacement(p.anchors,di,col);g.drawImage(hc,Math.round(S*a.x),Math.round(S*a.y),Math.round(SW*a.scale),Math.round(SH*a.scale));}
 const dressed=canvas(),dg=dressed.getContext('2d');dg.imageSmoothingEnabled=false;const layer=slot=>dg.drawImage(p.gear[slot],col*SW,di*SH,SW,SH,0,0,SW,SH);if(outfit?.behind)dg.drawImage(outfit.behind,col*SW,di*SH,SW,SH,0,0,SW,SH);for(const slot of plan.behind)layer(slot);dg.drawImage(c,0,0);for(const slot of plan.front)layer(slot);if(outfit)dg.drawImage(outfit.front,col*SW,di*SH,SW,SH,0,0,SW,SH);if(cache.size>=96)cache.delete(cache.keys().next().value);cache.set(key,dressed);return dressed;
}
const registeredShirts=new Map();
function drawRegisteredShirtV2(g,look,key,original,w,h){const p=loaded.get(look.body==='female'?'female':'male');return !!root.IlhamaShirtPoseV2?.draw(g,p?.shirtTexture,key,original,w,h);}
function drawRegisteredShirt(g,look,dir,frame,fit){
 const body=look.body==='female'?'female':'male',p=loaded.get(body),di=dirs.indexOf(dir),col=frame===0?0:1;
 if(!p||di<0||!p.gear.shirt||!fit||fit.width<8||fit.height<8)return false;
 const key=body+'/'+di+'/'+col;let src=registeredShirts.get(key);
 if(!src){const c=canvas(),ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(p.gear.shirt,col*SW,di*SH,SW,SH,0,0,SW,SH);const a=ctx.getImageData(0,0,SW,SH).data;let l=SW,r=-1,t=SH,b=-1;for(let y=0;y<SH;y++)for(let x=0;x<SW;x++)if(a[(y*SW+x)*4+3]>32){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}if(r<l||b<t)return false;src={c,l,t,w:r-l+1,h:b-t+1};registeredShirts.set(key,src);}
 g.drawImage(src.c,src.l,src.t,src.w,src.h,fit.x,fit.y,fit.width,fit.height);return true;
}
/* Sample only the already fitted, original cloth pants pixels. Map individual
   visible lower-body runs independently so transparent leg gaps stay transparent. */
const registeredPants=new Map();
function drawRegisteredPants(g,look,dir,frame,fit,slot='pants'){
 const body=look.body==='female'?'female':'male',p=loaded.get(body),di=dirs.indexOf(dir),col=frame===0?0:1;
 if(!p||di<0||!['pants','boots'].includes(slot)||!p.gear[slot]||!fit||!fit.rows.length)return false;
 const key=slot+'/'+body+'/'+di+'/'+col;let src=registeredPants.get(key);
 if(!src){const c=canvas(),ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(p.gear[slot],col*SW,di*SH,SW,SH,0,0,SW,SH);const data=ctx.getImageData(0,0,SW,SH).data,rows=[];for(let y=0;y<SH;y++){const runs=[];for(let x=0;x<SW;){if(data[(y*SW+x)*4+3]<64){x++;continue;}const l=x;while(x<SW&&data[(y*SW+x)*4+3]>=64)x++;runs.push([l,x-1]);}if(runs.length)rows.push({y,runs});}if(!rows.length)return false;src={data,rows};registeredPants.set(key,src);}
 const im=g.createImageData(fit.w,fit.h);let painted=0;
 for(const row of fit.rows){const s=src.rows[Math.round((src.rows.length-1)*(row.y-fit.top)/Math.max(1,fit.bottom-fit.top))],r=s.runs,dst=row.runs;if(!r.length||!dst.length)continue;
  const lo=r[0][0],hi=r[r.length-1][1],dl=dst[0][0],dr=dst[dst.length-1][1];
  for(let j=0;j<dst.length;j++){const [l,z]=dst[j];const pair=r.length===dst.length&&r.length<=2?r[j]:null;
   for(let x=l;x<=z;x++){let sx=pair?Math.round(pair[0]+(pair[1]-pair[0])*(x-l)/Math.max(1,z-l)):Math.round(lo+(hi-lo)*(x-dl)/Math.max(1,dr-dl));
    if(!r.some(([u,v])=>sx>=u&&sx<=v)){let nearest=lo,dist=Infinity;for(const [u,v] of r){const q=Math.max(u,Math.min(v,sx));if(Math.abs(q-sx)<dist){nearest=q;dist=Math.abs(q-sx);}}sx=nearest;}
    const i=(s.y*SW+sx)*4,k=(row.y*fit.w+x)*4;im.data.set(src.data.subarray(i,i+4),k);painted++;
   }
  }
 }
 if(!painted)return false;g.putImageData(im,0,0);return true;
}
function drawRegisteredBoots(g,look,dir,frame,fit){return drawRegisteredPants(g,look,dir,frame,fit,'boots');}
/* Keep bag artwork and transparent strap openings from the original fitted atlas.
   Register the whole cell relative to the source shirt bounding box so side bags
   may extend beyond the silhouette while straps remain aligned with the torso. */
const registeredBagAnchors=new Map();
function drawRegisteredBag(g,look,dir,frame,fit,layer){
 const body=look.body==='female'?'female':'male',p=loaded.get(body),di=dirs.indexOf(dir),col=frame===0?0:1;
 if(!p||di<0||!['bag','bag_back'].includes(layer)||!p.gear[layer]||!p.gear.shirt||!fit)return false;
 const expected=(dir==='left'||dir==='right')?'bag_back':'bag';if(layer!==expected)return true;
 const key=body+'/'+di+'/'+col;let src=registeredBagAnchors.get(key);
 if(!src){const c=canvas(),ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(p.gear.shirt,col*SW,di*SH,SW,SH,0,0,SW,SH);const data=ctx.getImageData(0,0,SW,SH).data;let l=SW,r=-1,t=SH,b=-1;
  for(let y=0;y<SH;y++)for(let x=0;x<SW;x++)if(data[(y*SW+x)*4+3]>64){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
  if(r<=l||b<=t)return false;src={l,t,w:r-l+1,h:b-t+1};registeredBagAnchors.set(key,src);
 }
 const sx=Math.max(.45,Math.min(1.6,fit.width/src.w)),sy=Math.max(.45,Math.min(1.6,fit.height/src.h));
 const x=Math.round(fit.x-src.l*sx),y=Math.round(fit.y-src.t*sy);
 g.drawImage(p.gear[layer],col*SW,di*SH,SW,SH,x,y,Math.round(SW*sx),Math.round(SH*sy));return true;
}
function drawRegisteredHood(g,look,dir,cx,top,span){
 const p=loaded.get(look.body==='female'?'female':'male'),di=dirs.indexOf(dir);if(!p||di<0||!p.gear.head||!Number.isFinite(span)||span<12)return false;
 const [ax,ay,aw]=p.anchors[di][0],s=Math.max(.65,Math.min(1.35,span/(aw*S)));
 g.drawImage(p.gear.head,0,di*SH,SW,SH,Math.round(cx-ax*S*s),Math.round(top-ay*S*s),Math.round(SW*s),Math.round(SH*s));return true;
}
function drawRegisteredHair(g,look,dir,cx,top,span){const p=loaded.get(look.body==='female'?'female':'male'),di=dirs.indexOf(dir),style=styles.indexOf(look.hairStyle);if(!p||di<0||style<0||!Number.isFinite(span)||span<12)return false;const hc=canvas(),hg=hc.getContext('2d',{willReadFrequently:true});hg.drawImage(p.hair,style*SW,di*SH,SW,SH,0,0,SW,SH);if(look.hairColor!=='brown'){const a=hg.getImageData(0,0,SW,SH);recolorHair(a.data,look.hairColor);hg.putImageData(a,0,0);}const [ax,ay,aw]=p.anchors[di][0],s=Math.max(.65,Math.min(1.35,span/(aw*S)));g.drawImage(hc,Math.round(cx-ax*S*s),Math.round(top-ay*S*s),Math.round(SW*s),Math.round(SH*s));return true;}
function draw(g,look,dir,action,frame,x,y,h,equipment,resolve){if(!loaded.has(look?.body||'male'))return false;const R=root.IlhamaCollectionAtlas;if(action==='collect'&&!equipment?.visualSet&&R?.collectionReady(look,equipment)){if(Math.floor(Number(frame)||0)%3===1&&R.drawCollection(g,look,dir,x,y,h))return true;action='idle';frame=0;}const p=poseIndex(action,frame,dir),c=tile(look,dir,p.col,equipment);if(!c)return false;const w=h*W/H,base=()=>{g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.translate(Math.round(x),Math.round(y));if(p.flip)g.scale(-1,1);g.drawImage(c,Math.round(-w/2),Math.round(-h*123/H),Math.round(w),Math.round(h));g.restore();return true;};
 // Tool gameplay remains available via the current attachment renderer.
 const A=root.IlhamaAttachments,pose=collectPose(action,frame,dir);g.save();try{if(pose.scale!==1){g.translate(x,y);g.transform(1,0,pose.lean,pose.scale,0,0);g.translate(-x,-y);}if(A&&equipment&&typeof resolve==='function'){const items=attachmentPlan(look.body||'male',dir,action,frame,x,y,h,equipment),skin=visualWeapon(equipment);if(skin)for(const item of items)if(item.id===equipment.main)item.asset='@visualWeapon';return A.compose(g,items,id=>id==='@visualWeapon'?skin:resolve(id),base);}return base();}finally{g.restore();}}
const api={drawRegisteredHair,drawRegisteredHood,drawRegisteredShirt,drawRegisteredShirtV2,drawRegisteredPants,drawRegisteredBoots,drawRegisteredBag,visualRevision:()=>visualVersion,fitBagPixels,fitBootsPixels,fitPantsPixels,fitShirtPixels,selected,itemIcon,layerPlan,poseIndex,handSocket,handBehind,collectPose,repairSleeve,attachmentPlan,hairPlacement,recolorSkin,recolorHair,validAnchors,load,draw,ready:b=>loaded.has(b),styles,dirs,sourceWidth:SW,sourceHeight:SH};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaNewCharacters=api;
})(typeof window==='undefined'?globalThis:window);
