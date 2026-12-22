/* Official player renderer: one approved GLB for all players; no legacy sprite fallback. */
const REV='6bfe953d-2d28-4336-b8ab-51d32bf660b4',SHA='b59247c2a2e383f34107490a12ede9cfd3ba95a3091fb8f262dea6977d4e24f7';
const W=192,H=256,worldH=2.35,HEIGHT=1.65;
const angles={down:0,downRight:Math.PI/4,right:Math.PI/2,upRight:3*Math.PI/4,up:Math.PI,upLeft:-3*Math.PI/4,left:-Math.PI/2,downLeft:-Math.PI/4};
let T,renderer,scene,camera,pivot,normal,rig,mixer,idle,bones={},frame,ready=false,failed=false,projection=null,previousTilt=null,visible3D=false,basePose=[],lastBudget=-Infinity,budget=0;const frames=new Map();
const status=document.getElementById('avatar3dStatus'),retry=document.getElementById('avatar3dRetry');
function report(s){if(status)status.textContent=s;}
function fail(e){ready=false;failed=true;report('3D indisponível. Recarregue o jogo. '+e.message);if(retry)retry.hidden=false;console.warn('Ilhama GLB:',e);}
function setupCamera(tilt){
 const angle=tilt>=.99?Math.PI/3:Math.PI/7;
 camera.position.set(0,.825+5*Math.sin(angle),5*Math.cos(angle));camera.lookAt(0,.825,0);camera.updateMatrixWorld(true);
 const base=new T.Vector3(0,0,0).project(camera);
 projection={x:(base.x+1)*W/2,y:(1-base.y)*H/2,visualHeight:HEIGHT*Math.cos(angle)*H/worldH};previousTilt=tilt;
}
function boneRotate(name,axis,a){
 const b=bones[name];if(!b||Math.abs(a)<1e-8)return;
 b.parent.updateWorldMatrix(true,false);
 const local=axis.clone().applyQuaternion(b.parent.getWorldQuaternion(new T.Quaternion()).invert());
 b.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(local,a));b.updateMatrixWorld(true);
}
// Target child directions rather than adding rotations to the original, rigid idle pose.
function pointOf(b){return b.getWorldPosition(new T.Vector3());}
function aimBone(name,child,target){
 const b=bones[name],c=bones[child];if(!b||!c)return;
 b.updateWorldMatrix(true,true);
 const current=pointOf(c).sub(pointOf(b)),desired=target.clone();
 if(current.lengthSq()<1e-12||desired.lengthSq()<1e-12)return;
 const worldDelta=new T.Quaternion().setFromUnitVectors(current.normalize(),desired.normalize());
 const parentWorld=b.parent.getWorldQuaternion(new T.Quaternion());
 const localDelta=parentWorld.clone().invert().multiply(worldDelta).multiply(parentWorld);
 b.quaternion.premultiply(localDelta).normalize();b.updateMatrixWorld(true);
}
const WALK_FRAMES=12,WALK_MS=840;
function walkPose(phase,angle){
 const t=phase*Math.PI*2,s=Math.sin(t),q=Math.cos(t);
 const yaw=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),angle);
 const world=(x,y,z)=>new T.Vector3(x,y,z).applyQuaternion(yaw);
 const pos=name=>pointOf(bones[name]);
 // Slightly inclined, relaxed torso. Separate waist and spine correction from arm swing.
 aimBone('Waist','Spine01',world(.014*s,1,.025));
 aimBone('Spine01','Spine02',world(.014*s,1,.032));
 aimBone('Spine02','NeckTwist01',world(-.009*s,1,.025));
 // Arms hang almost vertically. Forearms follow the shoulder with a little elbow flex.
 for(const [side,sign] of [['L',1],['R',-1]]){
  const swing=-sign*.245*s;
  aimBone(side+'_Upperarm',side+'_Forearm',world(sign*.048,-Math.cos(swing),Math.sin(swing)));
  const flex=swing+.10+.055*Math.max(0,-sign*q);
  aimBone(side+'_Forearm',side+'_Hand',world(sign*.018,-Math.cos(flex),Math.sin(flex)));
 }
 // Two-bone leg solve: a planted portion of the stride and a lifted returning foot.
 const legs=['L','R'].every(side=>['Thigh','Calf','Foot','ToeBase'].every(n=>bones[side+'_'+n]));
 if(!legs)return;
 const floor=Math.min(pos('L_Foot').y,pos('R_Foot').y);
 const lengths={};
 for(const side of ['L','R']){
  const h=pos(side+'_Thigh'),k=pos(side+'_Calf'),a=pos(side+'_Foot');
  lengths[side]=[h.distanceTo(k),k.distanceTo(a)];
 }
 normal.position.y-=.030+.010*Math.cos(t*2);
 scene.updateMatrixWorld(true);
 for(const [side,sign,offset] of [['L',1,0],['R',-1,.5]]){
  const p=(phase+offset)%1,stance=p<.60,u=stance?p/.60:(p-.60)/.40;
  const [upper,lower]=lengths[side],leg=upper+lower;
  const stride=leg*.37;
  const travel=stance?stride*(.5-u):stride*(-.5+u*u*(3-2*u));
  const lift=stance?0:leg*.10*Math.sin(Math.PI*u);
  const h=pos(side+'_Thigh'),target=h.clone().add(world(-sign*leg*.018,0,travel));target.y=floor+lift;
  const delta=target.clone().sub(h),dist=T.MathUtils.clamp(delta.length(),Math.abs(upper-lower)+.0001,leg-.0005);
  const axis=delta.normalize(),forward=world(0,0,1);
  const kneeAxis=forward.addScaledVector(axis,-forward.dot(axis)).normalize();
  const along=(upper*upper+dist*dist-lower*lower)/(2*dist);
  const height=Math.sqrt(Math.max(0,upper*upper-along*along));
  const knee=h.clone().addScaledVector(axis,along).addScaledVector(kneeAxis,height);
  const ankle=h.clone().addScaledVector(axis,dist);
  aimBone(side+'_Thigh',side+'_Calf',knee.clone().sub(h));
  aimBone(side+'_Calf',side+'_Foot',ankle.clone().sub(pos(side+'_Calf')));
  const toePitch=stance?-.08-.10*Math.pow(u,3):-.10+.20*Math.sin(Math.PI*u);
  aimBone(side+'_Foot',side+'_ToeBase',world(sign*.13,toePitch,1));
 }
}
async function init(){
 report('Carregando personagem GLB…');
 try{
  // Approved game asset, fixed revision; no admin session needed.
  const response=await fetch('/game-avatar/male-v2.glb',{cache:'force-cache'});
  if(!response.ok)throw Error('Arquivo HTTP '+response.status);
  const bytes=await response.arrayBuffer();
  const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(actual!==SHA)throw Error('Arquivo diferente da matriz aprovada.');
  const mods=await Promise.all([import('three'),import('three/addons/loaders/GLTFLoader.js')]);T=mods[0];const loader=new mods[1].GLTFLoader();
  const gltf=await loader.parseAsync(bytes,'');rig=gltf.scene;
  renderer=new T.WebGLRenderer({alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:true,powerPreference:'low-power'});renderer.setPixelRatio(1);renderer.setSize(W,H,false);renderer.setClearColor(0x000000,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.96;renderer.shadowMap.enabled=false;
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();fail(Error('Contexto gráfico perdido.'));});
  scene=new T.Scene();const w=worldH*W/H;camera=new T.OrthographicCamera(-w/2,w/2,worldH/2,-worldH/2,.1,20);
  const key=new T.DirectionalLight(0xffe9cc,2.0);key.position.set(-3,5,4);const fill=new T.DirectionalLight(0xd5e4ff,.65);fill.position.set(3,2,4);const rim=new T.DirectionalLight(0xffe7d2,.85);rim.position.set(2,3,-4);scene.add(key,fill,rim,new T.HemisphereLight(0xf5efe3,0x827869,1.0));
  pivot=new T.Group();normal=new T.Group();const baseYaw=new T.Group();baseYaw.rotation.y=-Math.PI/2;normal.add(rig);baseYaw.add(normal);pivot.add(baseYaw);scene.add(pivot);
  rig.traverse(o=>{if(o.isBone)bones[o.name]=o;if(o.isMesh){o.frustumCulled=false;}});scene.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(rig,true),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3()),scale=HEIGHT/size.y;
  if(!Number.isFinite(scale)||scale<=0)throw Error('Escala inválida.');
  const c=center.applyAxisAngle(new T.Vector3(0,1,0),Math.PI/2);normal.scale.setScalar(scale);normal.position.set(-c.x*scale,-box.min.y*scale,-c.z*scale);normal.userData.baseY=normal.position.y;
  mixer=new T.AnimationMixer(rig);idle=gltf.animations.find(a=>a.name==='idle')||gltf.animations[0];if(!idle)throw Error('Animação de repouso ausente.');mixer.clipAction(idle).play();mixer.setTime(0);scene.updateMatrixWorld(true);basePose=Object.values(bones).map(b=>({b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));
  frame=document.createElement('canvas');frame.width=W;frame.height=H;frame.ctx=frame.getContext('2d');if(!frame.ctx)throw Error('Canvas indisponível.');
  setupCamera(.75);for(const dir of Object.keys(angles))renderFrame(dir,false,0,.75,true);ready=true;failed=false;if(retry)retry.hidden=true;report('Personagem 3D carregado.');return true;
 }catch(e){fail(e);throw e;}
}
function renderFrame(dir,walking,t,tilt,reduced){
 const key=[dir,walking,t,tilt,reduced].join('|');
 if(frames.has(key))return frames.get(key);
 if(previousTilt!==tilt)setupCamera(tilt);
 const angle=angles[dir]??0;pivot.rotation.y=angle;normal.position.y=normal.userData.baseY;
 for(const {b,p,q,s} of basePose){b.position.copy(p);b.quaternion.copy(q);b.scale.copy(s);}
 mixer.setTime(walking||reduced?0:(t*.125)%idle.duration);scene.updateMatrixWorld(true);
 if(walking&&!reduced)walkPose(t/WALK_FRAMES,angle);
 scene.updateMatrixWorld(true);renderer.render(scene,camera);
 const image=document.createElement('canvas');image.width=W;image.height=H;image.getContext('2d').drawImage(renderer.domElement,0,0);
 const item={image,...projection};if(frames.size>=160){const evict=[...frames.keys()].find(k=>!k.includes('|false|0|'));if(evict)frames.delete(evict);else frames.delete(frames.keys().next().value);}
 frames.set(key,item);return item;
}
function draw(ctx,p,self,dir,walking,elapsed,now,cx,foot,height,tilt=.75,reduced=false){
 if(!ready&&!frames.size)return false;
 try{
  dir=Object.hasOwn(angles,dir)?dir:'down';const t=reduced?0:walking?Math.floor((Math.max(0,elapsed)%WALK_MS)/(WALK_MS/WALK_FRAMES)):Math.floor((Math.max(0,now)%2000)/125);
  const key=[dir,!!walking,t,tilt,reduced].join('|');let item=frames.get(key);
  if(now!==lastBudget){lastBudget=now;budget=2;}
  if(!item&&ready&&!failed&&budget>0){budget--;item=renderFrame(dir,!!walking,t,tilt,reduced);}
  item=item||frames.get([dir,false,0,tilt,true].join('|'))||frames.get([dir,false,0,.75,true].join('|'))||frames.values().next().value;
  if(!item)return false;
  const scale=height/item.visualHeight;ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(item.image,cx-item.x*scale,foot-item.y*scale,W*scale,H*scale);ctx.restore();return true;
 }catch(e){fail(e);return false;}
}
window.IlhamaAvatar3D={draw,ready:()=>ready};
if(retry)retry.onclick=()=>location.reload();
export const loaded=init();
