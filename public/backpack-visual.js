/* Cloth bag v1: original pixel-art layers, registered to the approved 96x128 frames.
   Points [centerX,topY] are authored per model, direction and pose. */
(function(root){'use strict';
const points={
 male:{
 down:{idle:[[48,43],[48,44]],walk:[[48,43],[48,43],[48,43],[48,43]],collect:[[48,43],[43,69],[42,83]],use:[[48,43],[47,42],[46,44]],react:[[46,43],[54,47]]},
 up:{idle:[[48,40],[48,41]],walk:[[47,40],[47,40],[47,40],[47,40]],collect:[[48,40],[44,66],[47,84]],use:[[48,40],[49,40],[45,41]],react:[[42,40],[50,40]]},
 left:{idle:[[58,42],[56,42]],walk:[[55,43],[54,43],[55,43],[54,43]],collect:[[58,42],[66,65],[67,78]],use:[[56,43],[60,44],[62,45]],react:[[62,43],[66,45]]},
 right:{idle:[[38,42],[38,42]],walk:[[38,43],[41,43],[39,43],[40,43]],collect:[[38,42],[30,66],[29,80]],use:[[38,43],[35,45],[30,46]],react:[[33,44],[29,45]]}
 },
 female:{
 down:{idle:[[48,51],[48,51]],walk:[[48,58],[48,58],[48,58],[48,58]],collect:[[48,57],[47,77],[46,88]],use:[[48,58],[43,61],[47,66]],react:[[48,57],[52,69]]},
 up:{idle:[[48,50],[48,50]],walk:[[48,57],[48,57],[48,57],[48,57]],collect:[[48,56],[48,76],[48,91]],use:[[48,57],[48,58],[48,67]],react:[[48,57],[47,76]]},
 left:{idle:[[53,50],[53,50]],walk:[[53,59],[53,59],[53,59],[53,59]],collect:[[53,58],[58,80],[57,88]],use:[[53,58],[58,65],[54,75]],react:[[53,59],[59,75]]},
 right:{idle:[[43,50],[43,50]],walk:[[43,59],[43,59],[43,59],[43,59]],collect:[[43,58],[38,80],[38,89]],use:[[43,58],[40,63],[42,74]],react:[[43,59],[37,75]]}
 }};
const palette={outline:'#3c3024',shade:'#705039',body:'#99815c',flap:'#c0a779',light:'#d3bc91',buckle:'#e1c998'};
function plan(body,dir,action,frame,equipment){if(equipment?.back!=='cloth_bag')return null;const pt=points[body]?.[dir]?.[action]?.[frame];if(!pt)return null;const profile=dir==='left'||dir==='right',front=dir==='down',small=body==='female',crouched=action==='collect'&&frame>0;const w=profile?(small?17:19):(small?24:28),h=crouched?(small?22:25):(small?27:31);return {cx:pt[0],top:pt[1],w,h,profile,front,flip:dir==='right',behind:profile,dir};}
function pixels(g,p,x,y,w,h){const rect=(color,l,t,r,b)=>{g.fillStyle=palette[color];const l2=Math.round(x+l*w/32),t2=Math.round(y+t*h/32),r2=Math.round(x+r*w/32),b2=Math.round(y+b*h/32);if(r2>l2&&b2>t2)g.fillRect(l2,t2,r2-l2,b2-t2);};
 if(p.front){ // paired narrow canvas straps; do not cover central chest or hands
  rect('outline',3,1,7,25);rect('outline',25,1,29,25);rect('shade',4,2,6,24);rect('shade',26,2,28,24);rect('light',4,3,5,15);rect('light',26,3,27,15);return;
 }
 // Rounded stitched fabric bag with the same flap, straps and pocket as the inventory icon.
 rect('outline',8,2,24,5);rect('outline',5,5,27,29);rect('outline',2,9,30,26);rect('outline',8,29,24,31);
 rect('shade',5,9,27,28);rect('body',7,7,25,27);rect('flap',7,6,25,17);rect('light',9,6,23,8);
 rect('shade',6,16,26,18);rect('body',9,19,23,27);rect('light',10,20,22,25);
 if(p.profile){rect('shade',p.flip?22:7,7,p.flip?25:10,28);rect('light',p.flip?25:5,9,p.flip?27:7,24);}
 else{rect('shade',10,8,13,23);rect('shade',19,8,22,23);rect('buckle',10,16,13,19);rect('buckle',19,16,22,19);}
 rect('shade',8,27,24,29);
}
function paint(g,p,footX,footY,height,phase){if(!p||!g||typeof g.fillRect!=='function'||p.behind!==(phase==='behind'))return false;const sw=Math.round(height*.75),sh=Math.round(height),ox=Math.round(footX-height*.75/2),oy=Math.round(footY-height*123/128);const x=ox+(p.cx-p.w/2)*sw/96,y=oy+p.top*sh/128,w=p.w*sw/96,h=p.h*sh/128;
 g.save();try{pixels(g,p,x,y,w,h);}finally{g.restore();}return true;}
const api={plan,paint,points};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaBackpack=api;
})(typeof window==='undefined'?globalThis:window);
