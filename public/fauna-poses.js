/* State sprite builder. Original directional walk atlases are immutable.
   All images are cached once per species and direction at native pixel resolution. */
(function(root){'use strict';
const directions=['down','up','left','right'];
function canvas(factory){const c=factory();c.width=128;c.height=128;return c;}
function poly(g,pts,color){g.fillStyle=color;g.beginPath();for(let i=0;i<pts.length;i++){const [x,y]=pts[i];i?g.lineTo(x,y):g.moveTo(x,y);}g.closePath();g.fill();}
function crabRest(g,dir){
 // Stylized underside, folded legs and claws; no effects or injuries.
 g.save();if(dir==='left'){g.translate(128,0);g.scale(-1,1);}const colors=['#512f24','#895038','#b57850','#e2b283','#f0c89d'];
 for(const side of [-1,1])for(let j=0;j<3;j++){const x=64+side*(26+j*8),y=101-j*5;g.save();g.translate(x,y);g.scale(side,1);poly(g,[[0,1],[4,-10],[15,-14],[19,-10],[14,-6],[8,-5],[6,5]],colors[0]);poly(g,[[3,-1],[7,-9],[15,-11],[15,-8],[8,-5],[6,2]],colors[2]);g.restore();}
 for(const side of [-1,1]){g.save();g.translate(64+side*37,108);g.scale(side,1);poly(g,[[0,1],[1,-12],[8,-22],[18,-20],[22,-14],[15,-12],[20,-8],[16,0],[7,5]],'#4d2921');poly(g,[[3,-1],[4,-11],[10,-19],[16,-17],[18,-14],[12,-12],[16,-8],[13,-2],[7,2]],'#b55c35');poly(g,[[6,-11],[11,-17],[16,-15],[12,-13],[8,-8]],'#e79a63');g.restore();}
 poly(g,[[24,93],[30,82],[43,75],[61,72],[80,74],[96,82],[104,94],[99,105],[86,113],[62,116],[42,112],[29,104]],colors[0]);
 poly(g,[[29,93],[36,83],[49,78],[64,76],[80,79],[94,86],[99,94],[94,102],[83,109],[63,112],[44,108],[34,102]],colors[2]);
 poly(g,[[41,87],[52,81],[65,80],[78,83],[88,90],[89,100],[79,106],[63,108],[49,104],[40,98]],colors[3]);
 poly(g,[[57,83],[68,83],[76,89],[77,97],[70,104],[59,103],[52,97],[52,89]],colors[4]);
 for(let j=0;j<6;j++){g.fillStyle=j%2?'#bc865c':'#d29c70';g.fillRect(49+j*5,88+j%2*2,3,2);}
 for(let j=0;j<5;j++){g.fillStyle='#a96d47';g.fillRect(56,90+j*3,15-j,1);}
 g.restore();
}
function mammalRest(g,im,id,dir){
 // Recompose original body and legs in a resting silhouette, maintaining the fur palette.
 const left=dir==='left';g.save();if(left){g.translate(128,0);g.scale(-1,1);}
 const box=id==='deer'?{x:15,y:48,w:94,h:45}:id==='young_wolf'?{x:7,y:53,w:111,h:39}:{x:4,y:42,w:120,h:52};
 const right=im;g.drawImage(right,box.x,box.y,box.w,box.h,10,82,108,34);
 // Folded legs from the same source frame, kept under the body.
 g.drawImage(right,box.x+7,84,Math.min(76,box.w-7),37,20,105,70,13);
 g.restore();
}
function build(id,dir,im,right,factory){const hit=canvas(factory),dead=canvas(factory),attack=canvas(factory),g=hit.getContext('2d');g.imageSmoothingEnabled=false;
 // Separate braced pose: torso drops and feet remain on the same baseline.
 g.drawImage(im,0,0,128,128,0,13,128,111);
 const d=dead.getContext('2d');d.imageSmoothingEnabled=false;
 if(id==='crab')crabRest(d,dir);else mammalRest(d,right||im,id,dir);
 const a=attack.getContext('2d');a.imageSmoothingEnabled=false;const dx=dir==='left'?-7:dir==='right'?7:0,dy=dir==='up'?-8:dir==='down'?5:0; a.drawImage(im,256,0,128,128,dx+2,dy+2,124,124);return {hit,dead,attack};}
function draw(g,im,x,y,cell,tilt,size){const side=cell*size;g.drawImage(im,Math.round(x+cell/2-side/2),Math.round(y+cell*tilt-side*122/128),Math.round(side),Math.round(side));return true;}
const api={directions,build,draw};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaFaunaPoses=api;
})(typeof window==='undefined'?globalThis:window);
