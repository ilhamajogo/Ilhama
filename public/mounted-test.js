/* Experimental mounted pose adapter for original HQ characters.
 * Does not replace any original artwork or change the live renderer.
 * Coordinates are native 192 x 256 pixels; cardinal poses only.
 * Diagonal art and saddle/hand occlusion require further fitting.
 */
(function(root){'use strict';
const W=192,H=256,DIRS=['down','up','left','right'];
const maps={
 male:{down:[[0,0],[132,132],[169,154],[201,176],[256,218]],up:[[0,0],[132,132],[169,155],[201,178],[256,218]],left:[[0,0],[130,130],[166,151],[203,176],[256,218]],right:[[0,0],[130,130],[166,151],[203,176],[256,218]]},
 female:{down:[[0,0],[127,127],[165,151],[200,174],[256,214]],up:[[0,0],[127,127],[165,151],[200,174],[256,214]],left:[[0,0],[125,125],[164,149],[200,174],[256,214]],right:[[0,0],[125,125],[164,149],[200,174],[256,214]]}
};
function sampleY(knots,y){for(let i=1;i<knots.length;i++){const [a,b]=knots[i-1],[c,d]=knots[i];if(y<d)return a+(y-b)*(c-a)/(d-b);}return null;}
function canvas(){const c=document.createElement('canvas');c.width=W;c.height=H;return c;}
function pose(look,dir,gear={},frame=0){
 if(!DIRS.includes(dir))throw Error('Direção diagonal ainda não ajustada.');
 const body=look?.body==='female'?'female':'male',R=root.IlhamaNewCharacters;if(!R?.ready(body))throw Error('Sprites HQ originais ainda não carregados.');
 const original=canvas(),og=original.getContext('2d');og.imageSmoothingEnabled=false;
 if(!R.draw(og,{...look,body},dir,'use',1,W/2,246,H,{...gear,main:null,off:null,visualWeapon:null}))throw Error('Não foi possível renderizar a base original.');
 const result=canvas(),g=result.getContext('2d');g.imageSmoothingEnabled=false;
 const knots=maps[body][dir],hip=knots[1][1],profile=dir==='left'||dir==='right',bob=[0,-2,0,2][Math.max(0,Math.floor(frame))%4];
 // Preserve face, hair and torso at 1:1; remap the lower region only.
 g.drawImage(original,0,0,W,hip,0,bob,W,hip);
 for(let y=hip;y<knots.at(-1)[1];y++){
   const sy=Math.min(H-1,Math.floor(sampleY(knots,y))),t=(y-hip)/(knots.at(-1)[1]-hip),width=profile?Math.round(W*(1-.24*t)):W;
   const left=Math.round((W-width)/2)+(profile?Math.round((dir==='left'?-1:1)*7*t):0);
   g.drawImage(original,0,sy,W,1,left,y+bob,width,1);
 }
 return result;
}
function atlas(look,gear={}){const c=document.createElement('canvas');c.width=W*4;c.height=H*4;const g=c.getContext('2d');g.imageSmoothingEnabled=false;for(const [r,dir] of DIRS.entries())for(let f=0;f<4;f++)g.drawImage(pose(look,dir,gear,f),f*W,r*H);return c;}
root.IlhamaMountedDraft={pose,atlas,dirs:DIRS.slice(),width:W,height:H};
})(window);

