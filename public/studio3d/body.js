/* Ilhama Studio 3D / Body prototype. No equipment or gameplay dependencies. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./vendor/three-r160.min.js'));else root.IlhamaBodyLab=factory(root.THREE);})(typeof window==='undefined'?globalThis:window,function(T){'use strict';
const directions=['S','SE','L','NE','N','NO','O','SO'];
const standard={height:1.646,footY:0,unit:'metre',up:'Y',forward:'+Z',floorPivot:[0,0,0],cameraElevation:28,cell:[256,320]};
function createBody(){
 if(!T)throw Error('Three.js indisponível');
 const root=new T.Group();root.name='IlhamaBody_v1';
 const joints={},meshes=[];
 const skin=new T.MeshStandardMaterial({color:0xbca084,roughness:.92,metalness:0});
 // Neutral mannequin base garment; no equipment meshes or textures.
 const base=new T.MeshStandardMaterial({color:0x647079,roughness:.93,metalness:0});
 const sphere=new T.SphereGeometry(1,24,16);
 function bone(parent,name,x=0,y=0,z=0){const b=new T.Bone();b.name=name;b.position.set(x,y,z);parent.add(b);joints[name]=b;return b;}
 function mesh(parent,geometry,material,x,y,z,sx=1,sy=1,sz=1){const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);meshes.push(m);return m;}
 function oval(p,mat,x,y,z,sx,sy,sz){return mesh(p,sphere,mat,x,y,z,sx,sy,sz);}
 function taper(p,mat,y,top,bottom,length,z=0,depth=1){return mesh(p,new T.CylinderGeometry(top,bottom,length,24,1),mat,0,y,z,1,1,depth);}
 function profile(p,mat,points,y,depth){return mesh(p,new T.LatheGeometry(points.map(([r,h])=>new T.Vector2(r,h)),32),mat,0,y,0,1,1,depth);}
 const hips=bone(root,'pelvis',0,.895,0);
 oval(hips,base,0,.012,0,.202,.13,.113);
 const spine=bone(hips,'spine',0,.095,0);
 profile(spine,base,[[0,-.07],[.145,-.07],[.165,.025],[.176,.12],[.205,.225],[.211,.26],[.16,.31],[.083,.33],[0,.33]],0,.63);
 const chest=bone(spine,'chest',0,.25,0);
 const neck=bone(chest,'neck',0,.103,0);
 taper(neck,skin,.048,.052,.072,.11);
 const head=bone(neck,'head',0,.125,0);
 oval(head,skin,0,.033,.003,.112,.145,.103);
 oval(head,skin,0,-.033,.022,.091,.088,.092);
 // Eyes, nose, ears are understated sculptural details, not a final art direction.
 const eyes=new T.MeshStandardMaterial({color:0x4e4944,roughness:1});
 for(const sign of [-1,1]){oval(head,skin,sign*.111,.012,0,.019,.033,.025);oval(head,eyes,sign*.041,.044,.097,.012,.007,.004);}
 oval(head,skin,0,.018,.104,.022,.026,.026);
 for(const [side,sign] of [['left',-1],['right',1]]){
  const hip=bone(hips,side+'_hip',sign*.105,-.018,0);
  oval(hip,base,0,-.027,0,.091,.107,.093);
  taper(hip,base,-.106,.089,.075,.22,0,1.02);
  taper(hip,skin,-.259,.075,.054,.14,0,1.04);
  const knee=bone(hip,side+'_knee',0,-.367,0);
  oval(knee,skin,0,.002,.007,.058,.066,.06);
  profile(knee,skin,[[0,-.339],[.037,-.339],[.04,-.29],[.061,-.15],[.063,-.10],[.053,-.025],[0,.019]],0,.94);
  const ankle=bone(knee,side+'_ankle',0,-.369,0);
  oval(ankle,skin,0,.009,0,.045,.058,.05);
  // Floor at Y=0 in the neutral pose; toe points in local +Z.
  oval(ankle,skin,0,-.084,.054,.062,.057,.122);
  oval(ankle,skin,0,-.081,-.03,.052,.054,.061);
  const shoulder=bone(chest,side+'_shoulder',sign*.196,.026,0);
  oval(shoulder,base,0,-.018,0,.073,.082,.075);
  taper(shoulder,skin,-.126,.066,.046,.25);
  const elbow=bone(shoulder,side+'_elbow',0,-.252,0);
  oval(elbow,skin,0,0,0,.046,.051,.047);
  taper(elbow,skin,-.106,.047,.029,.21);
  const wrist=bone(elbow,side+'_wrist',0,-.215,0);
  oval(wrist,skin,0,-.057,.005,.04,.071,.023);
  oval(wrist,skin,-sign*.032,-.028,.02,.018,.038,.02);
 }
 const skeleton=new T.Skeleton(Object.values(joints));
 function setPose(name){
  if(!['neutral','calibration'].includes(name))throw Error('Pose desconhecida');
  const a=name==='calibration'?.65:.12;
  for(const [s,sign] of [['left',-1],['right',1]]){
   joints[s+'_shoulder'].rotation.set(0,0,sign*a);
   joints[s+'_elbow'].rotation.set(name==='calibration'?0:-.045,0,0);
   joints[s+'_hip'].rotation.set(0,0,0);joints[s+'_knee'].rotation.set(0,0,0);joints[s+'_ankle'].rotation.set(0,0,0);
  }
  root.updateMatrixWorld(true);skeleton.update();
 }
 // Bind inverses are calculated in the technical A-pose, ready for future skinning.
 setPose('calibration');skeleton.calculateInverses();setPose('neutral');
 return {root,joints,meshes,skeleton,setPose};
}
return {createBody,standard,directions};
});