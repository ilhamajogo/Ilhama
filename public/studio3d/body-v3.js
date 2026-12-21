/* Ilhama Studio 3D preview v4: oval head, neutral sculpted lips and refined continuous anatomy. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./vendor/three-r160.min.js'));else root.IlhamaBodyLab=factory(root.THREE);})(typeof window==='undefined'?globalThis:window,function(T){'use strict';
const directions=['S','SE','L','NE','N','NO','O','SO'],standard={height:1.65,footY:0,unit:'metre',up:'Y',forward:'+Z',cameraElevation:12,cell:[256,320]};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function smooth(a,b,k){const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;}
function createBody(){
 const root=new T.Group();root.name='IlhamaBody_preview_v4';const joints={},bones=[],forms=[],meshes=[];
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
 ell('neck',0,1.245,-.005,.064,.112,.067,.038);
 // Stylized head; cheek and jaw volumes blended with the cranium.
 ell('head',0,1.456,-.008,.148,.202,.137,.033);
 ell('head',0,1.392,.020,.124,.130,.123,.038);
 ell('head',0,1.344,.032,.091,.079,.104,.033);
 ell('head',0,1.321,.049,.064,.043,.083,.023);
 ell('head',0,1.424,.137,.017,.041,.018,.012);
 ell('head',0,1.396,.149,.022,.019,.023,.013);
 for(const [side,s] of [['left',-1],['right',1]]){
  ell('head',s*.146,1.409,-.008,.023,.044,.027,.014);
  ell('head',s*.080,1.389,.071,.049,.065,.060,.027);
  const sn=side+'_';
  ell(sn+'hip',s*.094,.725,-.003,.094,.152,.096,.026);
  ell(sn+'hip',s*.102,.591,.006,.082,.166,.081,.032,s*.025);
  ell(sn+'knee',s*.109,.425,.008,.060,.105,.062,.037);
  ell(sn+'knee',s*.113,.296,-.012,.064,.155,.066,.029);
  ell(sn+'ankle',s*.114,.137,-.003,.044,.11,.045,.031);
  ell(sn+'ankle',s*.115,.071,.055,.069,.066,.113,.024);
  ell(sn+'ankle',s*.115,.049,.118,.074,.043,.073,.018);
  for(let t=0;t<5;t++){const x=s*(.067+t*.022),z=.167-t*.005;ell(sn+'ankle',x,.039,z,.017,.030,.033-t*.002,.008);}
  ell(sn+'shoulder',s*.208,1.142,0,.078,.108,.079,.041);
  ell(sn+'shoulder',s*.235,1.048,.002,.070,.139,.067,.037,s*.19);
  ell(sn+'elbow',s*.259,.937,.007,.052,.087,.053,.032);
  ell(sn+'elbow',s*.271,.864,.022,.057,.117,.052,.029,s*.09);
  ell(sn+'wrist',s*.279,.748,.023,.037,.070,.038,.022);
  ell(sn+'wrist',s*.286,.705,.025,.046,.061,.039,.017);
  for(let t=0;t<4;t++)ell(sn+'wrist',s*(.258+t*.018),.657+(t===3?.009:0),.034,.013,.027,.020,.009);
  ell(sn+'wrist',s*.245,.701,.044,.021,.038,.022,.017,-s*.3);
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
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));geo.setIndex(triangles);geo.computeVertexNormals();geo.computeBoundingBox();
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,metalness:0}),surface=new T.SkinnedMesh(geo,mat);surface.name='Corpo_continuo';root.add(surface);root.updateMatrixWorld(true);const skeleton=new T.Skeleton(bones);surface.bind(skeleton);surface.normalizeSkinWeights();surface.frustumCulled=false;meshes.push(surface);
 // Face details are projected onto the actual surface, not floating eyeball spheres.
 const white=new T.MeshStandardMaterial({color:0xfff1dd,roughness:.85,side:T.DoubleSide}),iris=new T.MeshStandardMaterial({color:0x71452e,roughness:.78,side:T.DoubleSide}),dark=new T.MeshStandardMaterial({color:0x33231f,roughness:.96,side:T.DoubleSide}),glint=new T.MeshBasicMaterial({color:0xfff6e9,side:T.DoubleSide}),lip=new T.MeshStandardMaterial({color:0xa66b56,roughness:.93,side:T.DoubleSide}),lowerLip=new T.MeshStandardMaterial({color:0xc18770,roughness:.92,side:T.DoubleSide}),mouthCrease=new T.MeshStandardMaterial({color:0x734539,roughness:1,side:T.DoubleSide});
 const origin=head.getWorldPosition(new T.Vector3());
 // Find the outer facial surface at each x/y using the same field as the body.
 function front(x,y){let hi=.25,lo=hi-.004;for(;lo>-.18&&field(x,y,lo)>0;lo-=.004)hi=lo;if(lo<=-.18)return null;for(let i=0;i<12;i++){const mid=(hi+lo)/2;if(field(x,y,mid)>0)hi=mid;else lo=mid;}return (hi+lo)/2;}
 function local(x,y,offset){const z=front(x,y);if(z===null)throw Error('Detalhe facial fora da superfície');return new T.Vector3(x-origin.x,y-origin.y,z+offset-origin.z);}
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
 }
 // Closed, relaxed mouth: softly shaped upper/lower lip, fine central crease.
 stripe('labio_superior',lip,[[-.029,1.347],[-.015,1.350],[-.007,1.352],[0,1.350],[.007,1.352],[.015,1.350],[.029,1.347]],.0042,.0040);
 stripe('labio_inferior',lowerLip,[[-.027,1.346],[-.014,1.341],[0,1.339],[.014,1.341],[.027,1.346]],.0050,.0041);
 stripe('boca',mouthCrease,[[-.030,1.347],[-.015,1.346],[0,1.345],[.015,1.346],[.030,1.347]],.00165,.0062);
 stripe('sombra_labio',lip,[[-.013,1.332],[0,1.330],[.013,1.332]],.0012,.0034);
 function setPose(name){if(!['neutral','calibration'].includes(name))throw Error('Pose desconhecida');for(const [side,s] of [['left',-1],['right',1]]){joints[side+'_shoulder'].rotation.set(0,0,name==='calibration'?s*.53:0);joints[side+'_elbow'].rotation.set(0,0,0);}root.updateMatrixWorld(true);skeleton.update();}
 function setStyle(mode){if(!['soft','toon'].includes(mode))throw Error('Estilo inválido');if(mode==='toon'){if(!surface.userData.toon){const gradient=new T.DataTexture(new Uint8Array([92,162,224,255]),4,1,T.RedFormat);gradient.minFilter=gradient.magFilter=T.NearestFilter;gradient.generateMipmaps=false;gradient.needsUpdate=true;surface.userData.toon=new T.MeshToonMaterial({vertexColors:true,gradientMap:gradient});}surface.material=surface.userData.toon;}else surface.material=mat;}
 setPose('neutral');return {root,joints,skeleton,meshes,surface,geometry:geo,setPose,setStyle,stats:{vertices:vertices.length/3,triangles:triangles.length/3}};
}
return {createBody,standard,directions};
});