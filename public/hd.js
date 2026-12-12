window.IlhamaHD=(function renderer(){
 'use strict';
 const pics=new Map(),cache=new Map(),dirs=[[0,1],[-1,0],[0,-1],[1,0]],N=40;
 const defaults={body:'male',skin:'original',hairColor:'original',hairStyle:'original'};
 const skinColors={light:[238,193,154],warm:[212,153,95],medium:[177,120,79],brown:[136,87,57],deep:[90,59,46]};
 const hairColors={black:[40,35,32],brown:[105,66,43],blond:[185,147,78],red:[158,72,42],gray:[157,151,143]};
 const rnd=(x,y,k=0)=>{let t=Math.sin(x*127.1+y*311.7+k*19.19)*43758.5453;return t-Math.floor(t);};
 const at=(tiles,x,y)=>x>=0&&y>=0&&x<N&&y<N?tiles[y*N+x]:'water';
 const land=(tiles,x,y)=>at(tiles,x,y)!=='water';
 let loaded=false,scene=null,sceneTiles=null;
 function loadImage(id,src){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>{pics.set(id,im);resolve();};im.onerror=()=>reject(Error('Imagem: '+id));im.src=src;});}
 async function load(){const four=['grass_base','grass_tropical','dirt_rustic','sand_tropical'];const requests=four.map(k=>loadImage(k,'assets/terrain/'+k+'.png?v=014'));requests.push(loadImage('departure_ship','assets/boats/departure-ship-v1.png?v=0154'));requests.push(loadImage('story_ship','assets/boats/story-ship-approved.webp?v=1').catch(()=>null));requests.push(loadImage('shipwreck_v2','assets/boats/shipwreck-v2.webp?v=1').catch(()=>null));requests.push(loadImage('item/wood_sword','assets/item-icons/wood_sword.svg?v=0198'));requests.push(loadImage('item/pickaxe','assets/item-icons/pickaxe.svg?v=0156'));requests.push(loadImage('item/fishing_rod','assets/item-icons/fishing_rod.svg?v=0133').catch(()=>null));requests.push(loadImage('item/fishing_rod_held','assets/item-icons/fishing_rod_held.svg?v=0145').catch(()=>null));requests.push(loadImage('wet_soil_animated','assets/resources/wet-soil-v1.png?v=0157').catch(()=>null));requests.push(loadImage('soil_mound','assets/item-icons/soil_mound.svg?v=0131').catch(()=>null));const packs=await Promise.all(Array.from({length:12},(_,i)=>fetch('assets/packs/pack-'+i+'.json?v=014').then(r=>{if(!r.ok)throw Error('Pacote '+i);return r.json();})));for(const pack of packs)for(const [id,src] of Object.entries(pack))requests.push(loadImage(id,src));await Promise.all(requests);await Promise.all(['axe_held','pickaxe_held','fishing_rod_held'].map(id=>loadImage('hq/'+id,'/assets/gear-hq/items/'+id+'.webp?v=1')));await Promise.allSettled(['fern','bush','flowers','berry_bush','shell','starfish','grass_tropical','sand_tropical','dirt_rustic'].map(id=>loadImage(id,'/assets/editor-hq-v2/'+id+'.webp?v=1')));await window.IlhamaResourceVisual?.load();loaded=true;}
 function tileId(tiles,x,y){const t=at(tiles,x,y);if(t==='dirt')return 'dirt_rustic';if(t==='sand')return dirs.some(([dx,dy])=>!land(tiles,x+dx,y+dy))?'sand_wet':'sand_tropical';if(t==='rock')return rnd(x,y,9)>.74?'gravel':'rock_ground';if(t==='forest'){const path=20+Math.sin(y*.32)*2.5;return Math.abs(x-path)<.85?'dirt_rustic':rnd(x,y,9)>.82?'grass_tropical':'grass_base';}return 'deep_sea';}
 let ground=null,groundTiles=null,oceanTiles=[];
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 const S=64,R=S/32;
 function textureFrame(id,w,h,frame=0){const strip=['deep_sea','shallow_sea'].includes(id)&&w>=h*4,fw=strip?w/4:w;return [strip?((frame%4+4)%4)*fw:0,0,fw,h];}
 function texture(id,frame=0){const im=pics.get(id),c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d',{willReadFrequently:true});if(im){g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(im,...textureFrame(id,im.naturalWidth||im.width,im.naturalHeight||im.height,frame),0,0,S,S);}else{g.fillStyle='#456d45';g.fillRect(0,0,S,S);}return g.getImageData(0,0,S,S).data;}
 const mod=(n,m)=>((n%m)+m)%m;
 const O=512,TAU=Math.PI*2;
 function buildGround(tiles,explicitTerrain=false){const size=N*S,tex=['grass_base','grass_tropical','dirt_rustic','sand_tropical','sand_wet','rock_ground'].map(id=>texture(id)),sea=Array.from({length:4},(_,i)=>texture('deep_sea',i));
 const landCanvas=document.createElement('canvas');landCanvas.width=landCanvas.height=size;const lg=landCanvas.getContext('2d'),landImage=lg.createImageData(size,size),ld=landImage.data,waterMap=new Uint8Array(size*size),shore=new Uint8Array(size*size),coastDepth=new Uint8Array(size*size);
 // Precompute coordinate weights, periodic distortions and terrain codes. No per-pixel maps or allocations.
 const explicitRoads=explicitTerrain||tiles.includes('dirt');const code=t=>t==='water'?0:t==='sand'?1:t==='rock'?2:t==='dirt'?4:3,types=new Uint8Array((N+2)*(N+2)),stride=N+2;
 for(let y=0;y<N;y++)for(let x=0;x<N;x++)types[(y+1)*stride+x+1]=code(at(tiles,x,y));
 const cellIndex=new Int16Array(size),frac=new Float32Array(size),warpA=new Float32Array(size),warpB=new Float32Array(size),waveX=new Float32Array(size),waveY=new Float32Array(size);
 for(let p=0;p<size;p++){const u=(p+.5)/S-.5;cellIndex[p]=Math.floor(u)+1;frac[p]=u-Math.floor(u);warpA[p]=R*(Math.sin(p/R*.053)*8+Math.sin(p/R*.017)*11);warpB[p]=R*(Math.sin(p/R*.079)*5+Math.sin(p/R*.023)*8);waveX[p]=Math.sin(p/R*.028);waveY[p]=Math.sin(p/R*.019);}
 const phaseGrid=new Float32Array(size);for(let p=0;p<size;p++)phaseGrid[p]=p*.24;
 for(let py=0;py<size;py++){const wy=(py+.5)/S,cy=cellIndex[py],fy=frac[py],row=cy*stride,baseRow=py*size,pc=20+Math.sin(wy*.32)*2.5+.17*Math.sin(wy*1.15),pw=.57+.17*Math.sin(wy*.57);for(let px=0;px<size;px++){const wx=(px+.5)/S,cx=cellIndex[px],fx=frac[px],n=baseRow+px,i=n*4;
 const t0=types[row+cx],t1=types[row+cx+1],t2=types[row+stride+cx],t3=types[row+stride+cx+1],a=(1-fx)*(1-fy),b=fx*(1-fy),d=(1-fx)*fy,e=fx*fy;
 const w=(t0===0?a:0)+(t1===0?b:0)+(t2===0?d:0)+(t3===0?e:0);
 const noise=.019*Math.sin(wx*9.1+wy*4.3)+.016*Math.sin(wy*11.2-wx*3.7)+.027*Math.sin(wx*2.3+wy*.8),water=smooth(.36,.65,w+noise),wet=smooth(.04,.53,w+noise);
 waterMap[n]=Math.round(water*255);shore[n]=Math.round(Math.max(0,1-Math.abs(w+noise-.67)/.085)*255);coastDepth[n]=Math.round((1-smooth(.72,1,w))*255);
 if(water>.999){ld[i+3]=0;continue;}
 const s=(t0===1?a:0)+(t1===1?b:0)+(t2===1?d:0)+(t3===1?e:0),r=(t0===2?a:0)+(t1===2?b:0)+(t2===2?d:0)+(t3===2?e:0);
 const gm=smooth(.25,.8,.49+.25*Math.sin(wx*.93+wy*.65)+.15*Math.sin(wy*2.13-wx*.4)),path=explicitRoads?smooth(.20,.75,((t0===4?a:0)+(t1===4?b:0)+(t2===4?d:0)+(t3===4?e:0))/Math.max(.001,1-w)+noise):1-smooth(pw-.18,pw+.22,Math.abs(wx-pc)+noise*2),sand=smooth(.20,.72,s/Math.max(.001,1-w)+noise),rock=smooth(.2,.8,r/Math.max(.001,1-w)+noise)*(1-sand),landWeight=1-sand-rock;
 // Unmirrored texture coordinates, smoothly offset in two axes to avoid diamonds and repeating rows.
 const ux=mod(Math.round(px+warpA[py]+warpB[px]*.32),S),uy=mod(Math.round(py+warpB[px]+warpA[py]*.19),S),j=(uy*S+ux)*4,j2=(mod(uy+13*R,S)*S+mod(ux+9*R,S))*4,blend=.13+.07*waveX[px]*waveY[py];
 const g0=landWeight*(1-path)*(1-gm),g1=landWeight*(1-path)*gm,dirt=landWeight*path,s0=sand*(1-wet*.84),s1=sand*wet*.84;
 for(let k=0;k<3;k++){const p=j+k,q=j2+k,v=tex[0][p]*g0+tex[1][p]*g1+tex[2][p]*dirt+tex[3][p]*s0+tex[4][p]*s1+tex[5][p]*rock,v2=tex[0][q]*g0+tex[1][q]*g1+tex[2][q]*dirt+tex[3][q]*s0+tex[4][q]*s1+tex[5][q]*rock;ld[i+k]=Math.round(v*(1-blend)+v2*blend);}ld[i+3]=Math.round((1-water)*255);
 }}
 lg.putImageData(landImage,0,0);
 const frames=[];oceanTiles=[];const waveSin=new Float32Array(size),waveCos=new Float32Array(size);for(let x=0;x<size;x++){waveSin[x]=Math.sin(x/R*.24);waveCos[x]=Math.cos(x/R*.24);}
 for(let frame=0;frame<4;frame++){const phase=frame*TAU/4,oc=document.createElement('canvas');oc.width=oc.height=O;const og=oc.getContext('2d'),oi=og.createImageData(O,O),od=oi.data;
 for(let y=0;y<O;y++)for(let x=0;x<O;x++){const u=x/O*TAU,v=y/O*TAU,i=(y*O+x)*4,a=Math.sin(v*15+u*2+Math.sin(u*5+v*2)*1.1+phase),b=Math.sin(v*8-u*5+Math.sin(u*3-v*4)*.9-phase),c=Math.sin(v*21+u*7+Math.sin(u*2+v*3)*1.2+phase),crest=Math.pow(Math.max(0,a*.60+b*.26+c*.14),5),low=a*.55+b*.32+c*.13,j=(mod(y+frame*R,S)*S+mod(x+frame*2*R,S))*4;od[i]=Math.round((18+low*7+crest*40)*.89+sea[frame][j]*.11);od[i+1]=Math.round((81+low*15+crest*58)*.89+sea[frame][j+1]*.11);od[i+2]=Math.round((110+low*18+crest*63)*.89+sea[frame][j+2]*.11);od[i+3]=255;}
 og.putImageData(oi,0,0);oceanTiles.push(oc);
 const chunks=[],chunkSize=8*S;
 for(let by=0;by<size;by+=chunkSize)for(let bx=0;bx<size;bx+=chunkSize){
  const cw=Math.min(chunkSize,size-bx),ch=Math.min(chunkSize,size-by);let image=null,dest=null,dg=null;
  for(let yy=0;yy<ch;yy++){const py=by+yy,sin=Math.sin(py/R*.13-phase),cos=Math.cos(py/R*.13-phase),row=py*size,oy=mod(py,O)*O;
   for(let xx=0;xx<cw;xx++){const px=bx+xx,n=row+px,w=waterMap[n]/255;if(!w||(!coastDepth[n]&&!shore[n]))continue;
    if(!image){dest=document.createElement('canvas');dest.width=cw;dest.height=ch;dg=dest.getContext('2d');image=dg.createImageData(cw,ch);}
    const data=image.data,i=(yy*cw+xx)*4,j=(oy+mod(px,O))*4,mix=coastDepth[n]/255*.68*w,foam=shore[n]/255*(.50+.28*(waveSin[px]*cos+waveCos[px]*sin))*w,keep=1-foam;
    data[i]=Math.round((od[j]*(1-mix)+52*mix)*keep+222*foam);data[i+1]=Math.round((od[j+1]*(1-mix)+149*mix)*keep+244*foam);data[i+2]=Math.round((od[j+2]*(1-mix)+155*mix)*keep+233*foam);data[i+3]=255;
   }
  }
  if(image){dg.putImageData(image,0,0);chunks.push({x:bx/S,y:by/S,w:cw/S,h:ch/S,im:dest});}
 }
 frames.push(chunks);}groundTiles=tiles;ground={land:landCanvas,frames};}
 function terrain(g,tiles,camera,view,cell,tilt,now,reduced,explicitTerrain=false){if(groundTiles!==tiles||!ground)buildGround(tiles,explicitTerrain);const frame=reduced?0:Math.floor(now/240)%4,Q=window.IlhamaQuality;g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';const w=Q?Q.width(g.canvas):g.canvas.width,h=Q?Q.height(g.canvas):g.canvas.height;
 g.save();g.scale(cell/S,cell*tilt/S);g.translate(-camera.x*S,-camera.y*S);g.fillStyle=g.createPattern(oceanTiles[frame],'repeat');g.fillRect(camera.x*S,camera.y*S,w/cell*S,h/(cell*tilt)*S);g.restore();
 const x0=Math.max(0,camera.x),y0=Math.max(0,camera.y),x1=Math.min(N,camera.x+w/cell),y1=Math.min(N,camera.y+h/(cell*tilt));if(x1<=x0||y1<=y0)return;
 for(const c of ground.frames[frame])if(c.x<x1&&c.y<y1&&c.x+c.w>x0&&c.y+c.h>y0)g.drawImage(c.im,(c.x-camera.x)*cell,(c.y-camera.y)*cell*tilt,c.w*cell,c.h*cell*tilt);
 g.drawImage(ground.land,x0*S,y0*S,(x1-x0)*S,(y1-y0)*S,(x0-camera.x)*cell,(y0-camera.y)*cell*tilt,(x1-x0)*cell,(y1-y0)*cell*tilt);}

 // Cinematic ocean: the exact cached animated sea texture from the playable island.
 function storySea(g,W,H,now,intensity=0,reduced=false){
  if(oceanTiles.length!==4)return false;
  const t=reduced?0:Math.max(0,now)/1000,phase=t*(2.7+intensity*1.5),f=Math.floor(phase)%4,m=phase-Math.floor(phase);
  function layer(im,alpha,sx,sy,dx,dy){
   if(!im)return;g.save();try{g.globalAlpha=alpha;g.translate(dx,dy);g.scale(sx,sy);const pattern=g.createPattern(im,'repeat');if(pattern){g.fillStyle=pattern;g.fillRect(-dx/sx-2,-dy/sy-2,W/sx+4,H/sy+4);}}finally{g.restore();}
  }
  const driftX=t*(17+intensity*14),driftY=t*(11+intensity*12);
  layer(oceanTiles[f],1,1.05,.76,-driftX,-driftY);
  if(m>0)layer(oceanTiles[(f+1)%4],m,1.05,.76,-driftX,-driftY);
  layer(oceanTiles[(f+2)%4],.26+intensity*.10,1.8,1.04,driftX*.38,-driftY*.65);
  return true;
 }
 function storyShip(g,cx,cy,w,h){const im=pics.get('story_ship');if(!im)return false;const ratio=(im.naturalWidth||im.width)/(im.naturalHeight||im.height),width=Math.min(w,h*ratio),height=width/ratio;g.drawImage(im,cx-width/2,cy-height/2,width,height);return true;}
 function decor(tiles){if(sceneTiles===tiles&&scene)return scene;sceneTiles=tiles;scene=[];for(let y=0;y<N;y++)for(let x=0;x<N;x++){const t=at(tiles,x,y),r=rnd(x,y,3),id=tileId(tiles,x,y);if(t==='forest'&&id!=='dirt_rustic'){if(r>.91)scene.push({x,y,id:'tree_large',w:1.9+rnd(x,y,33)*.36,h:2.2+rnd(x,y,31)*.48,tree:true});else if(r>.80)scene.push({x,y,id:'tree_medium',w:1.25+rnd(x,y,36)*.35,h:1.65+rnd(x,y,37)*.4,tree:true});else if(r>.73)scene.push({x,y,id:'fern',w:.64,h:.65});else if(r>.67)scene.push({x,y,id:'bush',w:.75,h:.68});else if(r>.62)scene.push({x,y,id:'flowers',w:.55,h:.4});}else if(t==='sand'&&id!=='sand_wet'){if(r>.98)scene.push({x,y,id:'palm',w:1.35,h:2.1,tree:true});else if(r>.92)scene.push({x,y,id:'shell',w:.33,h:.3});}else if(t==='rock'&&r>.82)scene.push({x,y,id:'boulder',w:1.1,h:.95});}return scene;}
 function wetSoil(g,x,y,cell,tilt,now,tx,ty,depleted=false,reduced=false){const im=pics.get('wet_soil_animated');if(!im||im.naturalWidth!==480||im.naturalHeight!==41)return false;const frame=depleted||reduced?0:(Math.floor(Math.max(0,now)/180)+(tx*3+ty*5)%6)%6;const width=Math.round(cell*.98),height=Math.round(width*41/80);g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(im,frame*80,0,80,41,Math.round(x+cell/2-width/2),Math.round(y+cell*tilt-height),width,height);g.restore();return true;}
 // Collectible stones use the original painted pebble cluster, tightly cropped
 // to remove transparent padding and increase its apparent size on the ground.
 function smallStones(g,x,y,cell,tilt,w=.56,h=.36){if(window.IlhamaResourceVisual?.paint(g,'pebbles',x,y,cell,tilt,w,h))return true;const im=pics.get('pebbles');if(!im)return false;const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height;if(!iw||!ih)return false;const top=Math.floor(ih*.30),width=Math.round(cell*w),height=Math.round(cell*h),cx=x+cell/2,foot=y+cell*tilt-2;g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.fillStyle='#18251a50';g.beginPath();g.ellipse(cx,foot-2,width*.43,height*.13,0,0,Math.PI*2);g.fill();g.filter='brightness(1.13) contrast(1.08) saturate(.82)';g.drawImage(im,0,top,iw,ih-top,Math.round(cx-width/2),Math.round(foot-height),width,height);g.restore();return true;}
 function spriteHit(id,u,v){const approved=window.IlhamaResourceVisual?.hit(id,u,v);if(typeof approved==='boolean')return approved;if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||v<0||u>=1||v>=1)return false;const im=pics.get(id);if(!im)return false;let mask=hitMasks.get(im);if(!mask){const c=document.createElement('canvas');c.width=Math.min(128,im.naturalWidth||im.width);c.height=Math.min(128,im.naturalHeight||im.height);const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,c.width,c.height);try{mask={w:c.width,h:c.height,p:g.getImageData(0,0,c.width,c.height).data};}catch{return false;}hitMasks.set(im,mask);}return mask.p[(Math.floor(v*mask.h)*mask.w+Math.floor(u*mask.w))*4+3]>=96;}
 const hitMasks=new WeakMap();
 function terrainPreview(g,id,x,y,w,h){const im=pics.get(id);if(!im||!im.naturalWidth)return false;g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(im,...textureFrame(id,im.naturalWidth,im.naturalHeight),x,y,w,h);g.restore();return true;}
 function assetSize(id){const im=pics.get(id);return im?.naturalWidth?[im.naturalWidth,im.naturalHeight]:null;}
 function sprite(g,id,x,y,cell,tilt,w=1,h=1){if(window.IlhamaResourceVisual?.paint(g,id,x,y,cell,tilt,w,h))return true;const im=pics.get(id);if(!im)return false;const width=cell*w,height=cell*h;g.drawImage(im,Math.round(x+cell/2-width/2),Math.round(y+cell*tilt-height),Math.round(width),Math.round(height));return true;}
 // Keep the ship, rigging and hull; clip the painted sandy pedestal so the actual sea is visible.
 let isolatedWreck=null;
 function wreck(g,x,y,cell,tilt,w=3.45,h=2.5875){
  const approved=pics.get('shipwreck_v2');
  if(approved){g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';try{return sprite(g,'shipwreck_v2',x,y,cell,tilt,w,h);}finally{g.restore();}}
  // Legacy fallback only: the approved transparent sprite needs no clipping.
  const im=pics.get('shipwreck');if(!im)return false;
  if(!isolatedWreck){const cv=document.createElement('canvas');cv.width=im.naturalWidth||im.width;cv.height=im.naturalHeight||im.height;const c=cv.getContext('2d');c.imageSmoothingEnabled=false;c.beginPath();const outline=[[0,0],[1,0],[1,.66],[.94,.72],[.82,.78],[.68,.84],[.55,.87],[.43,.88],[.32,.87],[.21,.81],[.12,.75],[0,.69]];outline.forEach(([px,py],i)=>i?c.lineTo(px*cv.width,py*cv.height):c.moveTo(px*cv.width,py*cv.height));c.closePath();c.clip();c.drawImage(im,0,0);isolatedWreck=cv;}
  const dw=cell*w,dh=cell*h;g.save();g.imageSmoothingEnabled=dh<isolatedWreck.height;g.imageSmoothingQuality='high';g.drawImage(isolatedWreck,Math.round(x+cell/2-dw/2),Math.round(y+cell*tilt-dh),Math.round(dw),Math.round(dh));g.restore();return true;
 }
 function sway(g,id,x,y,cell,tilt,w,h,now,wx,wy,windAngle){if(window.IlhamaResourceVisual?.paint(g,id,x,y,cell,tilt,w,h))return true;if(!now||windAngle===0)return sprite(g,id,x,y,cell,tilt,w,h);const im=pics.get(id);if(!im)return false;const amount=id.startsWith('tree')||id==='palm'?0.022:0.035,angle=Number.isFinite(windAngle)?windAngle:Math.sin(now/1100+wx*.7+wy*.47)*amount;g.save();g.translate(x+cell/2,y+cell*tilt);g.rotate(angle);g.drawImage(im,-cell*w/2,-cell*h,cell*w,cell*h);g.restore();return true;}
 const animalFrames=new Map();
 function cleanAnimal(im){const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);const p=g.getImageData(0,0,c.width,c.height),a=p.data,w=c.width,h=c.height;
 // Neutral pale pixels adjoining transparent space are matte residue, not animal markings.
 const q=[],seen=new Uint8Array(w*h);function visit(n){if(n<0||n>=w*h||seen[n])return;const i=n*4,R=a[i],G=a[i+1],B=a[i+2],lo=Math.min(R,G,B),hi=Math.max(R,G,B);if(a[i+3]>15&&!(lo>168&&hi-lo<24))return;seen[n]=1;q.push(n);a[i+3]=0;}
 for(let n=0;n<w*h;n++)if(a[n*4+3]<16)visit(n);for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x);}for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1);}for(let z=0;z<q.length;z++){const n=q[z],x=n%w;if(x)visit(n-1);if(x<w-1)visit(n+1);visit(n-w);visit(n+w);}
 // Feather remaining light fringe only at the silhouette; keep spots and fur interiors.
 const old=new Uint8ClampedArray(a);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=(y*w+x)*4,R=old[i],G=old[i+1],B=old[i+2];if(Math.min(R,G,B)>175&&Math.max(R,G,B)-Math.min(R,G,B)<34&&[i-4,i+4,i-w*4,i+w*4].some(j=>old[j+3]<20))a[i+3]=Math.min(a[i+3],50);}
 g.putImageData(p,0,0);return c;}
 function animalPose(id,dir,phase){const key=id+'/'+dir+'/'+phase;if(animalFrames.has(key))return animalFrames.get(key);const raw=pics.get(id);if(!raw)return null;const cleanKey=id+'/clean';let source=animalFrames.get(cleanKey);if(!source){source=cleanAnimal(raw);animalFrames.set(cleanKey,source);}const c=document.createElement('canvas');c.width=source.width+12;c.height=source.height+8;const g=c.getContext('2d');g.imageSmoothingEnabled=false;
 const w=source.width,h=source.height,legTop=Math.round(h*(id==='deer'?.69:id==='young_wolf'?.76:id==='boar'?.78:.78)),bodyBottom=Math.round(h*.96),step=phase?Math.sin((phase-1)*Math.PI/2+.7):0;
 // Crop the lower limbs into independently articulated segments. The original upper body remains unchanged.
 g.save();g.translate(6,3);g.drawImage(source,0,0,w,legTop,0,0,w,legTop);
 const groups=id==='crab'?6:4;
 for(let j=0;j<groups;j++){const left=Math.floor(w*j/groups),right=Math.floor(w*(j+1)/groups),sw=right-left,pivot=left+sw/2,swing=step*(j%2?1:-1)*(id==='crab'?.17:.22);g.save();g.translate(pivot,legTop-1);g.rotate(swing);g.drawImage(source,left,legTop,sw,h-legTop,-sw/2,0,sw,h-legTop);g.restore();}
 g.restore();
 // Side artwork can be mirrored; north/south are foreshortened previews pending directional redraws.
 if(dir==='left'||dir==='up'||dir==='down'){const out=document.createElement('canvas');out.width=c.width;out.height=c.height;const og=out.getContext('2d');og.imageSmoothingEnabled=false;og.translate(out.width/2,0);og.scale(dir==='left'?-1:dir==='up'?-.73:.73,1);og.drawImage(c,-c.width/2,0);animalFrames.set(key,out);return out;}
 animalFrames.set(key,c);return c;}
 function actor(g,id,x,y,cell,tilt,w,h,dir,phase=0){if(window.IlhamaFauna?.draw(g,id,x,y,cell,tilt,dir,phase))return true;const im=animalPose(id,dir,phase);if(!im)return false;const width=cell*w,height=cell*h;g.drawImage(im,Math.round(x+cell/2-width/2),Math.round(y+cell*tilt-height),Math.round(width),Math.round(height));return true;}
 function itemIcon(id){if(id==='cloth_bag')return '/assets/gear-hq/cloth-bag-v1/bag-icon.webp?v=1';if(id==='cloth_boots')return '/assets/gear-hq/cloth-boots-v1/boots-icon.webp?v=1';if(id==='cloth_pants')return '/assets/gear-hq/cloth-pants-v1/pants-icon.webp?v=1';if(id==='cloth_shirt')return '/assets/gear-hq/cloth-shirt-v1/camisa-icon.svg?v=1';if(id==='cloth_head')return '/assets/gear-hq/cloth-v3/capuz-icon.svg?v=1';if(['sardine','cooked_sardine','meat','cooked'].includes(id))return 'assets/item-icons/food-v2/'+id+'.svg?v=1';const modern=window.IlhamaNewCharacters?.itemIcon(id);if(modern)return modern;const map={wood:'log',wood_birch:'log',wood_oak:'log',wood_cedar:'log',wood_mahogany:'log',wood_ipe:'log',wood_ebony:'log',stick:'driftwood',stone:'pebbles',fiber:'grass_tuft',berry:'berry_bush',axe:'item/axe_iron',campfire:'campfire',shelter:'shelter',raft:'shipwreck'};return pics.get(map[id]||'item/'+id)?.src||(['bandage','meat','cooked','cloth_bag','worm','fishing_rod','sardine','cooked_sardine'].includes(id)?'assets/item-icons/'+id+'.svg?v=0116':null);}
 const temp=document.createElement('canvas'),maskCanvas=document.createElement('canvas');temp.width=maskCanvas.width=64;temp.height=maskCanvas.height=96;const tg=temp.getContext('2d',{willReadFrequently:true}),mg=maskCanvas.getContext('2d',{willReadFrequently:true});
 function character(g,look,dir,frame,footX,footY,width=45,height=67.5,pose=null,equipment=null){look={...defaults,...look};if(window.IlhamaCharacters?.drawEquipped(g,look,dir,pose?.action||(frame?'walk':'idle'),pose?.frame??(frame?frame-1:0),footX,footY,height,equipment,id=>pics.get(id)))return true;const key=look.body+'/'+dir,im=pics.get('human/'+key),mask=pics.get('mask/'+key);if(!im)return false;const k=key+'/'+frame+'/'+look.skin+'/'+look.hairColor;let tile=cache.get(k);if(!tile){if(!mask){g.drawImage(im,frame*64,0,64,96,Math.round(footX-width/2),Math.round(footY-height),width,height);return true;}tg.clearRect(0,0,64,96);mg.clearRect(0,0,64,96);tg.drawImage(im,frame*64,0,64,96,0,0,64,96);mg.drawImage(mask,frame*64,0,64,96,0,0,64,96);const p=tg.getImageData(0,0,64,96),m=mg.getImageData(0,0,64,96).data;for(let i=0;i<p.data.length;i+=4){const R=p.data[i],G=p.data[i+1],B=p.data[i+2],y=Math.floor(i/4/64),x=i/4%64,skinSeed=m[i]>128,hairSeed=m[i+1]>128,warm=R>G+8&&G>B+5,linen=G>105&&R-G<Math.max(23,G*.19),side=dir==='left'||dir==='right',female=look.body==='female';
 const head=look.body==='male'?y>=7&&y<=28:y>=15&&y<=36,arms=look.body==='male'?y>=36&&y<=65:y>=40&&y<=68;
 const faceZone=head&&(side?(dir==='left'?x<36:x>27):x>=21&&x<=43),armZone=arms&&(side||x<22||x>42),neck=dir!=='up'&&y>=(female?31:24)&&y<=(female?39:32)&&x>=25&&x<=39;
 let neighbor=false;if(armZone||faceZone||neck){for(let yy=-2;yy<=2&&!neighbor;yy++)for(let xx=-2;xx<=2;xx++){if(x+xx<0||x+xx>=64||y+yy<0||y+yy>=96)continue;if(m[i+(yy*64+xx)*4]>128){neighbor=true;break;}}}
 const flesh=warm&&R-G>=Math.max(12,G*.19)&&R-B>=28&&R>52,skin=p.data[i+3]>30&&!linen&&!hairSeed&&((skinSeed&&warm&&(head||arms||neck))||((faceZone||armZone||neck)&&flesh&&neighbor)||(armZone&&flesh&&R>115&&R-G>30));
 const hair=hairSeed&&head&&!skin;if(y>70&&Math.max(R,G,B)-Math.min(R,G,B)<23&&R>125){p.data[i+3]=0;continue;}const target=skin?skinColors[look.skin]:hair?hairColors[look.hairColor]:null;if(!target)continue;const lum=.2126*p.data[i]+.7152*p.data[i+1]+.0722*p.data[i+2],ref=skin?153:85,k=Math.max(.22,Math.min(1.55,lum/ref));for(let c=0;c<3;c++)p.data[i+c]=Math.round(Math.min(255,target[c]*k));}tg.putImageData(p,0,0);tile=document.createElement('canvas');tile.width=64;tile.height=96;tile.getContext('2d').drawImage(temp,0,0);if(cache.size>=160)cache.clear();cache.set(k,tile);}g.drawImage(tile,Math.round(footX-width/2),Math.round(footY-height),width,height);return true;}
 return {terrainPreview,textureFrame,assetSize,load,ready:()=>loaded,terrain,storySea,storyShip,decor,sprite,spriteHit,wreck,smallStones,wetSoil,sway,actor,itemIcon,character,defaults,tileId};
})();
