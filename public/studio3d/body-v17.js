/* Ilhama Studio 3D preview v23 candidate: sculpt refinement, skinned clothing shell, optional hair, cornea and nails, visual inspection. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./vendor/three-r160.min.js'));else root.IlhamaBodyLab=factory(root.THREE);})(typeof window==='undefined'?globalThis:window,function(T){'use strict';
const directions=['S','SE','L','NE','N','NO','O','SO'],standard={height:1.65,footY:0,unit:'metre',up:'Y',forward:'+Z',cameraElevation:12,cell:[256,320]};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function smooth(a,b,k){const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;}

// V20: hand-painted sprite-style relief and cloth detail, on the original rig and topology.
function refineTorso(positions,colors){
 const bell=(v,c,r)=>Math.exp(-Math.pow((v-c)/r,2));
 const fade=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
 for(let i=0;i<positions.length;i+=3){
  const x=positions[i],y=positions[i+1],z=positions[i+2],ax=Math.abs(x);
  if(y>=1.29)continue; // Keep all facial/head positions and colors bit-for-bit identical.
  const f=fade(.02,.098,z),back=fade(.02,.095,-z),side=1-fade(.165,.235,ax);
  const core=fade(.85,.90,y)*(1-fade(1.21,1.29,y))*side;
  let dx=0,dz=0,shade=1;
  // Smooth local relief, with painted creases like the original pixel-art rather than separate body parts.
  if(core>0){
   const chest=bell(y,1.109,.062)*bell(ax,.090,.075);
   const center=bell(ax,0,.017)*bell(y,1.098,.075);
   const edge=bell(y,1.038+.045*Math.pow(ax/.18,2),.021)*bell(ax,.085,.070);
   const collar=bell(y,1.203-.13*ax,.018)*bell(ax,.085,.074);
   const abdomen=bell(y,.967,.093)*bell(ax,.066,.071);
   const bellyLine=bell(ax,0,.016)*bell(y,.956,.080);
   const bellyFold=bell(y,.921,.014)*bell(ax,0,.025);
   const scapula=bell(y,1.112,.071)*bell(ax,.100,.061);
   const spine=bell(ax,0,.019)*bell(y,1.065,.130);
   const sideBack=bell(ax,.145,.030)*bell(y,1.024,.100);
   dz+=core*(f*(.019*chest-.007*center-.006*edge+.006*collar+.005*abdomen-.003*bellyLine-.004*bellyFold)-back*(.013*scapula-.006*spine-.004*sideBack));
   shade+=core*(f*(.16*chest-.20*center-.25*edge+.10*collar+.07*abdomen-.12*bellyLine-.16*bellyFold)+back*(.13*scapula-.22*spine-.10*sideBack));
  }
  // Deltoid and elbow transitions; use color and minor surface relief, not a changed skeleton.
  const arm=fade(.19,.25,ax)*fade(.75,.80,y)*(1-fade(1.20,1.27,y));
  if(arm>0){
   const top=bell(y,1.15,.06)*bell(ax,.23,.07),crease=bell(y,1.077,.023)*bell(ax,.247,.06),elbow=bell(y,.938,.022)*bell(ax,.260,.048),fore=bell(y,.862,.056)*bell(ax,.275,.047);
   dz+=arm*(f-back)*(.007*top-.003*crease-.003*elbow+.004*fore);
   shade+=arm*(.11*top-.20*crease-.15*elbow+.075*fore);
  }
  // Fabric: raised waistband, hems, pocket and center stitching, draped folds.
  const cloth=(1-fade(.191,.216,ax))*fade(.571,.595,y)*(1-fade(.838,.86,y));
  if(cloth>0){
   const waistBand=bell(y,.826,.018),waistTop=bell(y,.844,.007),waistBottom=bell(y,.806,.009);
   const hem=bell(y,.600,.013),hemEdge=bell(y,.614,.007);
   const outerSeam=bell(ax,.166,.012)*fade(.62,.66,y)*(1-fade(.79,.82,y));
   const fly=bell(x,.009,.009)*bell(y,.768,.045)*f;
   const pocket=bell(y,.788-.60*Math.max(0,ax-.091),.009)*fade(.085,.104,ax)*(1-fade(.16,.18,ax))*f;
   const pleat=bell(ax,.078+.17*(y-.69),.018)*bell(y,.720,.058);
   const fold=bell(ax,.126-.28*(y-.68),.014)*bell(y,.687,.062);
   const rear=bell(y,.724,.013)*bell(ax,.096,.043)*back;
   const highlight=bell(ax,.10,.048)*bell(y,.68,.075);
   const relief=.007*waistBand+.005*hem+.003*highlight-.002*outerSeam-.002*fly-.002*pocket-.002*fold;
   dz+=cloth*(f-back)*relief;
   dx+=Math.sign(x)*cloth*fade(.13,.20,ax)*(.004*waistBand+.003*hem);
   shade+=cloth*(.11*waistBand-.29*waistTop-.24*waistBottom+.10*hem-.24*hemEdge-.25*outerSeam-.35*fly-.30*pocket+.17*pleat-.18*fold-.15*rear+.10*highlight);
  }
  // Knee and ankle crease cues follow the reference, without changing lower-body dimensions.
  const leg=(1-fade(.17,.21,ax))*fade(.08,.12,y)*(1-fade(.55,.58,y));
  const knee=bell(y,.425,.028)*bell(ax,.11,.060),ankle=bell(y,.14,.024)*bell(ax,.115,.050);
  shade+=leg*(.09*f*knee-.12*back*knee-.10*ankle);
  positions[i]=x+dx;positions[i+2]=z+dz;
  shade=clamp(shade,.54,1.28);
  colors[i]=clamp(colors[i]*shade,0,1);colors[i+1]=clamp(colors[i+1]*shade,0,1);colors[i+2]=clamp(colors[i+2]*shade,0,1);
 }
}

// V21: full-body finish in bind coordinates. Preserve the original skeleton and face.
// All details are part of the welded surface, so they follow its existing skin weights.
function finishAvatar(positions,colors){
 const g=(x,c,r)=>Math.exp(-Math.pow((x-c)/r,2));
 const e=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
 for(let i=0;i<positions.length;i+=3){
  const x=positions[i],y=positions[i+1],z=positions[i+2],a=Math.abs(x),sg=x<0?-1:1;
  if(y>=1.29)continue;
  let dx=0,dy=0,dz=0,tone=1;
  const front=e(.015,.08,z),rear=e(.015,.08,-z);
  // Bring the shoulders/neck connection and torso contours into a coherent stylized surface.
  const torso=e(.86,.92,y)*(1-e(1.19,1.29,y))*(1-e(.162,.23,a));
  const upper=g(y,1.165,.052)*g(a,.105,.064),neckLine=g(y,1.214-.23*a,.013)*g(a,.066,.063);
  const sidePlane=g(a,.144,.031)*g(y,1.00,.105);
  const lowerFold=g(y,.903+.15*a,.023)*g(a,.105,.045);
  dz+=torso*(front*(.006*upper-.003*neckLine-.004*sidePlane-.002*lowerFold)-rear*(.006*upper-.004*sidePlane));
  tone+=torso*(front*(.13*upper-.18*neckLine-.15*sidePlane-.09*lowerFold)+rear*(.11*upper-.12*sidePlane));
  // Round out shoulder-to-arm transitions and add localized elbow and wrist details.
  const arm=e(.20,.245,a)*e(.72,.77,y)*(1-e(1.21,1.28,y));
  const outer=g(a,.286,.039),shoulder=g(y,1.16,.049)*g(a,.244,.052);
  const armPlane=g(y,1.026,.071)*g(a,.259,.049),elbow=g(y,.936,.022)*g(a,.259,.044);
  const fore=g(y,.850,.063)*g(a,.273,.035),wrist=g(y,.754,.016)*g(a,.279,.04);
  dz+=arm*(front-rear)*(.006*shoulder+.007*armPlane-.004*elbow+.004*fore-.002*wrist);
  tone+=arm*(.10*shoulder+.13*armPlane-.15*elbow+.10*fore-.14*wrist-.09*outer);
  // Hands: gentle knuckle relief and finger separations, kept in the same grip silhouette.
  const hand=e(.225,.247,a)*e(.627,.645,y)*(1-e(.716,.748,y));
  if(hand>0){
   const palm=e(.026,.043,z),knuckle=g(y,.676,.014);
   const gaps=[.2675,.2865,.3055].reduce((v,k)=>Math.max(v,g(a,k,.0055)),0);
   const digit=e(.635,.649,y)*(1-e(.674,.693,y));
   const thumb=g(a,.245,.014)*g(y,.693,.021);
   dz+=hand*(palm*(.004*knuckle-.0035*gaps*digit+.003*thumb));
   tone+=hand*(palm*(.18*knuckle-.24*gaps*digit+.10*thumb)-.10*g(y,.715,.009));
  }
  // Fabric: actual raised shorts contour, inset hems, and broad drape shading.
  const shorts=(1-e(.191,.219,a))*e(.579,.601,y)*(1-e(.839,.864,y));
  if(shorts>0){
   const sideMask=e(.11,.18,a),band=g(y,.828,.017),hem=g(y,.606,.012);
   const legPanel=g(a,.102,.063)*g(y,.701,.103);
   const seam=g(a,.174,.008)*e(.613,.650,y)*(1-e(.796,.819,y));
   const folds=g(a,.080+.38*(y-.70),.013)*g(y,.719,.057);
   const pocket=g(y,.785-.47*Math.max(0,a-.09),.008)*e(.082,.103,a)*(1-e(.160,.180,a));
   const backPocket=g(y,.744,.008)*e(.068,.087,a)*(1-e(.139,.157,a));
   const center=g(a,.012,.010)*g(y,.763,.061);
   dx+=sg*shorts*sideMask*(.010*legPanel+.004*band+.005*hem);
   dz+=shorts*(front-rear)*(.009*legPanel+.004*band+.004*hem-.003*folds-.002*seam);
   const edge=g(y,.843,.006)+g(y,.811,.007)+g(y,.591,.007);
   tone+=shorts*(.19*legPanel+.17*band+.13*hem-.26*edge-.29*seam-.23*folds-front*(.29*pocket+.21*center)-rear*.24*backPocket);
  }
  // Knees, calf contours and ankle transition. No change to length or rig.
  const leg=(1-e(.17,.205,a))*e(.075,.12,y)*(1-e(.55,.585,y));
  const knee=g(y,.425,.042)*g(a,.110,.046);
  const calf=g(y,.285,.090)*g(a,.114,.044);
  const shin=g(y,.273,.115)*g(a,.105,.030);
  const ankle=g(y,.145,.022)*g(a,.114,.055);
  dz+=leg*(front*(.005*knee+.003*shin-.002*ankle)-rear*(.008*calf-.003*ankle));
  tone+=leg*(front*(.14*knee+.10*shin-.12*ankle)+rear*(.16*calf-.12*ankle-.09*g(y,.405,.019)));
  // Toe creases and foot sole shading; keep the foot plane at ground level.
  const foot=(1-e(.18,.212,a))*(1-e(.080,.126,y))*e(.005,.022,y);
  if(foot>0){
   const toeZone=e(.115,.167,z),toeGaps=[.0795,.1025,.1255,.1485].reduce((v,k)=>Math.max(v,g(a,k,.0055)),0);
   const toeTop=g(y,.052,.024),instep=g(z,.090,.053)*g(a,.112,.040);
   dy-=foot*toeZone*toeTop*toeGaps*.004;
   tone+=foot*(.12*instep+.12*toeZone*toeTop-.25*toeZone*toeTop*toeGaps-.18*(1-e(.012,.038,y)));
  }
  positions[i]=x+dx;positions[i+1]=Math.max(0,y+dy);positions[i+2]=z+dz;
  tone=clamp(tone,.53,1.30);
  colors[i]=clamp(colors[i]*tone,0,1);colors[i+1]=clamp(colors[i+1]*tone,0,1);colors[i+2]=clamp(colors[i+2]*tone,0,1);
 }
}


// V22: deterministic procedural texture maps; no external art assets.
function proceduralMaps(kind,size=256){
 if(typeof document==='undefined')return {};
 const canvas=()=>{const c=document.createElement('canvas');c.width=c.height=size;return c;};
 const base=canvas(),bump=canvas(),rough=canvas();
 const cb=base.getContext('2d'),ch=bump.getContext('2d'),cr=rough.getContext('2d');
 if(!cb||!ch||!cr)return {};
 const salts={skin:0x51ed270b,cloth:0x2c9277b5,lip:0x6a09e667,iris:0xbb67ae85};
 let seed=(17209^(salts[kind]||0x3c6ef372))>>>0;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const B=cb.createImageData(size,size),H=ch.createImageData(size,size),R=cr.createImageData(size,size);
 const clampByte=n=>Math.max(0,Math.min(255,Math.round(n)));
 const tau=Math.PI*2;
 // Integer-frequency harmonics make the maps tile seamlessly while avoiding harsh pixel noise.
 const softGrain=(u,v,fu,fv,phase=0)=>.5*(Math.sin(tau*(u*fu+.13*Math.sin(tau*v*3+phase)))+Math.cos(tau*(v*fv+.11*Math.sin(tau*u*4-phase))));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,u=x/size,v=y/size,n=rnd()-.5;
  let r=248,g=246,b=243,h=128+n*10,q=220+n*10;
  if(kind==='skin'){
   const broad=softGrain(u,v,6,7,.2),mid=softGrain(u,v,37,43,.7),pores=Math.sin(tau*(u*109+.08*Math.sin(tau*v*17)))*Math.sin(tau*(v*127+.06*Math.sin(tau*u*13)));
   const pigment=broad*1.35+mid*.55+n*1.05;
   r=248+pigment;g=244+pigment*.92;b=240+pigment*.78;
   h=128+broad*2.1+mid*1.1+pores*1.1+n*1.1;q=206+broad*3.5+mid*1.8+n*1.8;
  }else if(kind==='cloth'){
   const warp=Math.cos(tau*(u*64+.08*Math.sin(tau*v*8))),weft=Math.cos(tau*(v*64+.08*Math.sin(tau*u*8))),weave=(warp+weft)*.5;
   const twill=softGrain(u,v,13,15,.4),fleck=softGrain(u,v,83,97,.9);
   const fiber=weave*3.4+twill*1.25+n*1.5+fleck*.7;
   r=235+fiber;g=229+fiber*.96;b=222+fiber*.88;
   h=128+weave*25+twill*4+fleck*1.5+n*2;q=229+weave*4+twill*1.2+n*2;
  }else if(kind==='lip'){
   const ridge=Math.sin(u*2*Math.PI*32+Math.sin(v*12)*.5);
   r=249+n*3;g=239+ridge*3;b=235+ridge*3;h=128+ridge*20+n*7;q=170+ridge*10;
  }else if(kind==='iris'){
   const dx=u-.5,dy=v-.5,rad=Math.hypot(dx,dy)*2,t=Math.atan2(dy,dx);
   const fibres=.5*Math.sin(t*63+rad*23)+.3*Math.sin(t*109-rad*11)+.2*Math.sin(t*137+rad*27);
   const rim=1-Math.pow(clamp(rad,0,1),8)*.68;
   const amber=(.78+.16*fibres+.10*Math.sin(rad*24))*rim;
   r=205*amber+28;g=154*amber+18;b=97*amber+11;h=128+fibres*9;q=110;
  }
  B.data.set([clampByte(r),clampByte(g),clampByte(b),255],i);
  const hh=clampByte(h),qq=clampByte(q);H.data.set([hh,hh,hh,255],i);R.data.set([qq,qq,qq,255],i);
 }
 cb.putImageData(B,0,0);ch.putImageData(H,0,0);cr.putImageData(R,0,0);
 const tex=(c,color)=>{const t=new T.CanvasTexture(c);t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=kind==='iris'?T.ClampToEdgeWrapping:T.RepeatWrapping;t.anisotropy=4;return t;};
 return {map:tex(base,true),bumpMap:tex(bump,false),roughnessMap:tex(rough,false)};
}
function applyPlanarUV(g){
 const a=g.attributes.position.array,uv=[];let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(let i=0;i<a.length;i+=3){minX=Math.min(minX,a[i]);maxX=Math.max(maxX,a[i]);minY=Math.min(minY,a[i+1]);maxY=Math.max(maxY,a[i+1]);}
 for(let i=0;i<a.length;i+=3)uv.push((a[i]-minX)/Math.max(.00001,maxX-minX),(a[i+1]-minY)/Math.max(.00001,maxY-minY));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
}
function setupBodyMaterials(g){
 const a=g.attributes.position.array,uv=[];
 const cloth=(x,y)=>Math.abs(x)<.202&&y>.585&&y<.851;
 // Continuous UVs based on angle around the torso or limb; preserve vertex IDs for the editor.
 for(let i=0;i<a.length;i+=3){
  const x=a[i],y=a[i+1],z=a[i+2],arm=Math.abs(x)>.215&&y>.62&&y<1.23,leg=y<.60,center=arm?Math.sign(x)*.26:leg?Math.sign(x)*.112:0;
  const u=Math.atan2(x-center,z)/(2*Math.PI)+.5;uv.push(u*2,y*2.5);
 }
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const idx=g.index.array,skin=[],fabric=[];
 for(let i=0;i<idx.length;i+=3){const a0=idx[i]*3,a1=idx[i+1]*3,a2=idx[i+2]*3,x=(a[a0]+a[a1]+a[a2])/3,y=(a[a0+1]+a[a1+1]+a[a2+1])/3;(cloth(x,y)?fabric:skin).push(idx[i],idx[i+1],idx[i+2]);}
 g.setIndex(skin.concat(fabric));g.clearGroups();g.addGroup(0,skin.length,0);g.addGroup(skin.length,fabric.length,1);
 return [new T.MeshPhysicalMaterial({name:'Pele procedural',vertexColors:true,roughness:.86,metalness:0,bumpScale:.0011,clearcoat:.12,clearcoatRoughness:.60,sheen:.12,sheenColor:0xb96f53,sheenRoughness:.8,...proceduralMaps('skin',512)}),new T.MeshStandardMaterial({name:'Tecido trançado procedural',vertexColors:true,roughness:.97,metalness:0,bumpScale:.0028,...proceduralMaps('cloth',512)})];
}
function enhanceFaceMaterials(meshes,surface){
 const irisMaps=proceduralMaps('iris'),lipMaps=proceduralMaps('lip',128);
 for(const m of meshes){
  if(m===surface)continue;
  applyPlanarUV(m.geometry);
  if(m.name.startsWith('iris_')){m.material.color.setHex(0xc99c6a);Object.assign(m.material,irisMaps,{roughness:.52,bumpScale:.00035});}
  else if(m.name.startsWith('labio_')){Object.assign(m.material,lipMaps,{roughness:.76,bumpScale:.00065});}
  else if(m.name.startsWith('esclera_'))m.material.roughness=.48;
  else if(m.name.startsWith('pupila_'))m.material.roughness=.42;
  else if(m.name.startsWith('brilho_'))m.material=new T.MeshStandardMaterial({color:0xfff6e9,emissive:0xffe9cf,emissiveIntensity:.8,roughness:.35,side:T.DoubleSide});
  m.material.needsUpdate=true;
 }
}
function configureStudio(renderer,scene,root){
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.16;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const lights=scene.children.filter(o=>o.isDirectionalLight),hemi=scene.children.find(o=>o.isHemisphereLight);
 if(hemi)hemi.intensity=.85;
 const key=lights[0],rim=lights[1];
 if(key){key.intensity=2.5;key.position.set(-3,4,4);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-1.4,right:1.4,top:1.6,bottom:-1.6,near:.1,far:12});key.shadow.normalBias=.012;key.shadow.bias=-.00015;key.target.position.set(0,.8,0);scene.add(key.target);}
 if(rim){rim.intensity=1.8;rim.position.set(3,3,-3);}
 const fill=new T.DirectionalLight(0xd4e4ff,.78);fill.position.set(3,1.7,3);scene.add(fill);
 root.traverse(o=>{if(o.isMesh){o.castShadow=!o.name.startsWith('cornea_')&&o.name!=='Unhas_detalhe'&&o.parent?.name!=='Mechas_finas';o.receiveShadow=true;}});
 // Small procedural studio environment for PBR reflectance.
 const env=new T.Scene();env.background=new T.Color(0x555b63);
 const emit=(w,h,x,y,z,power)=>{const p=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:power,side:T.DoubleSide}));p.position.set(x,y,z);p.lookAt(0,0,0);env.add(p);};
 emit(4,5,-4,4,3,2.2);emit(3,4,4,2,-3,1.5);emit(4,3,0,5,0,1.1);
 try{const pm=new T.PMREMGenerator(renderer);const target=pm.fromScene(env,.08,.1,30);scene.environment=target.texture;scene.userData.ilhamaEnvironment=target;pm.dispose();}catch(err){console.warn('Ambiente PBR indisponível',err);}
 env.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
}


// V23 candidate: preserve topology of the editable surface and build synchronized detail layers.
function refineV23(p,c){
 const g=(v,a,w)=>Math.exp(-Math.pow((v-a)/w,2)),e=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
 for(let i=0;i<p.length;i+=3){
  const x=p[i],y=p[i+1],z=p[i+2],a=Math.abs(x),sg=x<0?-1:1,f=e(.018,.09,z),b=e(.018,.09,-z);
  let dx=0,dy=0,dz=0,t=1;
  const torso=e(.86,.91,y)*(1-e(1.205,1.29,y))*(1-e(.165,.227,a));
  const collar=g(y,1.205-.20*a,.018)*g(a,.09,.064),chest=g(y,1.115,.055)*g(a,.088,.069);
  const chestEdge=g(y,1.045+.038*Math.pow(a/.17,2),.021)*g(a,.088,.061);
  const mid=g(a,0,.021)*g(y,1.105,.065),abd=g(y,.966,.08)*g(a,.055,.062),back=g(y,1.105,.071)*g(a,.095,.059),spine=g(a,0,.022)*g(y,1.064,.14);
  dz+=torso*(f*(.010*chest-.004*chestEdge-.004*mid+.004*collar+.003*abd)-b*(.008*back-.004*spine));
  t+=torso*(f*(.06*chest-.08*chestEdge-.08*mid+.065*collar+.045*abd)+b*(.07*back-.08*spine));
  const shoulder=g(y,1.146,.058)*g(a,.220,.061),upper=g(y,1.043,.077)*g(a,.257,.045),elbow=g(y,.938,.023)*g(a,.259,.037),fore=g(y,.857,.065)*g(a,.276,.043),arm=e(.185,.240,a)*e(.748,.795,y)*(1-e(1.23,1.28,y));
  dx+=sg*arm*(.006*shoulder+.003*upper-.003*elbow+.003*fore);
  dz+=arm*(f-b)*(.004*shoulder+.004*upper-.004*elbow+.004*fore);
  t+=arm*(.05*shoulder+.06*upper-.12*elbow+.07*fore);
  const leg=(1-e(.17,.205,a))*e(.07,.11,y)*(1-e(.55,.59,y)),knee=g(y,.425,.037)*g(a,.110,.038),calf=g(y,.293,.083)*g(a,.114,.047),ankle=g(y,.137,.021)*g(a,.114,.043);
  dz+=leg*(f*(.004*knee-.002*ankle)-b*(.006*calf-.002*ankle));t+=leg*(.07*knee+.07*b*calf-.09*ankle);
  // Finger web creases and nail beds remain on the existing hand/foot rig.
  const hand=e(.226,.248,a)*e(.62,.638,y)*(1-e(.701,.733,y)),fingerGap=[.2675,.2865,.3055].reduce((n,k)=>Math.max(n,g(a,k,.004)),0);
  dz+=hand*(f-b)*(-.0035*fingerGap*g(y,.657,.026));t-=hand*.15*fingerGap*g(y,.656,.028);
  const toe=(1-e(.18,.21,a))*(1-e(.078,.102,y))*e(.116,.164,z),toeGap=[.0795,.1025,.1255,.1485].reduce((n,k)=>Math.max(n,g(a,k,.004)),0);
  dy-=toe*.0035*toeGap*e(.012,.034,y);t-=toe*.13*toeGap;
  // Only the ears receive geometry sculpting above the neck. Preserve facial landmarks used by saved edits.
  if(y>1.29){
   dx=dy=dz=0;t=1;
   const ear=g(y,1.425,.027)*g(z,.006,.020)*e(.145,.166,a);
   const earRim=g(y,1.431,.035)*g(z,.017,.012)*e(.145,.163,a);
   dx-=sg*.006*ear;dx+=sg*.0018*earRim;t-=.12*ear;
   const cheek=g(a,.099,.038)*g(y,1.421,.044)*f,tip=g(a,0,.022)*g(y,1.459,.019)*f;
   c[i]=clamp(c[i]*(1+.04*cheek+.025*tip),0,1);c[i+1]*=1-.035*cheek-.025*tip;c[i+2]*=1-.045*cheek;
  }
  p[i]+=dx;p[i+1]=Math.max(0,y+dy);p[i+2]+=dz;
  for(let k=0;k<3;k++)c[i+k]=clamp(c[i+k]*clamp(t,.72,1.2),0,1);
 }
}
// V23 polish: clarify the reference's athletic forms with very small, skin-only relief.
// Keep facial landmarks and the existing 17-bone weights untouched.
function refineV23Polish(p,c){
 const g=(v,a,w)=>Math.exp(-Math.pow((v-a)/w,2)),e=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
 for(let i=0;i<p.length;i+=3){
  const x=p[i],y=p[i+1],z=p[i+2],a=Math.abs(x),sg=x<0?-1:1;
  if(y>1.29)continue;
  const front=e(.025,.085,z),back=e(.025,.085,-z),shorts=(1-e(.191,.216,a))*e(.571,.595,y)*(1-e(.838,.86,y)),skin=1-shorts;
  let dx=0,dz=0,tone=1;
  const torso=e(.86,.91,y)*(1-e(1.20,1.29,y))*(1-e(.16,.226,a));
  const pec=g(y,1.111,.044)*g(a,.083,.061),sternum=g(a,.014,.015)*g(y,1.095,.064);
  const pecEdge=g(y,1.046+.033*Math.pow(a/.17,2),.015)*g(a,.092,.060);
  dz+=torso*front*(.0065*pec-.0022*sternum-.0020*pecEdge);
  tone+=torso*front*(.050*pec-.080*sternum-.105*pecEdge);
  const absZone=e(.87,.90,y)*(1-e(1.045,1.075,y))*front*(1-e(.13,.17,a));
  const absRows=g(y,1.014,.022)+g(y,.964,.022)+g(y,.914,.022);
  const absBlocks=(g(a,.038,.026)+g(a,.101,.027))*absRows,absCenter=g(a,.012,.009)*g(y,.963,.086);
  const oblique=g(a,.143,.015)*g(y,.963,.088);
  dz+=absZone*(.0018*absBlocks-.0012*absCenter+.0009*oblique);
  tone+=absZone*(.052*absBlocks-.085*absCenter-.065*oblique);
  const arm=e(.19,.24,a)*e(.76,.80,y)*(1-e(1.20,1.27,y));
  const biceps=g(y,1.006,.052)*g(a,.253,.039),triceps=g(y,.993,.059)*g(a,.291,.028);
  dx+=sg*arm*.0022*biceps;
  dz+=arm*(front*(.0042*biceps+.0022*g(y,.854,.059)*g(a,.275,.039))-back*.0034*triceps);
  tone+=arm*(front*(.045*biceps-.035*g(y,.936,.020)*g(a,.259,.037))-.055*back*triceps);
  const leg=(1-e(.17,.205,a))*e(.07,.11,y)*(1-e(.55,.59,y));
  const quad=g(y,.505,.071)*g(a,.111,.049),calf=g(y,.286,.075)*g(a,.114,.041),shin=g(y,.257,.105)*g(a,.108,.032);
  dx+=sg*leg*.0024*quad;
  dz+=leg*(front*(.0032*quad+.0014*shin)-back*.0036*calf);
  tone+=leg*(front*(.040*quad+.025*shin)-back*.055*calf);
  p[i]=x+dx*skin;p[i+2]=z+dz*skin;
  const shade=clamp(1+(tone-1)*skin,.86,1.14);
  for(let k=0;k<3;k++)c[i+k]=clamp(c[i+k]*shade,0,1);
 }
}
function buildClothShell(surface,skeleton,root){
 const src=surface.geometry,idx=src.index.array,pa=src.attributes.position,n=src.attributes.normal;
 const colors=[],uv=[],si=[],sw=[],anchors=[],offsets=[],lookup=new Map(),edges=new Map(),faces=[],pos=[],base=new T.Color(0x624338);
 const original=id=>({x:pa.getX(id),y:pa.getY(id),z:pa.getZ(id),weights:[[id,1]]});
 function blend(a,b,t){const acc=new Map();for(const [id,w] of a.weights)acc.set(id,(acc.get(id)||0)+w*(1-t));for(const [id,w] of b.weights)acc.set(id,(acc.get(id)||0)+w*t);return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,weights:[...acc].filter(q=>q[1]>1e-8)};}
 function clip(poly,key,limit,sign){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],va=(a[key]-limit)*sign,vb=(b[key]-limit)*sign;if(va>=0)out.push(a);if((va<0)!==(vb<0))out.push(blend(a,b,va/(va-vb)));}return out;}
 function add(q,outer){const key=[q.x,q.y,q.z].map(v=>Math.round(v*1e6)).join(':')+':'+outer;if(lookup.has(key))return lookup.get(key);const id=anchors.length;lookup.set(key,id);anchors.push(q.weights);offsets.push(outer);pos.push(q.x,q.y,q.z);
  let r=0,g=0,b=0,u=0,v=0;const wmap=new Map();for(const [j,w] of q.weights){const col=src.attributes.color;r+=col.getX(j)*w;g+=col.getY(j)*w;b+=col.getZ(j)*w;u+=src.attributes.uv.getX(j)*w;v+=src.attributes.uv.getY(j)*w;for(let k=0;k<4;k++){const bi=src.attributes.skinIndex.array[j*4+k],bw=src.attributes.skinWeight.array[j*4+k]*w;wmap.set(bi,(wmap.get(bi)||0)+bw);}}
  const mix=clamp((r-.17)/.15,0,1);colors.push(T.MathUtils.lerp(r,base.r,mix),T.MathUtils.lerp(g,base.g,mix),T.MathUtils.lerp(b,base.b,mix));uv.push(u,v);const ws=[...wmap].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=ws.reduce((s,a)=>s+a[1],0)||1;for(let k=0;k<4;k++){si.push(ws[k]?.[0]||0);sw.push((ws[k]?.[1]||0)/sum);}return id;}
 function edge(a,b,qa,qb){const key=Math.min(a,b)+':'+Math.max(a,b);if(edges.has(key))edges.get(key).count++;else edges.set(key,{a,b,qa,qb,count:1});}
 // Clip the original mesh to exact hem and waistband planes rather than entire triangles.
 for(let k=0;k<idx.length;k+=3){let poly=[original(idx[k]),original(idx[k+1]),original(idx[k+2])];if(poly.every(q=>q.y<.574)||poly.every(q=>q.y>.856)||poly.every(q=>Math.abs(q.x)>.225))continue;
  poly=clip(poly,'y',.574,1);if(poly.length<3)continue;poly=clip(poly,'y',.856,-1);if(poly.length<3)continue;poly=clip(poly,'x',-.225,1);if(poly.length<3)continue;poly=clip(poly,'x',.225,-1);if(poly.length<3)continue;
  const ids=poly.map(q=>add(q,1));for(let i=1;i<ids.length-1;i++)if(ids[0]!==ids[i]&&ids[i]!==ids[i+1]&&ids[0]!==ids[i+1])faces.push(ids[0],ids[i],ids[i+1]);for(let i=0;i<ids.length;i++){const j=(i+1)%ids.length;if(ids[i]!==ids[j])edge(ids[i],ids[j],poly[i],poly[j]);}}
 const outerCount=faces.length;for(const {a,b,qa,qb,count} of edges.values())if(count===1){const c=add(qa,0),d=add(qb,0);faces.push(b,a,c,b,c,d);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));geo.setIndex(faces);geo.addGroup(0,outerCount,0);geo.addGroup(outerCount,faces.length-outerCount,1);
 const material=surface.material[1].clone();material.name='Shorts · tecido com espessura';material.side=T.DoubleSide;material.roughness=.94;material.bumpScale=.0034;const edgeMat=material.clone();edgeMat.name='Bainha';edgeMat.color.setHex(0x9a7a65);
 const mesh=new T.SkinnedMesh(geo,[material,edgeMat]);mesh.name='Shorts_camada_independente';root.add(mesh);root.updateMatrixWorld(true);mesh.bind(skeleton,surface.bindMatrix);mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;
 function sync(){const out=geo.attributes.position.array;for(let i=0;i<anchors.length;i++){let x=0,y=0,z=0,nx=0,ny=0,nz=0;for(const [j,w] of anchors[i]){x+=pa.getX(j)*w;y+=pa.getY(j)*w;z+=pa.getZ(j)*w;nx+=n.getX(j)*w;ny+=n.getY(j)*w;nz+=n.getZ(j)*w;}const len=Math.hypot(nx,ny,nz)||1,band=Math.exp(-Math.pow((y-.836)/.012,2)),hem=Math.exp(-Math.pow((y-.585)/.009,2)),d=offsets[i]?(.0045+.003*band+.002*hem):-.0005;out[i*3]=x+nx/len*d;out[i*3+1]=y+ny/len*d;out[i*3+2]=z+nz/len*d;}geo.attributes.position.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();}
 sync();return {mesh,sync,stats:{vertices:anchors.length,triangles:faces.length/3}};
}
function buildCorneas(meshes){
 const layers=[];
 for(const src of meshes.filter(m=>m.name.startsWith('iris_'))){
  const geometry=src.geometry.clone(),mat=new T.MeshPhysicalMaterial({name:'Córnea curva',color:0xffffff,metalness:0,roughness:.12,clearcoat:1,clearcoatRoughness:.07,transparent:true,opacity:.13,depthWrite:false,side:T.DoubleSide});
  const m=new T.Mesh(geometry,mat);m.name='cornea_'+src.name.slice(-1);m.renderOrder=4;src.parent.add(m);
  function sync(){const a=src.geometry.attributes.position.array,b=geometry.attributes.position.array;let cx=0,cy=0;for(let i=0;i<a.length;i+=3){cx+=a[i];cy+=a[i+1];}cx/=a.length/3;cy/=a.length/3;for(let i=0;i<a.length;i+=3){const r=Math.hypot((a[i]-cx)/.022,(a[i+1]-cy)/.024);b[i]=a[i];b[i+1]=a[i+1];b[i+2]=a[i+2]+.0012+.0023*Math.max(0,1-r*r);}geometry.attributes.position.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();}
  sync();layers.push({mesh:m,sync});
 }
 return layers;
}
function buildHair(head,origin){
 const group=new T.Group();group.name='Cabelo_opcional';head.add(group);
 const mat=new T.MeshPhysicalMaterial({name:'Cabelo castanho · mechas',color:0x493126,roughness:.78,metalness:0,anisotropy:.50,clearcoat:.09,clearcoatRoughness:.55});
 const accent=mat.clone();accent.color.setHex(0x624331);accent.roughness=.83;
 const dark=mat.clone();dark.color.setHex(0x35251f);
 // Sculpted cap; hairline is higher at the forehead and lower at the back.
 const N=64,M=22,verts=[],uv=[],ix=[];
 const point=(theta,t,extra=0)=>{const f=Math.cos(theta),end=.91+.94*(1-f)/2+.09*Math.pow(Math.abs(Math.sin(theta)),5),a=.017+(end-.017)*t,ripple=.0018*Math.sin(theta*13+t*8);return new T.Vector3((.164+extra+ripple)*Math.sin(a)*Math.sin(theta)-origin.x,1.463+(.186+extra)*Math.cos(a)-origin.y,-.023+(.164+extra+ripple)*Math.sin(a)*Math.cos(theta)-origin.z);};
 for(let j=0;j<=M;j++)for(let k=0;k<=N;k++){const q=point(k/N*2*Math.PI,j/M);verts.push(q.x,q.y,q.z);uv.push(k/N,j/M);if(j&&k){const a=j*(N+1)+k,b=a-1,c=a-N-1,d=c-1;ix.push(a,b,c,b,d,c);}}
 const cap=new T.BufferGeometry();cap.setAttribute('position',new T.Float32BufferAttribute(verts,3));cap.setAttribute('uv',new T.Float32BufferAttribute(uv,2));cap.setIndex(ix);cap.computeVertexNormals();
 const shell=new T.Mesh(cap,dark);shell.name='Base_cabelo';shell.material.side=T.DoubleSide;group.add(shell);
 // Curved broad locks with tapered ends; fewer tubes in distant views.
 const detail=new T.Group();detail.name='Mechas_finas';group.add(detail);
 for(let j=0;j<38;j++){const th=j/38*2*Math.PI,pts=[];for(let k=0;k<=12;k++){const t=.10+.88*k/12;pts.push(point(th+.31*Math.sin(t*Math.PI)*Math.cos(th-.8),t,.0035+.005*Math.sin(Math.PI*t)));}const curve=new T.CatmullRomCurve3(pts),geom=new T.TubeGeometry(curve,18,.0032+(j%3)*.00055,5,false);const ap=geom.attributes.position;for(let row=0;row<=18;row++){const t=row/18,center=curve.getPointAt(t),taper=.35+.65*Math.sin(Math.PI*t)**.4;for(let k=0;k<=5;k++){const id=row*6+k;ap.setXYZ(id,center.x+(ap.getX(id)-center.x)*taper,center.y+(ap.getY(id)-center.y)*taper,center.z+(ap.getZ(id)-center.z)*taper);}}geom.computeVertexNormals();const mesh=new T.Mesh(geom,j%5===0?accent:mat);mesh.name='Mecha_'+j;group.add(mesh);}
 for(let j=0;j<52;j++){const th=(j+.41)/52*2*Math.PI,pts=[];for(let k=0;k<=8;k++){const t=.15+.80*k/8;pts.push(point(th+.30*Math.sin(t*Math.PI)*Math.cos(th-.8),t,.009));}const mesh=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),12,.00125,3,false),j%4===0?accent:mat);detail.add(mesh);}
 // Merge strands by material to reduce mobile draw calls while keeping separate fine-detail LOD.
 function mergeLocks(parent,filter){
  const meshes=parent.children.filter(o=>o.isMesh&&filter(o));
  const byMat=new Map();for(const m of meshes){if(!byMat.has(m.material))byMat.set(m.material,[]);byMat.get(m.material).push(m);}
  for(const [material,items] of byMat){const pos=[],norm=[],indices=[];for(const m of items){const g=m.geometry,base=pos.length/3;for(const v of g.attributes.position.array)pos.push(v);for(const v of g.attributes.normal.array)norm.push(v);for(const j of g.index.array)indices.push(base+j);parent.remove(m);g.dispose();}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setIndex(indices);const m=new T.Mesh(g,material);parent.add(m);}
 }
 mergeLocks(group,m=>m.name.startsWith('Mecha_'));mergeLocks(detail,()=>true);
 group.traverse(m=>{if(m.isMesh){m.castShadow=m.parent!==detail;m.receiveShadow=true;}});
 // Keep the original bald asset accessible for equipment fitting.
 group.visible=true;return {group,detail};
}
function buildNails(surface,skeleton,root){
 const src=surface.geometry,p=src.attributes.position,idx=src.index.array;
 const candidates={hand:[],foot:[]};for(let k=0;k<idx.length;k+=3){const t=[idx[k],idx[k+1],idx[k+2]],y=t.map(i=>p.getY(i)),x=t.map(i=>Math.abs(p.getX(i))),z=t.map(i=>p.getZ(i));if(Math.max(...y)>.615&&Math.min(...y)<.71&&Math.max(...x)>.23)candidates.hand.push(t);if(Math.min(...y)<.09&&Math.max(...z)>.13)candidates.foot.push(t);}
 const anchors=[],vertices=[],uv=[],indices=[],si=[],sw=[];
 function project(kind,X,Y){const hand=kind==='hand';let best=null,max=-Infinity;for(const ids of candidates[kind]){const a=ids[0],b=ids[1],c=ids[2],ax=p.getX(a),bx=p.getX(b),cx=p.getX(c),ay=hand?p.getY(a):p.getZ(a),by=hand?p.getY(b):p.getZ(b),cy=hand?p.getY(c):p.getZ(c);const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(d)<1e-12)continue;const u=((by-cy)*(X-cx)+(cx-bx)*(Y-cy))/d,v=((cy-ay)*(X-cx)+(ax-cx)*(Y-cy))/d,w=1-u-v;if(Math.min(u,v,w)<-.0001)continue;const depth=u*(hand?p.getZ(a):p.getY(a))+v*(hand?p.getZ(b):p.getY(b))+w*(hand?p.getZ(c):p.getY(c));if(depth>max){max=depth;best={ids,weights:[u,v,w]};}}return best;}
 function make(kind,x,y,rx,ry){const base=vertices.length/3,N=20,R=3,points=[];function add(u,v){const hand=kind==='hand',hit=project(kind,x+u*rx,y+v*ry);if(!hit)return false;points.push({...hit,off:.0013+.001*Math.max(0,1-u*u-v*v),hand,u,v});return true;}
  if(!add(0,0))return;for(let j=1;j<=R;j++)for(let k=0;k<N;k++){const a=k/N*2*Math.PI,t=j/R;if(!add(Math.cos(a)*t,Math.sin(a)*t))return;}
  for(const q of points){anchors.push(q);vertices.push(0,0,0);uv.push((q.u+1)/2,(q.v+1)/2);const map=new Map();for(let j=0;j<3;j++)for(let k=0;k<4;k++){const bi=src.attributes.skinIndex.array[q.ids[j]*4+k],bw=src.attributes.skinWeight.array[q.ids[j]*4+k]*q.weights[j];map.set(bi,(map.get(bi)||0)+bw);}const ws=[...map].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=ws.reduce((a,b)=>a+b[1],0)||1;for(let k=0;k<4;k++){si.push(ws[k]?.[0]||0);sw.push((ws[k]?.[1]||0)/sum);}}
  for(let k=0;k<N;k++){const j=(k+1)%N;indices.push(base,base+1+k,base+1+j);for(let r=1;r<R;r++){const a=base+1+(r-1)*N+k,b=base+1+(r-1)*N+j,c=base+1+r*N+k,d=base+1+r*N+j;indices.push(a,c,b,b,c,d);}}}
 for(const side of [-1,1]){for(let j=0;j<4;j++)make('hand',side*(.258+j*.019),[.654,.646,.650,.661][j],.0058,.007);for(let j=0;j<5;j++)make('foot',side*(.068+j*.023),.173-j*.007,.007-j*.00065,.0075-j*.00075);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));geo.setIndex(indices);
 const m=new T.SkinnedMesh(geo,new T.MeshPhysicalMaterial({name:'Unhas',color:0xe1ae96,roughness:.58,clearcoat:.15,clearcoatRoughness:.52,side:T.DoubleSide}));m.name='Unhas_detalhe';root.add(m);root.updateMatrixWorld(true);m.bind(skeleton,surface.bindMatrix);m.frustumCulled=false;
 function sync(){const a=geo.attributes.position.array;for(let i=0;i<anchors.length;i++){const q=anchors[i];let x=0,y=0,z=0;for(let j=0;j<3;j++){const id=q.ids[j],w=q.weights[j];x+=p.getX(id)*w;y+=p.getY(id)*w;z+=p.getZ(id)*w;}a[i*3]=x;a[i*3+1]=y+(q.hand?0:q.off);a[i*3+2]=z+(q.hand?q.off:0);}geo.attributes.position.needsUpdate=true;geo.computeVertexNormals();if(anchors.length)geo.computeBoundingSphere();}
 sync();return {mesh:m,sync};
}

function createBody(){
 const root=new T.Group();root.name='IlhamaBody_preview_v23';const joints={},bones=[],forms=[],meshes=[];
 function bone(parent,name,x,y,z){const b=new T.Bone();b.name=name;b.position.set(x,y,z);parent.add(b);joints[name]=b;bones.push(b);return b;}
 const pelvis=bone(root,'pelvis',0,.76,0),spine=bone(pelvis,'spine',0,.13,0),chest=bone(spine,'chest',0,.225,0),neck=bone(chest,'neck',0,.115,0),head=bone(neck,'head',0,.115,0);
 for(const [side,sgn] of [['left',-1],['right',1]]){
  const hip=bone(pelvis,side+'_hip',sgn*.093,-.018,0),knee=bone(hip,side+'_knee',sgn*.016,-.327,.006),ankle=bone(knee,side+'_ankle',sgn*.005,-.326,-.006);
  const shoulder=bone(chest,side+'_shoulder',sgn*.204,.027,0),elbow=bone(shoulder,side+'_elbow',sgn*.055,-.205,.007),wrist=bone(elbow,side+'_wrist',sgn*.019,-.199,.016);
 }
 root.updateMatrixWorld(true);
 function ell(name,x,y,z,rx,ry,rz,k=.019,angle=0){forms.push({bi:bones.indexOf(joints[name]),x,y,z,rx,ry,rz,k,c:Math.cos(angle),s:Math.sin(angle),bound:Math.max(rx,ry,rz)+.10});}
 // Core sculpt: smoothly merged volumes, not visible component seams.
 ell('pelvis',0,.795,-.005,.169,.119,.109,.034);
 ell('spine',0,.925,.001,.158,.180,.113,.048);
 ell('chest',0,1.092,-.012,.198,.168,.121,.046);
 ell('chest',0,1.174,-.004,.165,.078,.103,.035);
 ell('neck',0,1.245,-.008,.061,.112,.065,.028);
 // Stylized head; cheek and jaw volumes blended with the cranium.
 ell('head',0,1.463,-.012,.156,.171,.151,.030);
 // Broad upper skull and occipital volume: soften the crown without increasing height.
 ell('head',0,1.535,-.018,.121,.093,.120,.024);
 ell('head',0,1.467,-.047,.128,.132,.121,.020);
 ell('head',0,1.402,.020,.128,.113,.121,.029);
 ell('head',0,1.354,.035,.094,.065,.101,.027);
 ell('head',0,1.333,.076,.072,.040,.084,.025);
 ell('head',0,1.344,.098,.064,.037,.052,.024);
 ell('head',0,1.324,.092,.057,.028,.046,.021);
 // Blend the mouth support into the cheeks and chin, avoiding a protruding isolated tip.
 ell('head',0,1.367,.086,.066,.043,.053,.025);
 ell('head',0,1.487,.132,.014,.043,.021,.013);
 ell('head',0,1.458,.152,.020,.019,.024,.013);
 ell('head',0,1.434,.135,.012,.019,.015,.010);
 for(const [side,s] of [['left',-1],['right',1]]){
  ell('head',s*.154,1.425,-.008,.023,.044,.027,.014);
  ell('head',s*.155,1.396,-.002,.016,.020,.020,.011);
  ell('head',s*.018,1.452,.146,.014,.012,.018,.009);
  ell('head',s*.080,1.389,.071,.047,.060,.057,.025);
  const sn=side+'_';
  ell(sn+'hip',s*.094,.725,-.003,.094,.152,.096,.026);
  ell(sn+'hip',s*.102,.591,.006,.082,.166,.081,.032,s*.025);
  ell(sn+'knee',s*.109,.425,.008,.060,.105,.062,.037);
  ell(sn+'knee',s*.113,.296,-.012,.064,.155,.066,.029);
  ell(sn+'ankle',s*.114,.137,-.003,.044,.11,.045,.031);
  ell(sn+'ankle',s*.115,.071,.055,.061,.066,.107,.024);
  ell(sn+'ankle',s*.115,.049,.118,.068,.043,.066,.018);
  for(let t=0;t<5;t++){const x=s*(.068+t*.023),z=.172-t*.007;ell(sn+'ankle',x,.034,z,.0165-t*.0009,.027-t*.001,.033-t*.003,.006);}
  ell(sn+'shoulder',s*.208,1.142,0,.078,.108,.079,.041);
  ell(sn+'shoulder',s*.235,1.048,.002,.070,.139,.067,.037,s*.19);
  ell(sn+'elbow',s*.259,.937,.007,.052,.087,.053,.032);
  ell(sn+'elbow',s*.271,.864,.022,.057,.117,.052,.029,s*.09);
  ell(sn+'wrist',s*.279,.748,.023,.037,.070,.038,.022);
  ell(sn+'wrist',s*.286,.706,.025,.044,.052,.033,.018);
  for(let t=0;t<4;t++){const x=s*(.258+t*.019),y=[.657,.649,.653,.664][t];ell(sn+'wrist',x,y,.036,.0115,.033,.016,.006);}
  ell(sn+'wrist',s*.245,.700,.046,.017,.032,.018,.013,-s*.30);
 }
 function distance(p,x,y,z){const dx=x-p.x,dy=y-p.y,dz=z-p.z;if(Math.abs(dx)>p.bound||Math.abs(dy)>p.bound||Math.abs(dz)>p.bound)return 1;const X=(dx*p.c+dy*p.s)/p.rx,Y=(-dx*p.s+dy*p.c)/p.ry,Z=dz/p.rz,k0=Math.sqrt(X*X+Y*Y+Z*Z);return (k0-1)*Math.min(p.rx,p.ry,p.rz);}
 function field(x,y,z){let d=1;for(const f of forms)d=smooth(d,distance(f,x,y,z),f.k);return Math.max(d,-y);}
 // Marching tetrahedra: global edge cache welds adjacent tetrahedra into one surface.
 const step=.0125,x0=-.4,y0=-.025,z0=-.225,nx=65,ny=137,nz=38,n=nx*ny*nz,plane=nx*ny,values=new Float32Array(n);
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)values[z*plane+y*nx+x]=field(x0+x*step,y0+y*step,z0+z*step);
 const vertices=[],triangles=[],colors=[],indices=[],weights=[],edge=new Map(),palette={skin:new T.Color(0xe2a075),shade:new T.Color(0xc48665),shorts:new T.Color(0x624338),hem:new T.Color(0x473127)};
 function pos(i){return [x0+(i%nx)*step,y0+(Math.floor(i/nx)%ny)*step,z0+Math.floor(i/plane)*step];}
 function vertex(a,b){const key=Math.min(a,b)*n+Math.max(a,b);if(edge.has(key))return edge.get(key);const A=pos(a),B=pos(b),u=clamp(values[a]/(values[a]-values[b]),0,1),x=A[0]+(B[0]-A[0])*u,y=A[1]+(B[1]-A[1])*u,z=A[2]+(B[2]-A[2])*u,i=vertices.length/3;vertices.push(x,y,z);
  const ds=forms.map(f=>({f,d:distance(f,x,y,z)})).sort((a,b)=>a.d-b.d),sum=new Map(),best=ds[0].d;
  for(const {f,d} of ds){if(d-best>.055)break;const w=Math.exp(-Math.max(0,d-best)/.012);sum.set(f.bi,(sum.get(f.bi)||0)+w);}
  const ws=[...sum].sort((a,b)=>b[1]-a[1]).slice(0,4),total=ws.reduce((s,p)=>s+p[1],0);for(let k=0;k<4;k++){indices.push(ws[k]?.[0]||0);weights.push(ws[k]?ws[k][1]/total:0);}
  const c=palette.skin.clone(),shade=clamp((.045-z)*1.4,0,.19);c.lerp(palette.shade,shade);
  // Low-contrast pigment variation follows geometry and does not change the rig.
  const gaussian=(v,mid,width)=>Math.exp(-Math.pow((v-mid)/width,2));
  if(y>1.30){const ear=gaussian(Math.abs(x),.158,.021)*gaussian(y,1.411,.032);const cheek=gaussian(Math.abs(x),.087,.042)*gaussian(y,1.391,.035)*clamp((z-.055)*15,0,1);c.lerp(palette.shade,.16*ear+.07*cheek);}
  else{const elbow=gaussian(Math.abs(x),.259,.050)*gaussian(y,.937,.041),knee=gaussian(Math.abs(x),.109,.060)*gaussian(y,.425,.045);c.lerp(palette.shade,.07*Math.max(elbow,knee));}
  const ease=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
  const shortsRegion=(1-ease(.191,.216,Math.abs(x)))*ease(.571,.595,y)*(1-ease(.838,.86,y));
  if(shortsRegion>0){const cloth=palette.shorts.clone(),hem=Math.max(ease(.81,.835,y),1-ease(.596,.618,y));cloth.lerp(palette.hem,hem*.72);const seam=Math.exp(-Math.pow(x/.009,2))*ease(.70,.74,y);cloth.lerp(palette.hem,seam*.24);c.lerp(cloth,shortsRegion);}
  colors.push(c.r,c.g,c.b);edge.set(key,i);return i;
 }
 function tri(a,b,c,normal){if(a===b||b===c||c===a)return;const A=a*3,B=b*3,C=c*3,ux=vertices[B]-vertices[A],uy=vertices[B+1]-vertices[A+1],uz=vertices[B+2]-vertices[A+2],vx=vertices[C]-vertices[A],vy=vertices[C+1]-vertices[A+1],vz=vertices[C+2]-vertices[A+2],dot=(uy*vz-uz*vy)*normal[0]+(uz*vx-ux*vz)*normal[1]+(ux*vy-uy*vx)*normal[2];if(Math.abs(dot)<1e-16)return;triangles.push(a,dot>0?b:c,dot>0?c:b);}
 const tets=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
 for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
  const a=z*plane+y*nx+x,cube=[a,a+1,a+nx+1,a+nx,a+plane,a+plane+1,a+plane+nx+1,a+plane+nx];let inside=0;for(const i of cube)if(values[i]<0)inside++;if(!inside||inside===8)continue;
  for(const t of tets){const I=[],O=[];for(const j of t){const i=cube[j];(values[i]<0?I:O).push(i);}if(!I.length||!O.length)continue;const normal=[0,0,0];for(const i of O){const p=pos(i);for(let k=0;k<3;k++)normal[k]+=p[k]/O.length;}for(const i of I){const p=pos(i);for(let k=0;k<3;k++)normal[k]-=p[k]/I.length;}
   if(I.length===1){tri(vertex(I[0],O[0]),vertex(I[0],O[1]),vertex(I[0],O[2]),normal);}
   else if(I.length===3){tri(vertex(O[0],I[0]),vertex(O[0],I[1]),vertex(O[0],I[2]),normal);}
   else{const a=vertex(I[0],O[0]),b=vertex(I[0],O[1]),c=vertex(I[1],O[1]),d=vertex(I[1],O[0]);tri(a,b,c,normal);tri(a,c,d,normal);}
  }
 }
 refineTorso(vertices,colors);
 finishAvatar(vertices,colors);
 refineV23(vertices,colors);
 refineV23Polish(vertices,colors);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));geo.setIndex(triangles);geo.computeVertexNormals();geo.computeBoundingBox();
 const mat=setupBodyMaterials(geo),surface=new T.SkinnedMesh(geo,mat);surface.name='Corpo_continuo';root.add(surface);root.updateMatrixWorld(true);const skeleton=new T.Skeleton(bones);surface.bind(skeleton);surface.normalizeSkinWeights();surface.frustumCulled=false;meshes.push(surface);
 // Face details are projected onto the actual surface, not floating eyeball spheres.
 const white=new T.MeshStandardMaterial({color:0xfff1dd,roughness:.85,side:T.DoubleSide}),iris=new T.MeshStandardMaterial({color:0x71452e,roughness:.78,side:T.DoubleSide}),dark=new T.MeshStandardMaterial({color:0x33231f,roughness:.96,side:T.DoubleSide}),glint=new T.MeshBasicMaterial({color:0xfff6e9,side:T.DoubleSide}),lip=new T.MeshStandardMaterial({color:0xa36150,roughness:.87,side:T.DoubleSide}),lowerLip=new T.MeshStandardMaterial({color:0xb97965,roughness:.85,side:T.DoubleSide}),mouthCrease=new T.MeshStandardMaterial({color:0x704338,roughness:1,side:T.DoubleSide}),noseShade=new T.MeshStandardMaterial({color:0x99694f,roughness:1,side:T.DoubleSide});
 const origin=head.getWorldPosition(new T.Vector3());
 // Find the outer facial surface at each x/y using the same field as the body.
 function front(x,y){let hi=.25,lo=hi-.004;for(;lo>-.18&&field(x,y,lo)>0;lo-=.004)hi=lo;if(lo<=-.18)return null;for(let i=0;i<12;i++){const mid=(hi+lo)/2;if(field(x,y,mid)>0)hi=mid;else lo=mid;}return (hi+lo)/2;}
 const faceLift=.060;
 function local(x,y,offset){y+=faceLift;const z=front(x,y);if(z===null)throw Error('Detalhe facial fora da superfície');return new T.Vector3(x-origin.x,y-origin.y,z+offset-origin.z);}
 function patch(name,mat,cx,cy,rx,ry,offset,shape='round',tilt=0){
  const vertices=[],idx=[],rings=6,segments=48;const center=local(cx,cy,offset);vertices.push(center.x,center.y,center.z);
  for(let r=1;r<=rings;r++)for(let j=0;j<segments;j++){const t=j*2*Math.PI/segments,co=Math.cos(t),si=Math.sin(t),u=r/rings;let dx=rx*co*u,dy=ry*si*u*(shape==='almond'?(1-.36*Math.abs(co)):1);const X=cx+dx,Y=cy+dy+tilt*dx;const p=local(X,Y,offset);vertices.push(p.x,p.y,p.z);}
  for(let j=0;j<segments;j++){const next=(j+1)%segments;idx.push(0,1+j,1+next);for(let r=1;r<rings;r++){const a=1+(r-1)*segments+j,b=1+(r-1)*segments+next,c=1+r*segments+j,d=1+r*segments+next;idx.push(a,c,b,b,c,d);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(idx);g.computeVertexNormals();const mesh=new T.Mesh(g,mat);mesh.name=name;head.add(mesh);meshes.push(mesh);
 }
 function stripe(name,mat,points,r,offset){
  const curve=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0))),v=[],ix=[],n=32;
  for(let i=0;i<=n;i++){const t=i/n,p=curve.getPoint(t),tan=curve.getTangent(t),w=r*(.3+.7*Math.sin(Math.PI*t)**.45),len=Math.hypot(tan.x,tan.y)||1;for(const s of [-1,1]){const a=local(p.x-s*tan.y/len*w,p.y+s*tan.x/len*w,offset);v.push(a.x,a.y,a.z);}if(i){const a=2*i-2,b=a+1,c=a+2,d=a+3;ix.push(a,c,b,b,c,d);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();const mesh=new T.Mesh(g,mat);mesh.name=name;head.add(mesh);meshes.push(mesh);
 }
 for(const s of [-1,1]){
  const side=s<0?'L':'R',cx=s*.066,cy=1.438,tilt=s*.07;
  patch('contorno_olho_'+side,dark,cx,cy,.043,.032,.0035,'almond',tilt);
  patch('esclera_'+side,white,cx,cy-.002,.0375,.0245,.0055,'almond',tilt);
  patch('iris_'+side,iris,cx-s*.003,cy-.001,.020,.022,.007,'round');
  patch('pupila_'+side,dark,cx-s*.003,cy-.001,.011,.016,.0085,'round');
  patch('brilho_'+side,glint,cx-s*.003-.006,cy+.009,.005,.006,.010,'round');
  stripe('sobrancelha_'+side,dark,[[s*.028,1.481],[s*.060,1.492],[s*.085,1.490],[s*.108,1.480]],.008,.0038);
  stripe('pálpebra_'+side,dark,[[s*.026,1.44],[s*.052,1.466],[s*.082,1.464],[s*.107,1.442]],.0038,.006);
  stripe('narina_'+side,noseShade,[[s*.010,1.385],[s*.016,1.383],[s*.023,1.385]],.0021,.0030);
 }
 // Closed, relaxed mouth: softly shaped upper/lower lip, fine central crease.
 // Sculpt both lips as curved 3D surfaces following the actual facial surface.
 const mouthY=1.363,mouthHalf=.037;
 function lipSeam(u){return mouthY+.0012*Math.pow(u,2)-.0015*Math.exp(-Math.pow(u/.18,2));}
 function sculptLip(name,material,upper){
  const v=[],idx=[],cols=48,rows=10;
  for(let i=0;i<=cols;i++){
   const u=-1+2*i/cols,x=mouthHalf*u,taper=Math.pow(Math.max(0,1-u*u),.78);
   const cupid=1-.22*Math.exp(-Math.pow(u/.16,2))+.13*Math.exp(-Math.pow((Math.abs(u)-.3)/.18,2));
   const thickness=(upper?.0115*cupid:.0135)*taper;
   for(let j=0;j<=rows;j++){
    const t=j/rows,y=lipSeam(u)+(upper?1:-1)*thickness*t;
    const relief=.0035+taper*(.004*(1-t)+(upper?.0045:.0065)*Math.sin(Math.PI*t));
    const p=local(x,y,relief);v.push(p.x,p.y,p.z);
    if(i&&j){const a=i*(rows+1)+j,b=a-1,c=a-(rows+1),d=c-1;idx.push(a,b,c,b,d,c);}
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();
  const m=new T.Mesh(g,material);m.name=name;head.add(m);meshes.push(m);
 }
 sculptLip('labio_superior',lip,true);
 sculptLip('labio_inferior',lowerLip,false);
 const seamPoints=Array.from({length:13},(_,i)=>{const u=-1+i/6;return [mouthHalf*u,lipSeam(u)];});
 stripe('boca',mouthCrease,seamPoints,.0017,.0084);
 stripe('sombra_labio',lip,[[-.014,1.345],[0,1.344],[.014,1.345]],.0009,.0033);
 enhanceFaceMaterials(meshes,surface);
 for(const m of meshes){if(m.name.startsWith('sobrancelha_')){m.material=m.material.clone();m.material.color.setHex(0x453128);m.material.roughness=.84;}if(m.name.startsWith('pálpebra_')){m.material=m.material.clone();m.material.color.setHex(0x684838);}}
 const garment=buildClothShell(surface,skeleton,root),corneas=buildCorneas(meshes),hair=buildHair(head,origin),nails=buildNails(surface,skeleton,root);
 const syncDetails=()=>{garment.sync();nails.sync();for(const c of corneas)c.sync();};
 root.userData.hair=hair.group;root.userData.hairDetail=hair.detail;root.userData.nails=nails.mesh;root.userData.garment=garment.mesh;
 root.userData.syncDetails=syncDetails;
 root.userData.detailStats=garment.stats;
 function setPose(name){if(!['neutral','calibration'].includes(name))throw Error('Pose desconhecida');for(const [side,s] of [['left',-1],['right',1]]){joints[side+'_shoulder'].rotation.set(0,0,name==='calibration'?s*.53:0);joints[side+'_elbow'].rotation.set(0,0,0);}root.updateMatrixWorld(true);skeleton.update();}
 function setStyle(mode){if(!['soft','toon'].includes(mode))throw Error('Estilo inválido');if(mode==='toon'){if(!surface.userData.stylized){surface.userData.stylized=mat.map(m=>{const q=m.clone();q.roughness=1;q.bumpScale*=.45;return q;});Object.defineProperty(surface.userData.stylized,'wireframe',{get(){return this[0].wireframe;},set(v){for(const m of this)m.wireframe=v;}});}surface.material=surface.userData.stylized;}else surface.material=mat;}
 // Preserve the studio wireframe toggle when materials are split into skin and cloth.
 for(const group of [mat])Object.defineProperty(group,'wireframe',{get(){return this[0].wireframe;},set(v){for(const m of this)m.wireframe=v;}});

 setPose('neutral');
 if(typeof document!=='undefined'&&typeof window!=='undefined'){
  try{installSculptEditor({root,joints,surface,meshes},front,origin);}catch(e){console.error('Editor 3D:',e);}
 }
 // Show the actual loaded model revision, after the studio finishes initializing.
 if(typeof document!=='undefined' && typeof window!=='undefined'){
  Promise.resolve().then(()=>{
   const status=document.getElementById('status');
   if(status&&status.textContent==='Corpo 3D carregado'){
    status.textContent='Corpo 3D carregado · V23 experimental';
    const info=document.getElementById('info');
    if(info)info.textContent+=' · V23 experimental · Malha e camadas de detalhes · Base V15';
   }
  });
 }
 return {root,joints,skeleton,meshes,surface,geometry:geo,setPose,setStyle,stats:{vertices:vertices.length/3,triangles:triangles.length/3}};
}

/* Touch-first mesh editor. All operations stay in this preview until exported. */
function installSculptEditor(body,front,headOrigin){
 const vp=document.getElementById('viewport'),status=document.getElementById('status');
 if(!vp||!document.getElementById('focusHead')||document.getElementById('ilhamaSculpt'))return;
 const {surface,meshes,root}=body;
 const parts=[surface,...meshes.filter(m=>m!==surface)].map(m=>({m,g:m.geometry,p:m.geometry.attributes.position,origin:m===surface?new T.Vector3():headOrigin.clone()}));
 const initial=parts.map(p=>p.p.array.slice()),snapshot=()=>parts.map(p=>p.p.array.slice());
 let captured=null,pending=false,canvas=null,stroke=null,history=[],redo=[],log=[],active=null;
 const panel=document.createElement('section');panel.id='ilhamaSculpt';
 panel.innerHTML=`<style>
 #ilhamaSculpt{padding:12px 0;display:grid;gap:9px;color:inherit}
 #ilhamaSculpt .tools{display:flex;flex-wrap:wrap;gap:6px}
 #ilhamaSculpt button{min-height:42px;padding:7px 10px;flex:1 1 auto;border:1px solid #54736e;border-radius:8px;background:#243c42;color:#ecf5ef;font:inherit}
 #ilhamaSculpt button[aria-pressed=true]{background:#426f67;border-color:#9ed4c6}
 #ilhamaSculpt button:disabled{opacity:.45}
 #ilhamaSculpt label{display:flex;align-items:center;justify-content:space-between;gap:8px}
 #ilhamaSculpt input[type=range]{width:48%;accent-color:#8bbcad}
 #ilhamaSculpt select,#ilhamaSculpt textarea{background:#17292e;color:#ecf5ef;border:1px solid #54736e;border-radius:7px;padding:8px;max-width:100%;font:inherit}
 #ilhamaSculpt .arrows{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
 #ilhamaSculpt small{line-height:1.4;color:#c0d4ce}
 </style>
 <strong>Editor de modelagem 3D · V23 experimental</strong>
 <div class="tools"><button type="button" id="scHair" aria-pressed="true">Cabelo: visível</button><button type="button" id="scInspect">Gerar vistas de inspeção</button></div>
 <small>Inspeção real da malha: frente, lateral, costas, rosto, mãos, pés e tecido; comparação com V22 congelada.</small>
 <div id="scInspection" hidden></div>
 <div class="tools" id="scModes">
 <button type="button" data-mode="orbit" aria-pressed="true">Girar câmera</button>
 <button type="button" data-mode="grab" aria-pressed="false">Mover pincel</button>
 <button type="button" data-mode="inflate" aria-pressed="false">Dar volume</button>
 <button type="button" data-mode="deflate" aria-pressed="false">Retirar volume</button></div>
 <label>Raio do pincel <output id="scRadiusLabel">6 cm</output><input id="scRadius" type="range" min="2" max="22" value="6"></label>
 <label>Força <output id="scStrengthLabel">30%</output><input id="scStrength" type="range" min="5" max="100" value="30"></label>
 <label><span>Espelhar pincel nos dois lados</span><input id="scMirror" type="checkbox" checked></label>
 <label>Selecionar parte <select id="scPart"><option value="mouth">Boca</option><option value="eyes">Olhos</option><option value="brows">Sobrancelhas</option><option value="nose">Nariz</option><option value="chin">Queixo</option><option value="ears">Orelhas</option><option value="head">Cabeça</option><option value="neck">Pescoço</option><option value="torso">Tronco</option></select></label>
 <label>Passo das setas <select id="scStep"><option value=".005">0,5 cm</option><option value=".01" selected>1 cm</option><option value=".025">2,5 cm</option><option value=".03">3 cm</option></select></label>
 <div class="arrows"><span></span><button type="button" data-arrow="0,1,0">↑ Subir</button><span></span><button type="button" data-arrow="-1,0,0">← Esquerda</button><button type="button" data-arrow="0,-1,0">↓ Descer</button><button type="button" data-arrow="1,0,0">Direita →</button><button type="button" data-arrow="0,0,-1">Recuar</button><span></span><button type="button" data-arrow="0,0,1">Avançar</button></div>
 <div class="tools"><button type="button" id="scUndo">Desfazer</button><button type="button" id="scRedo">Refazer</button><button type="button" id="scReset">Restaurar V15</button></div>
 <details open id="scFacePanel" style="border:1px solid #54736e;border-radius:8px;padding:10px">
 <summary style="font-weight:700;cursor:pointer">Criação facial — modelos e detalhes</summary>
 <div style="display:grid;gap:9px;margin-top:10px">
 <label>Editar <select id="scFacePart"><option value="eyes">Olhos</option><option value="mouth">Boca</option></select></label>
 <div id="scGallery" class="tools" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px"></div>
 <small>Escolha um modelo para testar no personagem. Ajuste os controles para personalizar o formato.</small>
 <label>Largura <output id="scFWVal">100%</output><input id="scFW" type="range" min="65" max="140" value="100"></label>
 <label>Altura / abertura <output id="scFHVal">100%</output><input id="scFH" type="range" min="55" max="145" value="100"></label>
 <label>Relevo <output id="scFZVal">100%</output><input id="scFZ" type="range" min="60" max="140" value="100"></label>
 <label>Inclinação <output id="scFTVal">0°</output><input id="scFT" type="range" min="-20" max="20" value="0"></label>
 <label id="scSpaceRow">Distância entre olhos <output id="scFSVal">0 mm</output><input id="scFS" type="range" min="-12" max="12" value="0"></label>
 <label id="scCurveRow">Curvatura <output id="scFCVal">0%</output><input id="scFC" type="range" min="-100" max="100" value="0"></label>
 <div class="tools"><button type="button" id="scFaceApply">Aplicar ajustes</button><button type="button" id="scFaceDefault">Restaurar formato original</button><button type="button" id="scFaceZoom">Aproximar rosto</button></div>
 <small>As setas acima continuam disponíveis para mover olhos e boca. A restauração do formato mantém a posição geral da parte.</small>
 </div></details>
 <div class="tools"><button type="button" id="scServerSave">Salvar no servidor</button><button type="button" id="scServerLoad">Carregar último salvo</button></div>
 <div class="tools"><button type="button" id="scLocalLoad">Recuperar rascunho do celular</button><button type="button" id="scExport">Exportar código</button><button type="button" id="scImport">Importar ajustes</button></div>
 <textarea id="scData" rows="4" hidden placeholder="Cole aqui o código de ajustes salvo anteriormente."></textarea>
 <div class="tools" id="scTransfer" hidden><button type="button" id="scCopy">Copiar ajustes</button><button type="button" id="scApply">Aplicar código</button></div>
 <small id="scMsg" role="status">Use as setas ou selecione um pincel e toque no personagem. Para girar, volte ao modo câmera. Edite na pose parada.</small>
 `;
 vp.insertAdjacentElement('afterend',panel);
 const $=id=>panel.querySelector('#'+id),msg=t=>{$('scMsg').textContent=t;};
 $('scTransfer').style.display='none';
 const ring=document.createElement('div');ring.style.cssText='position:absolute;border:2px solid #c5fff0;border-radius:50%;pointer-events:none;transform:translate(-50%,-50%);display:none;z-index:5;box-shadow:0 0 0 1px #1c3738';if(getComputedStyle(vp).position==='static')vp.style.position='relative';vp.appendChild(ring);
 let inspectionRendering=false;
 $('scHair').onclick=()=>{const h=root.userData.hair;h.visible=!h.visible;$('scHair').setAttribute('aria-pressed',String(h.visible));$('scHair').textContent=h.visible?'Cabelo: visível':'Cabelo: oculto';draw();};
 $('scInspect').onclick=async()=>{
  if(!captured){msg('A cena ainda não está pronta.');return;}
  const button=$('scInspect'),box=$('scInspection');button.disabled=true;box.hidden=false;box.textContent='Gerando vistas reais da malha…';
  neutral();finish();
  const {renderer,scene,camera}=captured,views=[['Frente',0,.825,1.02,0],['Lateral',Math.PI/2,.825,1.02,0],['Costas',Math.PI,.825,1.02,0],['Rosto',.13,1.46,.235,0],['Mão direita',.18,.70,.105,.28],['Pés',.20,.12,.18,0],['Tecido',.22,.72,.21,0]];
  let prior=null;const size=renderer.getSize(new T.Vector2()),pixel=renderer.getPixelRatio(),bg=scene.background,visibility=root.visible;let oldSceneRoot=null;const grid=scene.children.find(o=>o.type==='GridHelper'),gridVisible=grid?.visible;
  function addView(label,angle,center,h,shift){
   const cam=new T.OrthographicCamera(-h*.8,h*.8,h,-h,.1,20),r=5;cam.position.set(shift+r*Math.sin(angle),center+h*.1,r*Math.cos(angle));cam.lookAt(shift,center,0);cam.updateProjectionMatrix();
   if(root.userData.hairDetail)root.userData.hairDetail.visible=h<.7;if(root.userData.nails)root.userData.nails.visible=h<.75;
   renderer.render(scene,cam);
   const figure=document.createElement('figure');figure.style.cssText='margin:0;min-width:0';const im=document.createElement('img');im.src=renderer.domElement.toDataURL('image/png');im.alt=label;im.style.cssText='width:100%;border-radius:6px';const title=document.createElement('figcaption');title.textContent=label;figure.append(im,title);box.appendChild(figure);
  }
  try{
   const response=await fetch('https://raw.githubusercontent.com/ilhamajogo/Ilhama/65453d56a637709621cb56c31817b2d9e905f606/public/studio3d/body-v17.js');if(response.ok){const src=await response.text();prior=new Function('require','const module={exports:{}};\n'+src+'\nreturn module.exports;')(()=>T).createBody();oldSceneRoot=prior.root;oldSceneRoot.visible=false;scene.add(oldSceneRoot);}
  }catch(e){console.warn('Comparação V22:',e);}
  try{
   inspectionRendering=true;renderer.setPixelRatio(1);renderer.setSize(480,600,false);scene.background=new T.Color(0x283338);if(grid)grid.visible=false;
   box.textContent='';box.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px';
   for(const view of views)addView(...view);
   if(prior){
    // Match current user sculpt delta on the historical surface for a fair visual inspection.
    const oldMeshes=new Map(prior.meshes.map(m=>[m.name,m]));
    for(let j=0;j<parts.length;j++){const p=parts[j],q=oldMeshes.get(p.m.name);if(!q||q.geometry.attributes.position.array.length!==p.p.array.length)continue;const a=q.geometry.attributes.position.array;for(let k=0;k<a.length;k++)a[k]+=p.p.array[k]-initial[j][k];q.geometry.attributes.position.needsUpdate=true;q.geometry.computeVertexNormals();q.geometry.computeBoundingSphere();}
    root.visible=false;oldSceneRoot.visible=true;addView('V22 · frente',0,.825,1.02,0);oldSceneRoot.visible=false;root.visible=true;addView('V23 · frente',0,.825,1.02,0);const hairVisible=root.userData.hair?.visible;if(root.userData.hair)root.userData.hair.visible=false;addView('V23 · sem cabelo (comparação)',0,.825,1.02,0);if(root.userData.hair)root.userData.hair.visible=hairVisible;
   }else{const t=document.createElement('p');t.textContent='V22 indisponível para comparação nesta conexão.';box.appendChild(t);}
   msg('Vistas geradas pelo Three.js a partir da malha atual.');
  }catch(e){msg('Falha na inspeção: '+e.message);}finally{
   root.visible=visibility;scene.background=bg;if(grid)grid.visible=gridVisible;if(oldSceneRoot){scene.remove(oldSceneRoot);oldSceneRoot.traverse(o=>{if(o.isMesh){o.geometry?.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m?.dispose();}});}
   if(root.userData.hairDetail)root.userData.hairDetail.visible=(camera.top-camera.bottom)<1.25;if(root.userData.nails)root.userData.nails.visible=(camera.top-camera.bottom)<1.5;renderer.setPixelRatio(pixel);renderer.setSize(size.x,size.y,false);inspectionRendering=false;button.disabled=false;renderer.render(scene,camera);
  }
 };
 function draw(){if(!captured||pending)return;pending=true;requestAnimationFrame(()=>{pending=false;if(captured){const {renderer,scene,camera}=captured;renderer.render(scene,camera);}});}
 function refresh(){for(const p of parts){p.p.needsUpdate=true;p.g.computeVertexNormals();p.g.computeBoundingBox();p.g.computeBoundingSphere();}surface.boundingSphere=null;surface.boundingBox=null;root.userData.syncDetails?.();draw();}
 function restore(arr){parts.forEach((p,i)=>p.p.array.set(arr[i]));refresh();}
 function controls(){ $('scUndo').disabled=!history.length;$('scRedo').disabled=!redo.length;}
 function begin(){active={before:snapshot(),ops:[]};}
 function sendDraft(action,automatic=false){window.parent.postMessage({kind:'ilhama-studio3d-v17',action,automatic,data:{format:'ilhama-sculpt-v1',base:'V15',groups:log}},'*');}
 function backup(){sendDraft('backup');}
 function finish(){if(!active)return;if(active.ops.length){history.push(active);if(history.length>15)history.shift();log.push(active.ops);redo=[];backup();}active=null;controls();}
 function weight(x,y,z,c,r){const d=Math.hypot(x-c[0],y-c[1],z-c[2])/r;if(d>=1)return 0;const t=1-d;return t*t*(3-2*t);}
 function deform(op){
  const c=op.c,d=op.d,r=op.r,mirror=op.mirror&&Math.abs(c[0])>.009,mc=[-c[0],c[1],c[2]];
  for(const p of parts){const a=p.p.array,o=p.origin;for(let i=0;i<a.length;i+=3){const x=a[i]+o.x,y=a[i+1]+o.y,z=a[i+2]+o.z,w=weight(x,y,z,c,r),w2=mirror?weight(x,y,z,mc,r):0,den=Math.max(1,w+w2);if(w||w2){a[i]+=d[0]*(w-w2)/den;a[i+1]+=d[1]*(w+w2)/den;a[i+2]+=d[2]*(w+w2)/den;}}}
 }
 // Rasterize the deformed front surface for facial features to remain attached.
 function depthMap(){
  const a=surface.geometry.attributes.position.array,idx=surface.geometry.index.array,N=161,M=151,x0=-.24,y0=1.22,h=.003,data=new Float32Array(N*M).fill(-Infinity);
  for(let i=0;i<idx.length;i+=3){
   const ia=idx[i]*3,ib=idx[i+1]*3,ic=idx[i+2]*3,ax=a[ia],ay=a[ia+1],bx=a[ib],by=a[ib+1],cx=a[ic],cy=a[ic+1];
   if(Math.max(ay,by,cy)<y0||Math.min(ay,by,cy)>y0+(M-1)*h)continue;
   const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<1e-11)continue;
   const l=Math.max(0,Math.ceil((Math.min(ax,bx,cx)-x0)/h)),r=Math.min(N-1,Math.floor((Math.max(ax,bx,cx)-x0)/h)),b=Math.max(0,Math.ceil((Math.min(ay,by,cy)-y0)/h)),t=Math.min(M-1,Math.floor((Math.max(ay,by,cy)-y0)/h));
   for(let yy=b;yy<=t;yy++)for(let xx=l;xx<=r;xx++){const X=x0+xx*h,Y=y0+yy*h,u=((by-cy)*(X-cx)+(cx-bx)*(Y-cy))/den,v=((cy-ay)*(X-cx)+(ax-cx)*(Y-cy))/den,w=1-u-v;if(Math.min(u,v,w)>=-.00001){const z=u*a[ia+2]+v*a[ib+2]+w*a[ic+2],j=yy*N+xx;if(z>data[j])data[j]=z;}}
  }
  return (x,y)=>{const X=(x-x0)/h,Y=(y-y0)/h,ix=Math.floor(X),iy=Math.floor(Y);if(ix>=0&&iy>=0&&ix<N-1&&iy<M-1){const k=iy*N+ix,vs=[data[k],data[k+1],data[k+N],data[k+N+1]];if(vs.every(Number.isFinite)){const u=X-ix,v=Y-iy;return (1-v)*((1-u)*vs[0]+u*vs[1])+v*((1-u)*vs[2]+u*vs[3]);}}return front(x,y);};
 }
 const featureGroups={mouth:/^(labio_|boca$|sombra_labio$)/,eyes:/^(contorno_olho_|esclera_|iris_|pupila_|brilho_|pálpebra_)/,brows:/^sobrancelha_/};
 const regions={nose:{c:[0,1.461,.148],r:.055},chin:{c:[0,1.333,.12],r:.085},ears:{c:[.155,1.42,-.006],r:.055,mirror:true},head:{c:[0,1.46,0],r:.24},neck:{c:[0,1.245,0],r:.09},torso:{c:[0,.98,0],r:.28}};
 function arrow(op){const d=op.d,pattern=featureGroups[op.part];if(pattern){
   const sample=depthMap(),selected=parts.filter(p=>pattern.test(p.m.name)),changes=[];
   for(const p of selected){const a=p.p.array,o=p.origin,next=a.slice();for(let i=0;i<a.length;i+=3){const x=a[i]+o.x,y=a[i+1]+o.y,old=sample(x,y),z=sample(x+d[0],y+d[1]);if(old===null||z===null||!Number.isFinite(old)||!Number.isFinite(z))throw Error('Limite da superfície atingido.');next[i]+=d[0];next[i+1]+=d[1];next[i+2]+=z-old+d[2];}changes.push([p,next]);}
   for(const [p,next] of changes)p.p.array.set(next);
  }else{const q=regions[op.part];if(!q)throw Error('Parte desconhecida');deform({c:q.c,r:q.r,d,mirror:!!q.mirror});}
 }
 const shapes={eyes:{original:[1,1,1],round:[.92,1.24,1],almond:[1.07,.83,1],wide:[1.20,.90,1],narrow:[1.02,.65,1]},mouth:{original:[1,1,1],full:[1,1.28,1.18],thin:[1,.68,.76],wide:[1.20,.90,1],small:[.82,.84,.9],soft:[.96,.90,.85]}};
 function shape(op){
  const factors=shapes[op.part]?.[op.preset];if(!factors)throw Error('Formato inválido.');
  const selected=parts.filter(p=>featureGroups[op.part].test(p.m.name)),sample=depthMap();
  const sets=op.part==='eyes'?[selected.filter(p=>p.m.name.endsWith('_L')),selected.filter(p=>p.m.name.endsWith('_R'))]:[selected];
  const changes=[];
  function bounds(group,original){let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(const p of group){const a=original?initial[parts.indexOf(p)]:p.p.array,o=p.origin;for(let i=0;i<a.length;i+=3){x0=Math.min(x0,a[i]+o.x);x1=Math.max(x1,a[i]+o.x);y0=Math.min(y0,a[i+1]+o.y);y1=Math.max(y1,a[i+1]+o.y);}}return {x:(x0+x1)/2,y:(y0+y1)/2,w:x1-x0,h:y1-y0};}
  for(const group of sets){if(!group.length)continue;const base=bounds(group,true),cur=bounds(group,false),sx=base.w*factors[0]/Math.max(cur.w,.0001),sy=base.h*factors[1]/Math.max(cur.h,.0001);
   for(const p of group){const a=p.p.array,o=p.origin,next=a.slice();for(let i=0;i<a.length;i+=3){const x=a[i]+o.x,y=a[i+1]+o.y,z=a[i+2]+o.z,X=cur.x+(x-cur.x)*sx,Y=cur.y+(y-cur.y)*sy,old=sample(x,y),depth=sample(X,Y);if(!Number.isFinite(old)||!Number.isFinite(depth))throw Error('Formato ultrapassa o contorno do rosto.');next[i]=X-o.x;next[i+1]=Y-o.y;next[i+2]=depth+Math.max(.001,z-old)*(op.part==='mouth'?factors[2]:1)-o.z;}changes.push([p,next]);}
  }
  for(const [p,a] of changes)p.p.array.set(a);
 }
 const facePresets={
 eyes:{natural:['Natural',100,100,100,0,0,0],round:['Redondos',90,125,100,0,0,0],almond:['Amendoados',110,86,100,0,0,0],wide:['Alongados',125,84,100,0,0,0],narrow:['Estreitos',103,60,100,0,0,0],soft:['Suaves',100,107,90,-3,0,10],angular:['Angulares',108,79,100,8,0,0],droop:['Caídos',105,95,100,-13,0,0],lift:['Elevados',105,95,100,13,0,0]},
 mouth:{natural:['Natural',100,100,100,0,0,0],full:['Volumosa',104,124,127,0,0,0],thin:['Fina',100,62,75,0,0,0],wide:['Larga',128,95,100,0,0,0],small:['Pequena',73,87,95,0,0,0],soft:['Suave',95,95,90,0,0,0],cupid:['Arco de cupido',100,113,112,0,0,0],straight:['Reta',113,75,85,0,0,0],smile:['Sorriso leve',110,100,100,0,0,45],downturned:['Cantos baixos',100,95,100,0,0,-42]}
 };
 function validFeature(op){if(!op||!Object.hasOwn(facePresets,op.part)||!Object.hasOwn(facePresets[op.part],op.preset)||!op.p)return false;const ranges={w:[.65,1.4],h:[.55,1.45],z:[.6,1.4],tilt:[-20,20],space:[-.012,.012],curve:[-1,1]};return Object.entries(ranges).every(([k,[a,b]])=>typeof op.p[k]==='number'&&Number.isFinite(op.p[k])&&op.p[k]>=a&&op.p[k]<=b);}
 function advancedFeature(op){
  if(!validFeature(op))throw Error('Formato inválido.');
  const p=op.p,eyes=op.part==='eyes',selected=parts.filter(q=>featureGroups[op.part].test(q.m.name)),sets=eyes?[selected.filter(q=>q.m.name.endsWith('_L')),selected.filter(q=>q.m.name.endsWith('_R'))]:[selected],sample=depthMap(),changes=[];
  function bounds(group,base){let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(const q of group){const a=base?initial[parts.indexOf(q)]:q.p.array,o=q.origin;for(let i=0;i<a.length;i+=3){x0=Math.min(x0,a[i]+o.x);x1=Math.max(x1,a[i]+o.x);y0=Math.min(y0,a[i+1]+o.y);y1=Math.max(y1,a[i+1]+o.y);}}return {x:(x0+x1)/2,y:(y0+y1)/2,w:x1-x0,h:y1-y0};}
  const bases=sets.map(g=>bounds(g,true)),curr=sets.map(g=>bounds(g,false)),mid=eyes?(curr[0].x+curr[1].x)/2:0,sep=eyes?Math.abs(bases[1].x-bases[0].x)/2:0;
  for(let j=0;j<sets.length;j++){const group=sets[j],b=bases[j],cur=curr[j];if(!group.length)continue;
   const sign=eyes?(b.x<0?-1:1):1,centerX=eyes?mid+sign*(sep+p.space/2):cur.x,angle=p.tilt*Math.PI/180*sign,co=Math.cos(angle),si=Math.sin(angle);
   for(const q of group){const a=initial[parts.indexOf(q)],o=q.origin,next=q.p.array.slice();
    for(let i=0;i<a.length;i+=3){
     const x=a[i]+o.x,y=a[i+1]+o.y,z=a[i+2]+o.z,dx=x-b.x,dy=y-b.y,u=clamp(dx/Math.max(b.w/2,.0001),-1,1),abs=Math.abs(u);
     let X=dx*p.w,Y=dy*p.h,contour=1;
     if(eyes){if(op.preset==='round')contour=1+.18*abs;else if(op.preset==='almond')contour=1-.24*abs;else if(op.preset==='angular')contour=1-.35*abs;else if(op.preset==='soft')contour=1+.09*abs;Y=Y*contour+p.curve*.003*(1-u*u);}
     else{if(op.preset==='cupid'&&q.m.name==='labio_superior')Y+=.0035*(Math.exp(-Math.pow((abs-.28)/.21,2))-.7*Math.exp(-Math.pow(u/.18,2)));if(op.preset==='straight')Y*=.85+.15*abs;if(op.preset==='soft')Y*=1-.14*abs;Y+=p.curve*.009*u*u;}
     const wx=centerX+X*co-Y*si,wy=cur.y+X*si+Y*co,depth=sample(wx,wy),baseZ=front(x,y);
     if(!Number.isFinite(depth)||!Number.isFinite(baseZ))throw Error('O formato ultrapassa a superfície. Reduza largura, altura ou inclinação.');
     next[i]=wx-o.x;next[i+1]=wy-o.y;next[i+2]=depth+Math.max(.002,(z-baseZ)*p.z)-o.z;
    }changes.push([q,next]);
   }
  }
  for(const [q,a] of changes)q.p.array.set(a);
 }
 function apply(op){if(op.kind==='brush')deform(op);else if(op.kind==='arrow')arrow(op);else if(op.kind==='shape')shape(op);else if(op.kind==='feature')advancedFeature(op);else throw Error('Operação desconhecida');}
 let faceChoice={eyes:'natural',mouth:'natural'};
 const faceFields=['scFW','scFH','scFZ','scFT','scFS','scFC'];
 const suffix=['%','%','%','°',' mm','%'];
 function faceLabels(){faceFields.forEach((id,i)=>$(id+'Val').value=$(id).value+suffix[i]);}
 function faceValues(part,name){const v=facePresets[part][name];faceFields.forEach((id,i)=>$(id).value=v[i+1]);faceLabels();}
 function featureOp(){const part=$('scFacePart').value,v=faceFields.map(id=>Number($(id).value));return {kind:'feature',part,preset:faceChoice[part],p:{w:v[0]/100,h:v[1]/100,z:v[2]/100,tilt:v[3],space:v[4]/1000,curve:v[5]/100}};}
 function faceIcon(part,name){if(part==='eyes'){const narrow=['narrow','angular','wide'].includes(name),round=name==='round',tilt=name==='lift'?-10:name==='droop'?10:0;return '<svg viewBox="0 0 56 30" width="56" height="30" aria-hidden="true"><g transform="rotate('+tilt+' 28 15)"><path d="M5 15 Q28 '+(round?'-4':narrow?'8':'2')+' 51 15 Q28 '+(round?'34':narrow?'22':'28')+' 5 15Z" fill="#e9d8c4" stroke="#3d302b" stroke-width="2"/><ellipse cx="28" cy="15" rx="'+(round?8:6)+'" ry="'+(narrow?4:7)+'" fill="#69503a"/><circle cx="28" cy="15" r="3" fill="#292320"/></g></svg>';}const thin=name==='thin'||name==='straight',full=name==='full',curve=name==='smile'?-4:name==='downturned'?4:0;return '<svg viewBox="0 0 56 30" width="56" height="30" aria-hidden="true"><path d="M6 '+(15+curve)+' Q17 '+(thin?13:full?4:8)+' 23 12 Q28 '+(name==='cupid'?15:11)+' 33 12 Q39 '+(thin?13:full?4:8)+' 50 '+(15+curve)+' Q28 '+(thin?20:full?31:26)+' 6 '+(15+curve)+'Z" fill="#ba7965" stroke="#8b4f43"/><path d="M6 '+(15+curve)+' Q28 16 50 '+(15+curve)+'" fill="none" stroke="#60352d" stroke-width="1.4"/></svg>';}
 function gallery(){const part=$('scFacePart').value,box=$('scGallery');box.replaceChildren();for(const [name,v] of Object.entries(facePresets[part])){const b=document.createElement('button');b.type='button';b.style.cssText='display:grid;justify-items:center;gap:4px;min-width:0;padding:5px 2px;font-size:12px';b.setAttribute('aria-pressed',String(faceChoice[part]===name));b.innerHTML=faceIcon(part,name);const label=document.createElement('span');label.textContent=v[0];b.appendChild(label);b.onclick=()=>{faceChoice[part]=name;faceValues(part,name);gallery();one(featureOp());};box.appendChild(b);}$('scSpaceRow').style.display=part==='eyes'?'flex':'none';}
 $('scFacePart').onchange=()=>{const part=$('scFacePart').value;faceValues(part,faceChoice[part]);gallery();};
 for(const id of faceFields)$(id).oninput=faceLabels;
 $('scFaceApply').onclick=()=>one(featureOp());
 $('scFaceDefault').onclick=()=>{const part=$('scFacePart').value;faceChoice[part]='natural';faceValues(part,'natural');gallery();one(featureOp());};
 $('scFaceZoom').onclick=()=>document.getElementById('focusHead')?.click();
 gallery();faceLabels();
 function record(op){apply(op);active.ops.push(op);refresh();}
 function one(op){finish();begin();try{record(op);finish();msg('Ajuste aplicado. Salve os ajustes para enviar.');}catch(e){restore(active.before);active=null;msg(e.message);}}
 function neutral(){const pose=document.getElementById('pose');if(pose&&pose.value!=='neutral'){pose.value='neutral';pose.dispatchEvent(new Event('change'));}}
 for(const b of panel.querySelectorAll('[data-arrow]'))b.onclick=()=>{neutral();const step=Number($('scStep').value),d=b.dataset.arrow.split(',').map(x=>Number(x)*step);one({kind:'arrow',part:$('scPart').value,d});};
 let mode='orbit';
 for(const b of panel.querySelectorAll('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;for(const q of panel.querySelectorAll('[data-mode]'))q.setAttribute('aria-pressed',String(q===b));if(mode!=='orbit')neutral();ring.style.display='none';msg(mode==='orbit'?'Arraste para girar a câmera.':'Toque ou arraste sobre a malha para modelar.');};
 $('scRadius').oninput=()=>$('scRadiusLabel').value=$('scRadius').value+' cm';$('scStrength').oninput=()=>$('scStrengthLabel').value=$('scStrength').value+'%';
 $('scUndo').onclick=()=>{finish();const h=history.pop();if(!h)return;redo.push({...h,after:snapshot()});restore(h.before);log.pop();controls();backup();msg('Último ajuste desfeito.');};
 $('scRedo').onclick=()=>{finish();const h=redo.pop();if(!h)return;restore(h.after);history.push({before:h.before,ops:h.ops});log.push(h.ops);controls();backup();msg('Ajuste refeito.');};
 $('scReset').onclick=()=>{finish();restore(initial);history=[];redo=[];log=[];controls();backup();msg('Modelo original V15 restaurado.');};
 function showTransfer(){ $('scData').hidden=false;$('scTransfer').style.display='flex';}
 $('scExport').onclick=()=>{finish();showTransfer();$('scData').value=JSON.stringify({format:'ilhama-sculpt-v1',base:'V15',groups:log});msg('Código gerado. Copie e envie no chat; ele permite reproduzir sua edição.');};
 $('scImport').onclick=()=>{showTransfer();$('scData').focus();msg('Cole um código V15 e toque em Aplicar código.');};
 $('scCopy').onclick=async()=>{const t=$('scData');t.focus();t.select();t.setSelectionRange(0,t.value.length);try{await navigator.clipboard.writeText(t.value);msg('Código copiado.');}catch(_){msg('Código selecionado. Use a opção Copiar do celular e envie no chat.');}};
 function valid(o){const vec=(v,lim)=>Array.isArray(v)&&v.length===3&&v.every(n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=lim);if(!o)return false;if(o.kind==='feature')return validFeature(o);if(o.kind==='shape')return Object.hasOwn(shapes,o.part)&&Object.hasOwn(shapes[o.part],o.preset);return vec(o.d,.10)&&((o.kind==='arrow'&&(Object.hasOwn(featureGroups,o.part)||Object.hasOwn(regions,o.part)))||(o.kind==='brush'&&vec(o.c,3)&&Number.isFinite(o.r)&&o.r>=.02&&o.r<=.22&&typeof o.mirror==='boolean'));}
 $('scApply').onclick=()=>{finish();let data;try{data=JSON.parse($('scData').value);if(data.format!=='ilhama-sculpt-v1'||data.base!=='V15'||!Array.isArray(data.groups)||data.groups.length>500||data.groups.some(g=>!Array.isArray(g)||!g.every(valid))||data.groups.reduce((n,g)=>n+g.length,0)>2500)throw Error('Código inválido ou de outra versão.');}catch(e){msg(e.message);return;}
  const prev=snapshot(),oldH=history,oldR=redo,oldL=log;try{parts.forEach((p,i)=>p.p.array.set(initial[i]));history=[];redo=[];log=[];for(const g of data.groups){const before=snapshot();for(const o of g)apply(o);history.push({before,ops:g});if(history.length>15)history.shift();log.push(g);}refresh();controls();backup();msg('Ajustes importados.');}catch(e){restore(prev);history=oldH;redo=oldR;log=oldL;controls();msg(e.message);}
 };
 $('scServerSave').onclick=()=>{finish();$('scServerSave').disabled=true;msg('Salvando no servidor…');sendDraft('save');};
 $('scServerLoad').onclick=()=>{if(log.length&&!confirm('Substituir as alterações atuais pelo último salvo?'))return;sendDraft('load');};
 $('scLocalLoad').onclick=()=>{if(log.length&&!confirm('Recuperar o rascunho do navegador?'))return;sendDraft('recover');};
 let startupRestore=true, startupLocalTried=false;
 window.addEventListener('message',e=>{
  if(e.source!==window.parent||e.origin!==new URL(document.baseURI).origin||e.data?.kind!=='ilhama-studio3d-response')return;
  const d=e.data;
  if(d.action==='initializing')return;
  $('scServerSave').disabled=false;
  if(startupRestore&&(active?.ops.length||log.length)){startupRestore=false;msg('Alterações atuais preservadas. Carregue o último salvo manualmente se desejar.');return;}
  if(d.action==='restore'&&d.data){
   const initialLoad=startupRestore;startupRestore=false;
   $('scData').value=JSON.stringify(d.data);$('scApply').click();
   if($('scMsg').textContent==='Ajustes importados.')msg(d.message||(initialLoad?'Último modelo recuperado automaticamente.':'Modelo recuperado.'));
   return;
  }
  if(startupRestore&&!startupLocalTried){startupLocalTried=true;sendDraft('recover',true);return;}
  startupRestore=false;msg(String(d.message||'Resposta recebida.'));
 });
 if(window.parent!==window){msg('Recuperando o último modelo salvo…');sendDraft('load',true);}else startupRestore=false;
 function pick(e){if(!captured)return null;const rect=canvas.getBoundingClientRect(),mouse=new T.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),ray=new T.Raycaster();ray.setFromCamera(mouse,captured.camera);const hits=ray.intersectObject(surface,false);if(!hits.length)return null;const h=hits[0],p=root.worldToLocal(h.point.clone()),n=h.face.normal.clone().transformDirection(surface.matrixWorld);return {c:[p.x,p.y,p.z],n};}
 function cursor(e){const rect=vp.getBoundingClientRect(),cr=canvas.getBoundingClientRect(),cam=captured.camera,size=2*Number($('scRadius').value)/100*cr.height/(cam.top-cam.bottom);ring.style.width=size+'px';ring.style.height=size+'px';ring.style.left=e.clientX-rect.left+'px';ring.style.top=e.clientY-rect.top+'px';ring.style.display='block';}
 function dab(c,d){record({kind:'brush',c:c.map(n=>+n.toFixed(5)),d:d.map(n=>+n.toFixed(5)),r:Number($('scRadius').value)/100,mirror:$('scMirror').checked});}
 function press(e){if(mode==='orbit'||!captured||stroke)return;e.preventDefault();e.stopImmediatePropagation();const hit=pick(e);if(!hit)return;neutral();begin();stroke={id:e.pointerId,c:hit.c,x:e.clientX,y:e.clientY,last:0};canvas.setPointerCapture(e.pointerId);cursor(e);if(mode!=='grab'){const k=Number($('scStrength').value)/100*.009*(mode==='inflate'?1:-1);dab(hit.c,hit.n.multiplyScalar(k).toArray());}}
 function move(e){if(mode==='orbit'||!captured)return;e.stopImmediatePropagation();if(!stroke||e.pointerId!==stroke.id)return;e.preventDefault();cursor(e);const now=performance.now();if(now-stroke.last<65)return;stroke.last=now;const strength=Number($('scStrength').value)/100;
  if(mode==='grab'){const cam=captured.camera,rect=canvas.getBoundingClientRect(),unit=(cam.top-cam.bottom)/rect.height,right=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,1),d=right.multiplyScalar((e.clientX-stroke.x)*unit*strength).add(up.multiplyScalar(-(e.clientY-stroke.y)*unit*strength));if(d.length()>.025)d.setLength(.025);if(d.length()>.0003){dab(stroke.c,d.toArray());stroke.c=stroke.c.map((n,i)=>n+d.toArray()[i]);}}
  else{const hit=pick(e);if(hit){const k=strength*.007*(mode==='inflate'?1:-1);dab(hit.c,hit.n.multiplyScalar(k).toArray());}}
  stroke.x=e.clientX;stroke.y=e.clientY;
 }
 function release(e){if(!stroke||e.pointerId!==stroke.id)return;e.stopImmediatePropagation();stroke=null;ring.style.display='none';finish();msg('Pincel aplicado. Use Desfazer se precisar.');}
 let studioConfigured=false;
 const oldHook=surface.onBeforeRender;
 surface.onBeforeRender=function(renderer,scene,camera,...rest){if(inspectionRendering)return;captured={renderer,scene,camera};const detail=root.userData.hairDetail;if(detail)detail.visible=(camera.top-camera.bottom)<1.25;const nails=root.userData.nails;if(nails)nails.visible=(camera.top-camera.bottom)<1.5;if(!studioConfigured){studioConfigured=true;Promise.resolve().then(()=>{try{configureStudio(renderer,scene,root);draw();}catch(e){console.warn('Configuração de estúdio:',e);}});}if(!canvas){canvas=renderer.domElement;canvas.style.touchAction='none';canvas.addEventListener('pointerdown',press,true);canvas.addEventListener('pointermove',move,true);for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,release,true);}if(oldHook)oldHook.call(this,renderer,scene,camera,...rest);};
 controls();
}

return {createBody,standard,directions};
});