/* Local, opt-in mounted appearance test; no changes to server or movement. */
(function(root){'use strict';
let owner=null,atlas=null,horse=null,loading=false,reported=false,horseFailed=false;
function ready(body){return !!(horse||atlas)&&!!root.IlhamaNewCharacters?.ready(body||'male');}
function status(body){return !(horse||atlas)?(horseFailed?'Não foi possível carregar a imagem do cavalo.':'A imagem do cavalo ainda está carregando.'):!root.IlhamaNewCharacters?.ready(body||'male')?'Os sprites HQ ainda estão carregando.':'';}
function warn(message){root.dispatchEvent(new CustomEvent('ilhama-mount-test-error',{detail:message}));}
const cache=new Map(),image=new Image(),dirs=['down','downLeft','left','upLeft','up','upRight','right','downRight'];
function updateButton(){const b=document.getElementById('mountTestToggle');if(b){b.textContent=owner?'Desmontar (teste)':'Testar montaria';b.setAttribute('aria-pressed',String(!!owner));}}
function reset(){owner=null;updateButton();}
function toggle(id){if(!id)return false;owner=owner===id?null:id;updateButton();return !!owner;}
function active(id){return !!id&&owner===id;}
function prep(){const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0);const im=g.getImageData(0,0,c.width,c.height),p=im.data,r=p[0],gr=p[1],b=p[2];for(let i=0;i<p.length;i+=4){const dr=p[i]-r,dg=p[i+1]-gr,db=p[i+2]-b;if(dr*dr+dg*dg+db*db<38*38&&p[i+1]>=p[i]+2&&p[i+1]>=p[i+2])p[i+3]=0;}g.putImageData(im,0,0);horse=c;}
image.onload=()=>{try{prep();}catch(e){horse=image;console.warn('Montaria teste: usando imagem lateral sem recorte',e);}};image.onerror=()=>{horseFailed=true;warn('Não foi possível carregar o cavalo de teste.');};image.src='data:image/jpeg;base64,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';
async function loadAtlas(file){if(!file||loading)return false;loading=true;try{const img=await createImageBitmap(file);if(img.width<768||img.height<1536||Math.abs(img.height/img.width-2)>.15){img.close();throw Error('Escolha a prancha HQ com quatro colunas e oito linhas.');}if(atlas)atlas.close();atlas=img;return true;}finally{loading=false;}}
function rider(appearance,dir,gear,frame){const look={...appearance,hairStyle:!appearance?.hairStyle||appearance.hairStyle==='original'?'short':appearance.hairStyle},key=JSON.stringify([look,dir,gear,frame,root.IlhamaNewCharacters?.visualRevision?.()]);if(!cache.has(key)){if(cache.size>=72)cache.delete(cache.keys().next().value);cache.set(key,root.IlhamaMountedDraft.pose(look,dir,gear,frame));}return cache.get(key);}
function draw(g,player,local,dir,diagonal,walking,now,x,y,h){
 if(!active(local?.id)||player.id!==local.id||(!horse&&!atlas)||!root.IlhamaNewCharacters?.ready(local.appearance?.body||'male'))return false;
 try{const direction=diagonal&&dirs.includes(diagonal)?diagonal:dir,idx=Math.max(0,dirs.indexOf(direction)),face=atlas?(direction.includes('Left')?'left':direction.includes('Right')?'right':dir):(idx>=5?'right':'left'),frame=walking?1+Math.floor(now/160)%3:0,look=local.appearance||{body:'male',skin:'original',hairStyle:'short',hairColor:'brown'},gear={...(local.gear||{}),...(local.visuals?.set?{visualSet:local.visuals.set}:{})};
 const c=rider(look,face,gear,frame),hh=h*1.30,hw=hh,top=y-hh*.94+(atlas?0:walking?[0,-1,0,1][frame]:0),left=x-hw/2;
 const seatX=atlas?[.50,.58,.58,.53,.50,.47,.42,.42][idx]:(face==='right'?.43:.57),seatY=atlas?[.31,.34,.33,.30,.28,.30,.33,.34][idx]:.34;
 const rh=h*.94,rw=rh*.75,hip=(look.body==='female'?125:130)/256;
 g.save();try{g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 if(atlas){const x0=Math.round(frame*atlas.width/4),x1=Math.round((frame+1)*atlas.width/4),y0=Math.round(idx*atlas.height/8),y1=Math.round((idx+1)*atlas.height/8);g.drawImage(atlas,x0,y0,x1-x0,y1-y0,left,top,hw,hh);}
 else{g.save();if(face==='right'){g.translate(x*2,0);g.scale(-1,1);}g.drawImage(horse,left,top,hw,hh);g.restore();}
 g.drawImage(c,left+seatX*hw-rw/2,top+seatY*hh-hip*rh,rw,rh);
 }finally{g.restore();}return true;
 }catch(e){if(!reported){reported=true;console.warn('Teste de montaria desativado:',e);}reset();warn('Erro ao renderizar montaria: '+(e?.message||'falha visual'));return false;}
}
root.IlhamaMountedTest={active,toggle,reset,loadAtlas,draw,updateButton,ready,status};
})(window);
