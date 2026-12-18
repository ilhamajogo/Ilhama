/* Rustic modular surfaces, world-aligned and cached for mobile. */
(function(root){'use strict';

const hqImages=new Map();let hqMeta={},hqComplements={},hqPending=null;
function hqAddress(entry){if(!entry||!Number.isInteger(entry.atlas)||!Array.isArray(entry.rect))return null;const row=Math.floor(entry.rect[1]/96),col=Math.floor(entry.rect[0]/96);if(row<0||row>8||col<0||col>3)return null;const half=row<5?0:1;return {key:entry.atlas+'-'+half,index:(row-(half?5:0))*4+col};}
function rectValid(rect,size){return Array.isArray(rect)&&rect.length===4&&rect.every(Number.isInteger)&&rect[0]>=0&&rect[1]>=0&&rect[2]>0&&rect[3]>0&&rect[0]+rect[2]<=size[0]&&rect[1]+rect[3]<=size[1];}
function imageReady(im){return !!(im?.complete&&im.naturalWidth&&im.naturalHeight);}
function loadHQ(fetcher=root.fetch?.bind(root),decoder=null){if(hqPending)return hqPending;if(!fetcher)return Promise.resolve(false);const decode=decoder||((url)=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error(url));im.src=url;}));hqPending=(async()=>{const base='/assets/editor-hq/';const [a,b]=await Promise.all(['manifest.json','complements.json'].map(async f=>{const r=await fetcher(base+f+'?v=1');if(!r.ok)throw Error(f);return r.json();}));hqMeta=a;hqComplements=b;const jobs=[...Object.entries(a).map(([key,m])=>({key,name:'harbor-'+key,m})),...Object.entries(b).map(([key,m])=>({key,name:key,m}))];const results=await Promise.allSettled(jobs.map(async ({key,name,m})=>{const im=await decode(base+name+'.webp?v=1');if((im.naturalWidth||im.width)!==m.size[0]||(im.naturalHeight||im.height)!==m.size[1])throw Error('Dimensões '+name);hqImages.set(key,im);}));const ok=results.every(r=>r.status==='fulfilled');if(!ok)hqPending=null;return ok;})().catch(e=>{console.warn('Atlas HQ:',e.message);hqPending=null;return false;});return hqPending;}
let mountainImage=null,mountainPending=null;
function loadMountains(force=false){if(force){mountainImage=null;mountainPending=null;}if(imageReady(mountainImage))return Promise.resolve(true);if(mountainPending)return mountainPending;if(typeof root.Image!=='function')return Promise.resolve(false);const load=url=>new Promise(resolve=>{const im=new root.Image();im.onload=()=>resolve(im.naturalWidth===1448&&im.naturalHeight===1086?im:null);im.onerror=()=>resolve(null);im.src=url;});mountainPending=(async()=>{mountainImage=await load('/assets/mountain-modules.png?v=1')||await load('/api/art/mountain-modules.png?v=1');return !!mountainImage;})().finally(()=>{mountainPending=null;});return mountainPending;}
function mountainsReady(){return imageReady(mountainImage);}
let wallImage=null,wallPending=null;
function wallsReady(){return imageReady(wallImage);}
function loadWalls(force=false){if(force){wallImage=null;wallPending=null;}if(wallsReady())return Promise.resolve(true);if(wallPending)return wallPending;if(typeof root.Image!=='function')return Promise.resolve(false);wallPending=new Promise(resolve=>{const im=new root.Image();im.onload=()=>{if(im.naturalWidth===1448&&im.naturalHeight===1086)wallImage=im;resolve(wallsReady());};im.onerror=()=>resolve(false);im.src='/api/art/barewalls.png?v=1'+(force?'&reload='+Date.now():'');}).finally(()=>{wallPending=null;});return wallPending;}
const fillRects=[[13,40,166,153],[199,40,152,153],[368,40,151,153],[536,40,144,153],[698,40,149,153],[868,40,150,153],[1034,40,150,153],[1203,40,151,153],[1373,40,151,153],[13,230,166,149],[199,230,152,149],[368,230,151,149],[536,230,144,149],[698,230,149,149],[868,230,150,149],[1034,230,150,149],[1203,230,151,149],[1373,230,151,149]];let fillImage=null,fillPending=null;
function fillsReady(){return imageReady(fillImage);}
function loadFills(force=false){if(force){fillImage=null;fillPending=null;}if(fillsReady())return Promise.resolve(true);if(fillPending)return fillPending;if(typeof root.Image!=='function')return Promise.resolve(false);fillPending=new Promise(resolve=>{const im=new root.Image();im.onload=()=>{if(im.naturalWidth===1536&&im.naturalHeight===1024)fillImage=im;resolve(fillsReady());};im.onerror=()=>resolve(false);im.src='/api/art/rockfill.png?v=1'+(force?'&reload='+Date.now():'');}).finally(()=>{fillPending=null;});return fillPending;}
function fillSprite(id){const r=/^rockfill_(\d{2})$/.exec(id);const rect=r&&fillRects[Number(r[1])-1];return rect&&fillsReady()?{im:fillImage,rect,hq:true}:null;}
function drawFills(g,tiles,n,camera,cell,tilt,width,height){const E=root.IlhamaExpansion;const x0=Math.max(0,Math.floor(camera.x)),y0=Math.max(0,Math.floor(camera.y)),x1=Math.min(n,Math.ceil(camera.x+width/cell)),y1=Math.min(n,Math.ceil(camera.y+height/(cell*tilt)));for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const id=tiles[y*n+x];if(E?.terrainCatalog[id]){const b=tileBox((x-camera.x)*cell,(y-camera.y)*cell*tilt,cell,tilt);const s=E.sprite(id);if(s)drawRegion(g,s,...b);continue;}if(!id?.startsWith('rockfill_'))continue;const s=fillSprite(id);if(!s)continue;const b=tileBox((x-camera.x)*cell,(y-camera.y)*cell*tilt,cell,tilt);drawRegion(g,s,...b);}}
function harborSprite(id){if(root.IlhamaExpansion?.assets[id])return root.IlhamaExpansion.sprite(id);const wall=root.IlhamaHarborCatalog?.[id]?.wallRect;if(wall)return wallsReady()?{im:wallImage,rect:wall,hq:true}:null;const mountain=root.IlhamaHarborCatalog?.[id]?.mountainRect;if(mountain)return mountainsReady()?{im:mountainImage,rect:mountain,hq:true}:null;const aliases={crate:'harbor_crate_closed_e',barrel:'harbor_barrel_upright_s'};const e=root.IlhamaHarborCatalog?.[aliases[id]||id],a=hqAddress(e);if(!a)return null;const m=hqMeta[a.key],im=hqImages.get(a.key),r=m?.rects?.[a.index];if(imageReady(im)&&rectValid(r,m.size))return {im,rect:r,hq:true};const old=root.IlhamaHarborAtlases?.[e.atlas];return imageReady(old)?{im:old,rect:e.rect,hq:false}:null;}
function namedSprite(id){for(const [key,m] of Object.entries(hqComplements)){const r=m.rects?.[id],im=hqImages.get(key);if(imageReady(im)&&rectValid(r,m.size))return {im,rect:r,hq:true};}return null;}
function drawRegion(g,s,x,y,w,h){g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(s.im,...s.rect,Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));g.restore();}
function artStatus(){return {loaded:hqImages.size,total:Object.keys(hqMeta).length+Object.keys(hqComplements).length};}

