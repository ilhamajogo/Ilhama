(function(){'use strict';
const $=id=>document.getElementById(id),T=window.THREE,B=window.IlhamaBodyLab;
function fail(message){$('status').textContent='Visualização indisponível';$('viewport').replaceChildren(Object.assign(document.createElement('p'),{textContent:message}));for(const e of document.querySelectorAll('button,input,select'))e.disabled=true;}
if(!T||!B){fail('O motor 3D não carregou. Reabra a página.');return;}
let renderer;
try{renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});}catch(e){fail('WebGL não pôde ser iniciado. Tente abrir a página no Chrome atualizado.');return;}
try{
 renderer.setPixelRatio(1);renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0x000000,0);$('viewport').appendChild(renderer.domElement);
 const scene=new T.Scene(),body=B.createBody();scene.add(body.root);
 const helper=new T.SkeletonHelper(body.root);helper.visible=false;helper.material.depthTest=false;helper.renderOrder=3;scene.add(helper);
 const markerGeo=new T.SphereGeometry(.018,10,8),markerMat=new T.MeshBasicMaterial({color:0x9ce0d6,depthTest:false}),markers=[];
 for(const b of Object.values(body.joints)){const m=new T.Mesh(markerGeo,markerMat);m.renderOrder=4;m.visible=false;scene.add(m);markers.push({b,m});}
 const grid=new T.GridHelper(2.6,12,0x65837e,0x354b51);grid.position.y=-.001;scene.add(grid);
 scene.add(new T.HemisphereLight(0xf4f9ff,0x62574e,2.2));
 const key=new T.DirectionalLight(0xffead8,2.4);key.position.set(-3,5,4);scene.add(key);
 const rim=new T.DirectionalLight(0xc9e3ff,.95);rim.position.set(3,2,-4);scene.add(rim);
 const camera=new T.OrthographicCamera(-1,1,1.25,-1.25,.1,20),v=renderer.domElement;
 let angle=0,zoom=1,elevation=B.standard.cameraElevation,drag=null,dirty=true;
 const labels=['Frente','Frente diagonal','Lateral direita','Trás diagonal','Costas','Trás diagonal','Lateral esquerda','Frente diagonal'];
 function cameraUpdate(){const a=elevation*Math.PI/180,r=5,center=.91;camera.position.set(r*Math.sin(angle)*Math.cos(a),center+r*Math.sin(a),r*Math.cos(angle)*Math.cos(a));camera.lookAt(0,center,0);const h=1.12/zoom;camera.top=h;camera.bottom=-h;camera.left=-h*.8;camera.right=h*.8;camera.updateProjectionMatrix();}
 function resize(){const vp=$('viewport'),h=Math.max(1,Math.floor(Math.min(vp.clientHeight,vp.clientWidth*1.25))),w=Math.max(1,Math.floor(h*.8)),dpr=Math.min(devicePixelRatio||1,1.5);renderer.setSize(Math.round(w*dpr),Math.round(h*dpr),false);v.style.width=w+'px';v.style.height=h+'px';dirty=true;}
 function direction(i){angle=-i*Math.PI/4;for(const [k,e] of [...$('directions').children].entries())e.setAttribute('aria-pressed',String(k===i));$('viewName').textContent=B.directions[i]+' · '+labels[i];dirty=true;}
 for(const [i,d] of B.directions.entries()){const e=document.createElement('button');e.textContent=d;e.setAttribute('aria-label',labels[i]+' '+d);e.onclick=()=>direction(i);$('directions').appendChild(e);}
 function setZoom(z){zoom=Math.max(.8,Math.min(2,z));$('zoom').value=Math.round(zoom*100)+'%';dirty=true;}
 function joints(){body.root.updateMatrixWorld(true);for(const {b,m} of markers)b.getWorldPosition(m.position);dirty=true;}
 $('minus').onclick=()=>setZoom(zoom-.15);$('plus').onclick=()=>setZoom(zoom+.15);
 $('reset').onclick=()=>{setZoom(1);elevation=B.standard.cameraElevation;$('elevation').value=elevation;$('angleLabel').value=elevation+'°';direction(0);};
 $('elevation').oninput=()=>{elevation=Number($('elevation').value);$('angleLabel').value=elevation+'°';dirty=true;};
 $('pose').onchange=()=>{body.setPose($('pose').value);joints();};
 $('skeleton').onchange=()=>{helper.visible=$('skeleton').checked;for(const {m} of markers)m.visible=helper.visible;dirty=true;};
 $('grid').onchange=()=>{grid.visible=$('grid').checked;dirty=true;};
 v.onpointerdown=e=>{if(drag)return;drag={id:e.pointerId,x:e.clientX,angle};v.setPointerCapture(e.pointerId);};
 v.onpointermove=e=>{if(drag?.id!==e.pointerId)return;angle=drag.angle+(e.clientX-drag.x)*.012;for(const b of $('directions').children)b.setAttribute('aria-pressed','false');$('viewName').textContent='Rotação livre';dirty=true;};
 const end=e=>{if(drag?.id===e.pointerId)drag=null;};v.onpointerup=end;v.onpointercancel=end;v.onlostpointercapture=end;
 v.addEventListener('webglcontextlost',e=>{e.preventDefault();$('status').textContent='Contexto gráfico perdido; reabra a página.';});
 if(typeof ResizeObserver==='function')new ResizeObserver(resize).observe($('viewport'));else addEventListener('resize',resize);
 direction(0);joints();resize();
 function loop(){requestAnimationFrame(loop);if(!dirty||document.hidden)return;dirty=false;cameraUpdate();renderer.render(scene,camera);}
 loop();$('status').textContent='Corpo 3D carregado';$('info').textContent=Object.keys(body.joints).length+' articulações hierárquicas · '+body.meshes.length+' malhas independentes · sem equipamentos';
}catch(e){console.error(e);fail('Não foi possível abrir o modelo: '+e.message);}
})();