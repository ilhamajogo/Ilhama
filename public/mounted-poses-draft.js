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