const cache=new Map(),rnd=(x,y,k=0)=>{const v=Math.sin(x*127.1+y*311.7+k*71.7)*43758.5453;return v-Math.floor(v);};
const wood=['#916038','#a97744','#bc8c53','#a46e3e','#c2965b','#98683b'];
const stones=['#a18c70','#b5a083','#c2ae90','#96846c','#baa68b','#aa977b'];
function texture(type,x,y){const key=type+':'+x+':'+y;if(cache.has(key))return cache.get(key);const c=document.createElement('canvas');const scale=type==='stone'?2:1;c.width=64*scale;c.height=48*scale;const g=c.getContext('2d');g.scale(scale,scale);g.imageSmoothingEnabled=false;
 if(type==='wood'){
 // Pixel clusters and hand-hewn plank variation, matching the original asset palette.
 const palette=['#a36b37','#b17a42','#936030','#bf8a4d','#a7733d','#b68449'];
 g.fillStyle='#4c321e';g.fillRect(0,0,64,48);
 const widths=[9,11,8,10,10];let yy=0;
 for(let j=0;j<widths.length;j++){const row=y*5+j,h=widths[j],offset=Math.floor(rnd(0,row,8)*77);
 for(let xx=0;xx<64;xx++){const wx=x*64+xx,board=Math.floor((wx+offset)/77),local=(wx+offset)%77,r=rnd(board,row,2),base=palette[Math.floor(r*palette.length)];
 if(local===0){g.fillStyle='#50321e';g.fillRect(xx,yy+1,1,h-2);continue;}
 g.fillStyle=base;g.fillRect(xx,yy+1,1,h-2);
 // Dithered woodgrain in irregular short clusters; continuous across map cells.
 for(let k=1;k<h-1;k++){const wave=Math.sin(wx*.09+row*1.9+k*.95)+Math.sin(wx*.22+k*.46+board)+rnd(Math.floor(wx/2),row,k)*.9;
 if(wave>1.55){g.fillStyle='#4d291b55';g.fillRect(xx,yy+k,1,1);}else if(wave<-.8){g.fillStyle='#f3c47d55';g.fillRect(xx,yy+k,1,1);}
 }
 g.fillStyle='#e7b06c';if(rnd(wx,row,9)>.27)g.fillRect(xx,yy+1,1,1);
 g.fillStyle='#694124';g.fillRect(xx,yy+h-2,1,1);
 if(local===4||local===73){g.fillStyle='#35281d';g.fillRect(xx,yy+3,1,2);g.fillRect(xx,yy+h-4,1,1);}
 if(local>18&&local<23&&r>.5){g.fillStyle='#634322';g.fillRect(xx,yy+Math.floor(h/2),1,2);}
 }
 yy+=h;
 }
 }
 else{g.fillStyle='#635341';g.fillRect(0,0,64,48);for(let j=0;j<6;j++){const row=y*6+j,yy=j*8;for(let i=0;i<8;i++){const step=11,phase=(row%2)*5,ix=Math.floor((x*64-phase)/step)+i,xx=ix*step+phase-x*64,r=rnd(ix,row);g.fillStyle=stones[Math.floor(r*stones.length)];g.beginPath();g.moveTo(xx+2,yy+1);g.lineTo(xx+8,yy+1);g.lineTo(xx+10,yy+3);g.lineTo(xx+9,yy+6);g.lineTo(xx+2,yy+7);g.lineTo(xx,yy+5);g.lineTo(xx,yy+3);g.closePath();g.fill();g.fillStyle='#e2cdb040';g.fillRect(xx+2,yy+1,6,1);g.fillStyle='#493e3344';g.fillRect(xx+2,yy+6,6,1);g.fillStyle='#f8e6c22b';g.fillRect(xx+3,yy+3,3,1);for(let sy=2;sy<6;sy+=.5)for(let sx=2;sx<9;sx+=.5){const n=rnd(ix*31+sx*2,row*19+sy*2,19);if(n<.16||n>.87){g.fillStyle=n<.16?'#493a2822':'#f5e6ca27';g.fillRect(xx+sx,yy+sy,.5,.5);}}}}}
 if(cache.size>=300)cache.delete(cache.keys().next().value);cache.set(key,c);return c;}
