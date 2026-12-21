/* Ilhama Studio 3D v2: welded implicit surface and linear-blend skinning. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./vendor/three-r160.min.js'));else root.IlhamaBodyLab=factory(root.THREE);})(typeof window==='undefined'?globalThis:window,function(T){'use strict';
const directions=['S','SE','L','NE','N','NO','O','SO'],standard={height:1.65,footY:0,unit:'metre',up:'Y',forward:'+Z',cameraElevation:12,cell:[256,320]};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function smooth(a,b,k){const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;}
function createBody(){
 const root=new T.Group();root.name='IlhamaBody_v2';const joints={},bones=[],forms=[],meshes=[];
 function bone(parent,name,x,y,z){const b=new T.Bone();b.name=name;b.position.set(x,y,z);parent.add(b);joints[name]=b;bones.push(b);return b;}
 const pelvis=bone(root,'pelvis',0,.76,0),spine=bone(pelvis,'spine',0,.13,0),chest=bone(spine,'chest',0,.225,0),neck=bone(chest,'neck',0,.115,0),head=bone(neck,'head',0,.115,0);
 for(const [side,sgn] of [['left',-1],['right',1]]){
  const hip=bone(pelvis,side+'_hip',sgn*.093,-.018,0),knee=bone(hip,side+'_knee',sgn*.016,-.327,.006),ankle=bone(knee,side+'_ankle',sgn*.005,-.326,-.006);
  const shoulder=bone(chest,side+'_shoulder',sgn*.204,.027,0),elbow=bone(shoulder,side+'_elbow',sgn*.055,-.205,.007),wrist=bone(elbow,side+'_wrist',sgn*.019,-.199,.016);
 }
 root.updateMatrixWorld(true);
 function ell(name,x,y,z,rx,ry,rz,k=.019,angle=0){forms.push({bi:bones.indexOf(joints[name]),x,y,z,rx,ry,rz,k,c:Math.cos(angle),s:Math.sin(angle),bound:Math.max(rx,ry,rz)+.10});}
 // Core sculpt: smoothly merged volumes, not visible component seams.
 ell('pelvis',0,.795,-.005,.175,.112,.108,.027);
 ell('spine',0,.925,0,.155,.163,.107,.035);
 ell('chest',0,1.092,-.012,.207,.157,.118,.033);
 ell('chest',0,1.18,-.005,.164,.069,.101,.026);
 ell('neck',0,1.245,0,.068,.108,.066,.025);
 // Stylized head; cheek and jaw volumes blended with the cranium.
 ell('head',0,1.456,-.01,.165,.194,.141,.026);
 ell('head',0,1.38,.027,.139,.122,.127,.025);
 ell('head',0,1.324,.05,.092,.059,.082,.02);
 ell('head',0,1.404,.142,.026,.035,.029,.008);
 for(const [side,s] of [['left',-1],['right',1]]){
  ell('head',s*.164,1.415,-.005,.026,.052,.031,.01);
  ell('head',s*.098,1.381,.081,.054,.056,.068,.013);
  const sn=side+'_';
  ell(sn+'hip',s*.094,.725,-.003,.094,.152,.096,.026);
  ell(sn+'hip',s*.101,.60,.006,.082,.149,.081,.021,s*.035);
  ell(sn+'knee',s*.109,.417,.015,.064,.078,.067,.02);
  ell(sn+'knee',s*.113,.294,-.014,.069,.133,.067,.018);
  ell(sn+'ankle',s*.114,.126,-.003,.044,.083,.045,.017);
  ell(sn+'ankle',s*.115,.071,.062,.074,.068,.129,.018);
  ell(sn+'ankle',s*.115,.048,.119,.079,.043,.087,.013);
  ell(sn+'shoulder',s*.211,1.143,0,.083,.09,.083,.022);
  ell(sn+'shoulder',s*.235,1.051,.002,.073,.123,.066,.021,s*.23);
  ell(sn+'elbow',s*.259,.937,.007,.053,.062,.054,.015);
  ell(sn+'elbow',s*.271,.862,.022,.06,.101,.052,.018,s*.09);
  ell(sn+'wrist',s*.279,.747,.023,.036,.056,.038,.012);
  ell(sn+'wrist',s*.287,.694,.025,.051,.074,.043,.013);
  ell(sn+'wrist',s*.246,.71,.043,.023,.044,.023,.012,-s*.3);
 }
 function distance(p,x,y,z){const dx=x-p.x,dy=y-p.y,dz=z-p.z;if(Math.abs(dx)>p.bound||Math.abs(dy)>p.bound||Math.abs(dz)>p.bound)return 1;const X=(dx*p.c+dy*p.s)/p.rx,Y=(-dx*p.s+dy*p.c)/p.ry,Z=dz/p.rz,k0=Math.sqrt(X*X+Y*Y+Z*Z);return (k0-1)*Math.min(p.rx,p.ry,p.rz);}
 function field(x,y,z){let d=1;for(const f of forms)d=smooth(d,distance(f,x,y,z),f.k);return Math.max(d,-y);}
 // Marching tetrahedra: global edge cache welds adjacent tetrahedra into one surface.
 const step=.0125,x0=-.4,y0=-.025,z0=-.225,nx=65,ny=137,nz=38,n=nx*ny*nz,plane=nx*ny,values=new Float32Array(n);
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)values[z*plane+y*nx+x]=field(x0+x*step,y0+y*step,z0+z*step);
 const vertices=[],triangles=[],colors=[],indices=[],weights=[],edge=new Map(),palette={skin:new T.Color(0xc98a61),shade:new T.Color(0xa96b4e),shorts:new T.Color(0x54392f),hem:new T.Color(0x422e29)};
 function pos(i){return [x0+(i%nx)*step,y0+(Math.floor(i/nx)%ny)*step,z0+Math.floor(i/plane)*step];}
 function vertex(a,b){const key=Math.min(a,b)*n+Math.max(a,b);if(edge.has(key))return edge.get(key);const A=pos(a),B=pos(b),u=clamp(values[a]/(values[a]-values[b]),0,1),x=A[0]+(B[0]-A[0])*u,y=A[1]+(B[1]-A[1])*u,z=A[2]+(B[2]-A[2])*u,i=vertices.length/3;vertices.push(x,y,z);
  const ds=forms.map(f=>({f,d:distance(f,x,y,z)})).sort((a,b)=>a.d-b.d),sum=new Map(),best=ds[0].d;
  for(const {f,d} of ds){if(d-best>.055)break;const w=Math.exp(-Math.max(0,d-best)/.012);sum.set(f.bi,(sum.get(f.bi)||0)+w);}
  const ws=[...sum].sort((a,b)=>b[1]-a[1]).slice(0,4),total=ws.reduce((s,p)=>s+p[1],0);for(let k=0;k<4;k++){indices.push(ws[k]?.[0]||0);weights.push(ws[k]?ws[k][1]/total:0);}
  const c=palette.skin.clone(),shade=clamp((.035-z)*1.8,0,.26);c.lerp(palette.shade,shade);
  const shorts=x*x/.205**2+z*z/.16**2<1.42&&Math.abs(x)<.205&&y>.577&&y<.852;
  if(shorts){c.copy(palette.shorts);if(y>.824||y<.603)c.lerp(palette.hem,.8);}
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
 // Face details in head-local space; attached to the same head bone.
 const ball=new T.SphereGeometry(1,20,12),white=new T.MeshStandardMaterial({color:0xf3e9d9,roughness:.7}),iris=new T.MeshStandardMaterial({color:0x60402d,roughness:.52}),dark=new T.MeshStandardMaterial({color:0x312322,roughness:.88}),glint=new T.MeshBasicMaterial({color:0xfff4e6}),lip=new T.MeshStandardMaterial({color:0x955940,roughness:.94});
 const origin=head.getWorldPosition(new T.Vector3());
 function oval(mat,x,y,z,rx,ry,rz,rot=0){const m=new T.Mesh(ball,mat);m.position.set(x-origin.x,y-origin.y,z-origin.z);m.scale.set(rx,ry,rz);m.rotation.y=rot;head.add(m);meshes.push(m);return m;}
 function line(points,r,mat){const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x-origin.x,y-origin.y,z-origin.z)));const m=new T.Mesh(new T.TubeGeometry(curve,12,r,6,false),mat);head.add(m);meshes.push(m);}
 for(const s of [-1,1]){
  // Shallow eyes follow the face curvature; no oversized protruding spheres.
  oval(dark,s*.068,1.437,.128,.051,.043,.019,s*.30);
  oval(white,s*.068,1.435,.141,.044,.034,.013,s*.30);
  oval(iris,s*.065,1.434,.151,.022,.028,.010,s*.23);
  oval(dark,s*.065,1.434,.159,.012,.019,.006,s*.23);
  oval(glint,s*.065-.006,1.444,.165,.006,.007,.003,s*.23);
  line([[s*.027,1.491,.143],[s*.063,1.505,.139],[s*.095,1.496,.126],[s*.113,1.482,.114]],.009,dark);
  line([[s*.169,1.443,.015],[s*.175,1.419,.026],[s*.166,1.398,.019]],.005,lip);
 }
 line([[-.034,1.337,.121],[0,1.332,.135],[.034,1.337,.121]],.0045,lip);
 function setPose(name){if(!['neutral','calibration'].includes(name))throw Error('Pose desconhecida');for(const [side,s] of [['left',-1],['right',1]]){joints[side+'_shoulder'].rotation.set(0,0,name==='calibration'?s*.53:0);joints[side+'_elbow'].rotation.set(0,0,0);}root.updateMatrixWorld(true);skeleton.update();}
 setPose('neutral');return {root,joints,skeleton,meshes,surface,geometry:geo,setPose,stats:{vertices:vertices.length/3,triangles:triangles.length/3}};
}
return {createBody,standard,directions};
});