function tileBox(x,y,c,tilt){const l=Math.round(x),t=Math.round(y);return [l,t,Math.round(x+c)-l,Math.round(y+c*tilt)-t];}
// Rounded visual contours derived from neighboring tiles. No map data is modified.
const R=0.32,CORNERS={"nw":["n","w",-1,-1,0,0],"ne":["n","e",1,-1,1,0],"se":["s","e",1,1,1,1],"sw":["s","w",-1,1,0,1]},SIDES={"n":[0,-1,"nw","ne"],"e":[1,0,"ne","se"],"s":[0,1,"se","sw"],"w":[-1,0,"sw","nw"]};
function floorLayout(tiles,n,covered=new Set()){
 const valid=(x,y)=>x>=0&&y>=0&&x<n&&y<n,has=(x,y)=>covered.has(x+','+y),stoneAt=(x,y)=>valid(x,y)&&tiles[y*n+x]==='cobble'&&!has(x,y);
 const natural=(x,y)=>valid(x,y)&&!has(x,y)&&['forest','dirt','sand'].includes(tiles[y*n+x]);
 const patchAt=(x,y,c)=>{const [, ,dx,dy]=CORNERS[c];return natural(x,y)&&stoneAt(x+dx,y)&&stoneAt(x,y+dy)&&stoneAt(x+dx,y+dy);};
 const flip=(c,s)=>s==='n'||s==='s'?(c[0]==='n'?'s':'n')+c[1]:c[0]+(c[1]==='w'?'e':'w');
 const result=[];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  if(stoneAt(x,y)){
   const border={},round={},trim={};
   for(const [s,[dx,dy]] of Object.entries(SIDES))border[s]=!stoneAt(x+dx,y+dy)&&!has(x+dx,y+dy);
   for(const [c,[a,b]] of Object.entries(CORNERS))round[c]=border[a]&&border[b];
   for(const [s,[dx,dy,a,b]] of Object.entries(SIDES))trim[s]=[a,b].map(c=>round[c]||patchAt(x+dx,y+dy,flip(c,s)));
   const ground=Object.keys(SIDES).map(s=>SIDES[s]).filter(([dx,dy])=>natural(x+dx,y+dy)).map(([dx,dy])=>tiles[(y+dy)*n+x+dx]);
   const under=ground.sort((a,b)=>ground.filter(v=>v===b).length-ground.filter(v=>v===a).length)[0]||'dirt';
   result.push({x,y,border,round,trim,under});
  }else if(natural(x,y)){
   const patches=Object.keys(CORNERS).filter(c=>patchAt(x,y,c));
   if(patches.length)result.push({x,y,patches});
  }
 }
 return result;
}
function cornerPoints(c){
 const [,,, ,x,y]=CORNERS[c],a=[x+(x?-R:R),y],b=[x,y+(y?-R:R)];return {v:[x,y],a,b};
}
function floorOutline(g,round){
 g.moveTo(round.nw?R:0,0);g.lineTo(round.ne?1-R:1,0);if(round.ne)g.quadraticCurveTo(1,0,1,R);
 g.lineTo(1,round.se?1-R:1);if(round.se)g.quadraticCurveTo(1,1,1-R,1);
 g.lineTo(round.sw?R:0,1);if(round.sw)g.quadraticCurveTo(0,1,0,1-R);
 g.lineTo(0,round.nw?R:0);if(round.nw)g.quadraticCurveTo(0,0,R,0);g.closePath();
}
function floorEdge(g,p){
 const points={n:[[0,0],[1,0]],e:[[1,0],[1,1]],s:[[1,1],[0,1]],w:[[0,1],[0,0]]};
 for(const s of Object.keys(SIDES))if(p.border[s]){
  const [a,b]=points[s],t=p.trim[s],lerp=(k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
  g.moveTo(...lerp(t[0]?R:0));g.lineTo(...lerp(t[1]?1-R:1));
 }
 for(const c of Object.keys(CORNERS))if(p.round[c]){const {v,a,b}=cornerPoints(c);g.moveTo(...a);g.quadraticCurveTo(...v,...b);}
}
function floorStroke(g){
 g.lineCap='round';g.lineJoin='round';
 for(const [w,col] of [[.135,'#5c5142'],[.086,'#a28d70'],[.028,'#c9b69a']]){g.lineWidth=w;g.strokeStyle=col;g.stroke();}
}
function stone(g,x,y,cell,tilt,p){
 const b=tileBox(x,y,cell,tilt);if(b[2]<=0||b[3]<=0)return;
 const tex=texture('stone',p.x,p.y);
 if(!p.border&&!p.patches){const all={n:true,e:true,s:true,w:true};p={...p,border:all,round:{nw:true,ne:true,se:true,sw:true},trim:{n:[true,true],e:[true,true],s:[true,true],w:[true,true]}};}
 if(p.border&&!Object.values(p.border).some(Boolean)){g.drawImage(tex,...b);return;}
 g.save();g.translate(b[0],b[1]);g.scale(b[2],b[3]);g.beginPath();
 if(p.patches){for(const c of p.patches){const {v,a,b}=cornerPoints(c);g.moveTo(...v);g.lineTo(...a);g.quadraticCurveTo(...v,...b);g.closePath();}}
 else floorOutline(g,p.round);
 g.save();g.clip();g.drawImage(tex,0,0,1,1);g.restore();g.beginPath();
 if(p.patches){for(const c of p.patches){const {v,a,b}=cornerPoints(c);g.moveTo(...a);g.quadraticCurveTo(...v,...b);}}
 else floorEdge(g,p);
 floorStroke(g);g.restore();
}
function deckSupport(g,x,y,cell,tilt,p,edge){const h=cell*tilt;
 if(edge.s){const bottom=y+h;g.fillStyle='#50351f';g.fillRect(x,bottom-1,cell,cell*.18);g.fillStyle='#926338';g.fillRect(x,bottom,cell,cell*.055);g.fillStyle='#38291d';g.fillRect(x,bottom+cell*.15,cell,2);
 if(p.x%2===0){const px=x+cell*.13,w=cell*.15;g.fillStyle='#59402a';g.fillRect(px,bottom+cell*.07,w,cell*.48);g.fillStyle='#a77a49';g.fillRect(px+2,bottom+cell*.07,w*.4,cell*.43);g.strokeStyle='#8fcecf77';g.lineWidth=1.5;g.beginPath();g.ellipse(px+w*.5,bottom+cell*.52,w*.9,cell*.06,0,0,Math.PI*2);g.stroke();}}
}
function deck(g,x,y,cell,tilt,p,edge={}){const h=cell*tilt,b=tileBox(x,y,cell,tilt);if(b[2]<=0||b[3]<=0)return;
 const high=hqImages.get('wood-hq'),source=imageReady(high)?high:root.IlhamaMerchantWood;if(imageReady(source)&&source.naturalWidth%3===0&&source.naturalHeight%3===0){const tw=source.naturalWidth/3,th=source.naturalHeight/3,sx=((p.x%3)+3)%3*tw,sy=((p.y%3)+3)%3*th;drawRegion(g,{im:source,rect:[sx,sy,tw,th]},...b);}else g.drawImage(texture('wood',p.x,p.y),...b);
 for(const side of ['w','e'])if(edge[side]){const w=Math.max(1,Math.round(cell*.055)),xx=side==='w'?b[0]:b[0]+b[2]-w;g.fillStyle='#76502e';g.fillRect(xx,b[1],w,b[3]);g.fillStyle='#d8a36a';g.fillRect(xx,b[1],Math.max(1,w*.22),b[3]);}}
function post(g,x,y,cell,tilt,p,edge){if(root.IlhamaFenceAtlas?.complete&&root.IlhamaFenceAtlas.naturalWidth){for(const side of ['n','s','w','e'])if(edge[side])rail(g,x,y,cell,tilt,side);return;}const h=cell*tilt;
 const pole=(px,py)=>{const w=cell*.13,ph=cell*.40;g.fillStyle='#3c2a1c55';g.beginPath();g.ellipse(px+3,py+2,w*.8,3,0,0,Math.PI*2);g.fill();
 g.fillStyle='#50331e';g.fillRect(px-w*.5,py-ph,w,ph+3);g.fillStyle='#9c6c3b';g.fillRect(px-w*.39,py-ph,w*.72,ph);g.fillStyle='#d0a167';g.fillRect(px-w*.30,py-ph+2,w*.18,ph-1);g.fillStyle='#6f4929';g.fillRect(px+w*.22,py-ph+2,w*.18,ph);
 g.fillStyle='#d5a972';g.beginPath();g.ellipse(px,py-ph,w*.5,w*.27,0,0,Math.PI*2);g.fill();g.strokeStyle='#865a35';g.lineWidth=1;g.beginPath();g.ellipse(px,py-ph,w*.31,w*.15,0,0,Math.PI*2);g.stroke();for(let j=0;j<3;j++){g.fillStyle=j%2?'#9b7647':'#e1bc7e';g.fillRect(px-w*.53,py-ph*.65+j*2,w*1.06,1.5);}};
 const rope=(ax,ay,bx,by)=>{g.beginPath();g.moveTo(ax,ay-cell*.26);g.quadraticCurveTo((ax+bx)/2,(ay+by)/2-cell*.09,bx,by-cell*.26);g.lineWidth=3;g.strokeStyle='#684b2d';g.stroke();g.lineWidth=1.7;g.strokeStyle='#d7b47c';g.stroke();};
 if(edge.s){rope(x+4,y+h,x+cell-4,y+h);pole(x+4,y+h);if(p.x%2===0)pole(x+cell-4,y+h);}
 if(edge.w){rope(x+4,y+4,x+4,y+h-4);pole(x+4,y+4);if(p.y%2===0)pole(x+4,y+h-4);}
 if(edge.e){rope(x+cell-4,y+4,x+cell-4,y+h-4);pole(x+cell-4,y+4);if(p.y%2===0)pole(x+cell-4,y+h-4);}
}
// Static hand-drawn pixel-scale maritime structures. Cache each reusable sprite.
const structureCache=new Map();
function structure(id){
 if(structureCache.has(id))return structureCache.get(id);
 const dims={port_reception:[166,128],port_shelter:[154,115],port_beacon:[70,198],port_net:[64,42],port_sign:[64,58]}[id];if(!dims)return null;
 const c=document.createElement('canvas');c.width=dims[0];c.height=dims[1];const g=c.getContext('2d'),W=c.width,H=c.height;g.imageSmoothingEnabled=false;
 const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
 const poly=(points,col,outline)=>{g.beginPath();g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.closePath();g.fillStyle=col;g.fill();if(outline){g.strokeStyle=outline;g.lineWidth=1.5;g.stroke();}};
 const line=(x,y,x2,y2,col,w=1)=>{g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.strokeStyle=col;g.lineWidth=w;g.stroke();};
 const shadow=(x,y,w,h)=>{g.fillStyle='#1b2a2060';g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill();};
 const beam=(x,y,w,h)=>{rect(x,y,w,h,'#4d3525');rect(x+1,y,w-2,h-1,'#956c42');rect(x+2,y,2,h-2,'#c19a62');};
 const stoneWall=(x,y,w,h)=>{rect(x,y,w,h,'#6c6251');for(let j=0;j<Math.ceil(h/9);j++)for(let i=-1;i<Math.ceil(w/15);i++){const px=x+i*15+(j%2)*7,py=y+j*9,x0=Math.max(x,px+1),x1=Math.min(x+w,px+14),hh=Math.min(8,y+h-py);if(x1<=x0||hh<=0)continue;rect(x0,py,x1-x0,hh,stones[Math.floor(rnd(i,j,3)*stones.length)]);rect(x0,py,x1-x0,1,'#d2c0a0');}};
 const roof=(l,t,r,base)=>{const mid=(l+r)/2, ridge=t,front=base;poly([[l,front],[mid,ridge],[r,front],[r-5,front+5],[l+5,front+5]],'#533726');poly([[l+2,front-2],[mid,ridge+2],[mid,front-2]],'#a66b3b');poly([[mid,ridge+2],[r-2,front-2],[mid,front-2]],'#83502f');for(let yy=ridge+8;yy<front-1;yy+=6){const frac=(yy-ridge)/(front-ridge),a=mid-(mid-l)*frac,b=mid+(r-mid)*frac;line(a+2,yy,b-2,yy,'#68412c');for(let x=Math.ceil(a+4);x<b-4;x+=10)line(x,yy-3,x+1,yy,'#c58b51');}line(l+1,front, r-1,front,'#d29b61',3);line(mid,ridge+2,mid,front-1,'#d3a16b',2);};
 if(id==='port_reception'){
 shadow(W/2,H-5,77,7);rect(15,58,136,60,'#574130');stoneWall(19,90,128,26);
 for(let x=19;x<147;x+=10){rect(x,58,9,32,wood[Math.floor(rnd(x,7)*wood.length)]);rect(x,58,1,32,'#d3a168');}
 for(const x of [16,75,144])beam(x,55,7,63);rect(18,89,128,4,'#654529');
 rect(69,78,28,39,'#382c22');rect(73,81,20,35,'#83582f');for(let x=76;x<93;x+=5)line(x,82,x,115,'#543a27');rect(88,99,3,3,'#d1ab62');rect(63,117,40,5,'#88775e');
 for(const x of [34,112]){rect(x-3,69,25,22,'#5b3b24');rect(x,72,19,15,'#416365');rect(x+2,73,15,3,'#9eb7a0');line(x+9,72,x+9,87,'#c5a57c',2);line(x,80,x+18,80,'#c5a57c');}
 roof(5,10,161,62);rect(56,64,54,12,'#4d3724');rect(58,65,50,9,'#ad8250');g.fillStyle='#fff0bd';g.font='bold 7px monospace';g.textAlign='center';g.fillText('RECEPÇÃO',83,73);
 }
 if(id==='port_shelter'){
 shadow(W/2,H-5,71,7);rect(13,100,128,8,'#694726');for(let i=0;i<12;i++)rect(15+i*10,100,8,5,wood[i%wood.length]);for(const x of [18,69,129])beam(x,42,7,61);rect(28,80,97,7,'#936c43');beam(34,87,5,15);beam(115,87,5,15);
 rect(39,65,29,11,'#92714c');for(let x=43;x<65;x+=7)line(x,65,x,75,'#53422e');rect(89,69,23,10,'#637e77');line(89,69,111,78,'#c7d5c2');roof(4,7,150,51);
 }
 if(id==='port_beacon'){
 shadow(35,H-5,27,7);poly([[10,190],[60,190],[52,54],[18,54]],'#5a5347');for(let y=58;y<189;y+=10){const f=(y-54)/136,l=Math.round(18-8*f),r=Math.round(52+8*f);stoneWall(l,y,r-l,Math.min(10,189-y));}
 poly([[14,190],[24,57],[29,57],[24,190]],'#e4d3b226');rect(10,190,50,4,'#736552');rect(27,164,15,26,'#3e3025');rect(30,166,9,24,'#9b6b3b');rect(32,112,7,11,'#463b2d');rect(12,46,46,9,'#5b3c26');rect(15,43,40,5,'#ba8f54');rect(19,18,32,25,'#533f2d');
 rect(22,21,26,19,'#dda448');rect(25,24,20,13,'#ffe2a0');rect(31,22,3,18,'#74512d');rect(40,22,3,18,'#74512d');poly([[12,19],[35,1],[58,19],[53,23],[17,23]],'#975b38','#4e3929');line(35,4,35,19,'#cc9d5c',2);
 }
 if(id==='port_net'){
 shadow(32,38,29,4);beam(5,5,5,33);beam(54,5,5,33);line(7,9,57,9,'#c1a578',2);for(let x=9;x<=53;x+=7){line(x,10,Math.min(55,x+18),35,'#b99d6b');line(x,10,Math.max(8,x-18),35,'#d5bb87');}line(8,35,55,35,'#77603b',2);
 }
 if(id==='port_sign'){
 shadow(32,55,10,3);beam(28,10,8,44);poly([[3,12],[49,12],[61,21],[49,30],[3,30]],'#855b32','#4f3825');line(4,13,48,13,'#d1a56b',2);g.fillStyle='#f9e9bc';g.font='bold 8px monospace';g.textAlign='center';g.fillText('VILA',29,24);
 }
 structureCache.set(id,c);return c;
}

function prop(g,id,x,y,cell,tilt,now=0,reduced=false){
 const sprite=structure(id);if(sprite){const scale=cell/64;g.drawImage(sprite,Math.round(x+cell/2-sprite.width*scale/2),Math.round(y+cell*tilt-sprite.height*scale),Math.round(sprite.width*scale),Math.round(sprite.height*scale));return true;}
 if(!['port_lantern','port_rope'].includes(id))return false;
 const foot=y+cell*tilt;g.save();g.translate(x+cell/2,foot);g.scale(cell/64,cell/64);
 if(id==='port_rope'){g.fillStyle='#37291e55';g.beginPath();g.ellipse(1,-3,20,6,0,0,Math.PI*2);g.fill();for(let i=0;i<5;i++){g.beginPath();g.ellipse(0,-8,18-i*2.8,7-i*.95,-.12,0,Math.PI*2);g.lineWidth=2.8;g.strokeStyle='#65451f';g.stroke();g.lineWidth=1.4;g.strokeStyle='#d9b779';g.stroke();}g.beginPath();g.moveTo(2,-8);g.quadraticCurveTo(18,-4,23,-10);g.lineWidth=2;g.strokeStyle='#d4b17a';g.stroke();}
 else{g.fillStyle='#382b1c66';g.beginPath();g.ellipse(2,-2,11,5,0,0,Math.PI*2);g.fill();g.fillStyle='#4e321d';g.fillRect(-7,-83,11,83);g.fillStyle='#8f6036';g.fillRect(-5,-82,6,81);g.fillStyle='#c69a62';g.fillRect(-4,-81,2,78);g.fillStyle='#402d20';g.fillRect(-10,-87,31,8);g.fillStyle='#b9874c';g.fillRect(-10,-87,31,3);g.fillStyle='#d2aa70';g.fillRect(-8,-69,12,3);g.fillRect(-8,-65,12,2);g.fillStyle='#493721';g.fillRect(14,-81,2,10);
 const light=g.createRadialGradient(15,-60,1,15,-60,23);light.addColorStop(0,'rgba(255,185,64,.40)');light.addColorStop(1,'rgba(255,180,50,0)');g.fillStyle=light;g.fillRect(-9,-84,48,48);
 g.fillStyle='#38271d';g.fillRect(8,-71,15,23);g.fillStyle='#ba792b';g.fillRect(10,-69,11,18);g.fillStyle='#ffb343';g.fillRect(12,-67,7,14);g.fillStyle='#fff0a1';g.fillRect(14,-64+(reduced?0:Math.sin(now/190)),3,10);g.fillStyle='#422c20';g.fillRect(7,-73,17,4);g.fillRect(7,-51,17,4);g.fillRect(14,-69,1,18);}
 g.restore();return true;}
// Sprites recortados da folha de arte original; sem redesenho por Canvas.
// Render the approved original texture, not procedural lines. Each edge is composed from separate rope and post art.
function fencePiece(g,id,x,y,w,h){
 const high=namedSprite(id);if(high){drawRegion(g,high,x,y,w,h);return true;}const im=root.IlhamaFenceAtlas,r=root.IlhamaFenceRects?.[id];if(!r||!im?.complete||!im.naturalWidth)return false;
 drawRegion(g,{im,rect:r},x,y,w,h);return true;
}
function rail(g,x,y,c,tilt,side,seen=null){
 const h=c*tilt,vertical=side==='w'||side==='e',ax=side==='e'?x+c:x,ay=side==='s'?y+h:y;
 const pw=c*.28,ph=c*.51;
 const pole=(px,py)=>{const key=Math.round(px*100)+','+Math.round(py*100);if(seen?.has(key))return;seen?.add(key);fencePiece(g,'post',px-pw/2,py-ph,pw,ph);};
 if(vertical){fencePiece(g,'rope_v',ax-c*.06,ay-ph*.72,c*.12,h);pole(ax,ay);pole(ax,ay+h);}
 else{fencePiece(g,'rope_h',ax+c*.055,ay-ph*.74,c*.89,c*.18);pole(ax,ay);pole(ax+c,ay);}
}
function fenceObject(g,o,x,y,c,tilt){
 const id=o.id;if(id==='port_fence_post')return fencePiece(g,'post',x+c/2-o.w*c/2,y+c*tilt-o.h*c,o.w*c,o.h*c);
 if(id==='port_fence_stone')return fencePiece(g,'fence_stone',x+c/2-o.w*c/2,y+c*tilt-o.h*c,o.w*c,o.h*c);
 const d=id.match(/^port_(fence_net|fence_corner|rope_corner|link_rope|fence)_(n|s|e|w|ne|nw|se|sw)$/);if(!d)return false;
 if(!root.IlhamaFenceAtlas?.complete||!root.IlhamaFenceAtlas.naturalWidth)return false;
 const [_,type,side]=d,vert=side==='e'||side==='w';
 if(type==='fence'&&['n','s','w','e'].includes(side)){rail(g,x,y,c,tilt,side);return true;}
 if(type==='link_rope'){const h=c*tilt,ax=side==='e'?x+c:x,ay=side==='s'?y+h:y;return vert?fencePiece(g,'rope_v',ax-c*.065,ay-c*.37,c*.13,h):fencePiece(g,'rope_h',ax,ay-c*.41,c,c*.23);}
 const asset=type==='fence_net'?(vert?'net_side_'+side:side==='n'?'net_stone':'net_wood'):type==='fence_corner'?'corner_'+side:side.endsWith('e')?'rope_corner_e':'rope_corner_w';
 return fencePiece(g,asset,x+c/2-o.w*c/2,y+c*tilt-o.h*c,o.w*c,o.h*c);
}
function detailed(g,o,x,y,cell,tilt,now=0,reduced=false){const E=root.IlhamaExpansion;if(E?.objectCatalog[o.id]){E.drawObject(g,o,x,y,cell,tilt,reduced?0:now);return true;}
 const entry=root.IlhamaHarborCatalog?.[o.id];
 if(entry?.wallRect||entry?.mountainRect||entry?.rect||o.id==='crate'||o.id==='barrel'){const s=harborSprite(o.id);if(s){const w=o.w*cell,h=o.h*cell;drawRegion(g,s,x+cell/2-w/2,y+cell*tilt-h,w,h);return true;}return false;}
 if(fenceObject(g,o,x,y,cell,tilt))return true;
 const high=namedSprite(o.id),r=root.IlhamaPortSpriteRects?.[o.id];if(!high&&!r)return false;
 const im=high?.im||root.IlhamaPortAtlases?.[r?.[0]];if(!imageReady(im))return false;
 const w=Math.max(1,Math.round(cell*o.w)),h=Math.max(1,Math.round(cell*o.h)),dx=Math.round(x+cell/2-w/2),dy=Math.round(y+cell*tilt-h);
 if(o.id==='port_lantern'||o.id==='port_beacon'){
  g.save();const lx=dx+w*(o.id==='port_lantern'?.18:.5),ly=dy+h*(o.id==='port_lantern'?.38:.28),rad=cell*.4,glow=g.createRadialGradient(lx,ly,1,lx,ly,rad);glow.addColorStop(0,'rgba(255,180,64,.18)');glow.addColorStop(1,'rgba(255,180,64,0)');g.fillStyle=glow;g.fillRect(lx-rad,ly-rad,rad*2,rad*2);g.restore();
 }
 drawRegion(g,high||{im,rect:r.slice(1)},dx,dy,w,h);return true;
}
function finish(g,x,y,cell,tilt,p,kind){
 const h=cell*tilt,edge=kind==='wood'?p.join:p.border;if(!edge)return;
 // Shallow, pixel-scale thresholds and stone edging follow the terrain grid.
 const strip=(side)=>{const vertical=side==='w'||side==='e',depth=Math.max(3,Math.round(cell*(kind==='wood'?.095:.11))),xx=side==='e'?x+cell-depth:x,yy=side==='s'?y+h-depth:y,w=vertical?depth:cell,hh=vertical?h:depth;
 if(kind==='wood'){
  g.fillStyle='#633a23';g.fillRect(xx,yy,w,hh);
  g.fillStyle='#ae7240';g.fillRect(xx+1,yy+1,Math.max(1,w-2),Math.max(1,hh-2));
  g.fillStyle='#e1a460';g.fillRect(xx+1,yy+1,vertical?1:Math.max(1,w-2),vertical?Math.max(1,hh-2):1);
  for(let t=9;t<(vertical?hh:w)-3;t+=19){g.fillStyle='#503526';g.fillRect(xx+(vertical?Math.floor(w/2):t),yy+(vertical?t:Math.floor(hh/2)),1.5,1.5);}
 }else{
  g.fillStyle='#655948';g.fillRect(xx,yy,w,hh);
  const len=vertical?hh:w;for(let t=0,i=0;t<len;t+=12,i++){const n=Math.min(12,len-t);if(n<=1)continue;g.fillStyle=stones[Math.floor(rnd(p.x*7+i,p.y*7+side.charCodeAt(0))*stones.length)];g.fillRect(xx+(vertical?1:t+1),yy+(vertical?t+1:1),vertical?Math.max(1,w-2):n-1,vertical?n-1:Math.max(1,hh-2));g.fillStyle='#e2d1b1';g.fillRect(xx+(vertical?1:t+1),yy+(vertical?t+1:1),vertical?1:n-1,vertical?n-1:1);}
 }
 };for(const side of ['n','s','w','e'])if(edge[side])strip(side);
}
const api={loadHQ,loadFills,fillsReady,fillSprite,drawFills,loadWalls,wallsReady,loadMountains,mountainsReady,hqAddress,rectValid,harborSprite,namedSprite,drawRegion,artStatus,stone,deck,deckSupport,post,rail,prop,detailed,finish,tileBox,floorLayout};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaPortArt=api;
})(typeof window==='undefined'?globalThis:window);