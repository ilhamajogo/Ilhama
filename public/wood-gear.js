/* Independent layers from the approved original art; only cosmetic game animation. */
(function(root){'use strict';
const dirs=['down','downRight','right','upRight','up','upLeft','left','downLeft'],ids=['wood_sword','wood_shield','wood_bow','wood_arrow'],images=new Map(),cache=new WeakMap();
function load(){if(!root.Image)return;for(const id of ids)for(const dir of dirs){const im=new root.Image();im.onload=()=>images.set(id+'/'+dir,im);im.src='/assets/wood-gear-v1/'+id+'/'+dir+'.png?v=1';}}
function bounds(im){if(cache.has(im))return cache.get(im);const w=im.width,h=im.height,a=im.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;let l=w,t=h,r=-1,b=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a[(y*w+x)*4+3]>128){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);}const box=r>=l?{l,t,w:r-l+1,h:b-t+1}:null;cache.set(im,box);return box;}
// Measured independently from the exact approved rest, walk and attack sheets.
const handAnchors={"male":{"parado":[[[0.145,0.594],[0.873,0.602]],[[0.111,0.594],[0.833,0.586]],[[0.355,0.594],[0.677,0.586]],[[0.84,0.602],[0.14,0.586]],[[0.836,0.594],[0.145,0.594]],[[0.82,0.594],[0.12,0.586]],[[0.233,0.594],[0.6,0.594]],[[0.094,0.594],[0.849,0.594]]],"caminhada":[[[0.123,0.586],[0.877,0.578]],[[0.172,0.539],[0.862,0.547]],[[0.136,0.609],[0.864,0.602]],[[0.148,0.555],[0.852,0.477]],[[0.113,0.594],[0.887,0.539]],[[0.113,0.531],[0.871,0.484]],[[0.316,0.586],[0.789,0.523]],[[0.237,0.562],[0.847,0.461]],[[0.316,0.578],[0.835,0.461]],[[0.17,0.539],[0.868,0.469]],[[0.194,0.586],[0.881,0.469]],[[0.727,0.477],[0.261,0.523]],[[0.857,0.523],[0.111,0.586]],[[0.885,0.484],[0.115,0.562]],[[0.855,0.586],[0.226,0.484]],[[0.885,0.422],[0.115,0.539]],[[0.881,0.578],[0.119,0.57]],[[0.869,0.523],[0.131,0.562]],[[0.85,0.531],[0.133,0.578]],[[0.869,0.5],[0.115,0.57]],[[0.896,0.57],[0.149,0.516]],[[0.844,0.57],[0.141,0.492]],[[0.791,0.477],[0.224,0.602]],[[0.789,0.484],[0.14,0.438]],[[0.25,0.484],[0.778,0.594]],[[0.196,0.477],[0.725,0.555]],[[0.18,0.492],[0.82,0.57]],[[0.733,0.539],[0.244,0.484]],[[0.138,0.57],[0.846,0.586]],[[0.097,0.539],[0.887,0.531]],[[0.183,0.492],[0.55,0.594]],[[0.111,0.516],[0.873,0.594]]],"ataques":[[[0.256,0.484],[0.782,0.516]],[[0.254,0.406],[0.845,0.562]],[[0.208,0.484],[0.819,0.492]],[[0.32,0.422],[0.827,0.508]],[[0.876,0.438],[0.598,0.578]],[[0.303,0.484],[0.842,0.484]],[[0.561,0.484],[0.864,0.492]],[[0.897,0.391],[0.299,0.453]],[[0.559,0.484],[0.853,0.484]],[[0.857,0.453],[0.299,0.477]],[[0.879,0.25],[0.262,0.438]],[[0.847,0.477],[0.306,0.492]],[[0.792,0.5],[0.182,0.492]],[[0.85,0.219],[0.188,0.523]],[[0.823,0.492],[0.19,0.492]],[[0.792,0.422],[0.182,0.445]],[[0.768,0.398],[0.101,0.234]],[[0.769,0.477],[0.179,0.484]],[[0.135,0.461],[0.527,0.5]],[[0.639,0.555],[0.083,0.398]],[[0.141,0.484],[0.606,0.492]],[[0.169,0.453],[0.592,0.523]],[[0.112,0.461],[0.551,0.594]],[[0.173,0.445],[0.587,0.516]]]},"female":{"parado":[[[0.102,0.594],[0.878,0.602]],[[0.109,0.594],[0.87,0.594]],[[0.464,0.594],[0.786,0.594]],[[0.9,0.594],[0.125,0.586]],[[0.88,0.594],[0.1,0.594]],[[0.902,0.594],[0.098,0.594]],[[0.179,0.594],[0.536,0.594]],[[0.047,0.594],[0.907,0.594]]],"caminhada":[[[0.123,0.594],[0.877,0.594]],[[0.143,0.562],[0.857,0.562]],[[0.123,0.609],[0.895,0.602]],[[0.123,0.562],[0.877,0.492]],[[0.117,0.602],[0.9,0.547]],[[0.117,0.547],[0.883,0.5]],[[0.356,0.586],[0.763,0.523]],[[0.263,0.57],[0.86,0.5]],[[0.333,0.594],[0.795,0.492]],[[0.154,0.547],[0.808,0.477]],[[0.219,0.586],[0.891,0.477]],[[0.727,0.477],[0.284,0.531]],[[0.879,0.547],[0.103,0.594]],[[0.869,0.492],[0.115,0.562]],[[0.903,0.578],[0.242,0.492]],[[0.867,0.453],[0.083,0.562]],[[0.864,0.578],[0.119,0.586]],[[0.85,0.547],[0.133,0.562]],[[0.862,0.531],[0.138,0.57]],[[0.864,0.523],[0.119,0.578]],[[0.877,0.555],[0.138,0.492]],[[0.852,0.555],[0.148,0.492]],[[0.746,0.469],[0.313,0.594]],[[0.793,0.508],[0.155,0.438]],[[0.217,0.469],[0.826,0.586]],[[0.184,0.469],[0.776,0.562]],[[0.167,0.492],[0.867,0.578]],[[0.728,0.523],[0.21,0.5]],[[0.111,0.57],[0.857,0.578]],[[0.129,0.531],[0.887,0.57]],[[0.186,0.492],[0.627,0.594]],[[0.153,0.516],[0.881,0.578]]],"ataques":[[[0.226,0.398],[0.758,0.422]],[[0.246,0.383],[0.77,0.406]],[[0.246,0.414],[0.738,0.43]],[[0.286,0.461],[0.778,0.414]],[[0.924,0.391],[0.489,0.508]],[[0.317,0.461],[0.783,0.43]],[[0.654,0.445],[0.846,0.43]],[[0.927,0.367],[0.327,0.453]],[[0.647,0.438],[0.882,0.43]],[[0.811,0.422],[0.208,0.422]],[[0.902,0.195],[0.283,0.438]],[[0.83,0.438],[0.208,0.438]],[[0.807,0.414],[0.211,0.414]],[[0.881,0.219],[0.203,0.43]],[[0.804,0.438],[0.214,0.438]],[[0.79,0.422],[0.113,0.453]],[[0.793,0.453],[0.076,0.18]],[[0.839,0.43],[0.113,0.438]],[[0.136,0.453],[0.542,0.469]],[[0.562,0.516],[0.089,0.391]],[[0.136,0.422],[0.508,0.43]],[[0.149,0.461],[0.582,0.508]],[[0.083,0.492],[0.55,0.602]],[[0.149,0.453],[0.582,0.5]]]}};
const count={parado:1,caminhada:4,ataques:3};
const swordGrip={up:[.5,.84],upRight:[.20,.81],right:[.19,.50],downRight:[.23,.20],down:[.5,.16],downLeft:[.80,.20],left:[.81,.50],upLeft:[.79,.80]};
const shieldGrip={down:[.50,.50],downRight:[.34,.52],right:[.19,.51],upRight:[.50,.52],up:[.50,.52],upLeft:[.50,.52],left:[.81,.51],downLeft:[.66,.52]};
const relaxedAngle={left:-.36,downLeft:-.20,down:0,downRight:.20,right:.36,upRight:1.14,up:Math.PI,upLeft:-1.14};
function posePlan(body,dir,session,index){
 const d=dirs.indexOf(dir);if(d<0)return null;
 const n=count[session]||1,s=count[session]?session:'parado',i=Math.max(0,Math.min(n-1,Math.floor(Number(index)||0))),pair=handAnchors[body]?.[s]?.[d*n+i];if(!pair)return null;
 const swordDir=dirs[(d+6)%8],shieldDir=dirs[(d+2)%8],strike=s==='ataques'&&i===1;
 // Keep the relaxed sword lateral to the right hand; use the approved facing frame during the strike.
 const northCarry=dir==='up'&&(s==='parado'||s==='caminhada');
 const bladeDir=northCarry?'upRight':strike?dir:swordDir;
 return {main:{anchor:pair[0],dir:bladeDir,grip:swordGrip[bladeDir],angle:northCarry||strike?0:relaxedAngle[swordDir],behind:[5,6,7].includes(d)},off:{anchor:pair[1],dir:shieldDir,grip:shieldGrip[shieldDir],angle:0,behind:[1,2,3].includes(d)}};
}
// Grip centers measured on the original eight unmodified bow crops.
// Asset direction names are retained; the visual arc is oriented outward from the hand.
const bowGrip={up:[.50,.53],upRight:[.27,.49],right:[.14,.47],downRight:[.73,.50],down:[.50,.50],downLeft:[.27,.48],left:[.81,.50],upLeft:[.74,.50]};
const bowView={down:'right',downRight:'downRight',right:'left',upRight:'upLeft',up:'left',upLeft:'upRight',left:'right',downLeft:'downLeft'};
// Cosmetic carry pose: rotate the original image around its central wooden handle.
const bowCarryAngle={down:-.95,downRight:.85,right:1.05,upRight:.85,up:1.05,upLeft:-.85,left:-1.05,downLeft:-.85};
// Visual registration for the 32 approved bow-only body poses.
const bowActionHands={"male":[[0.89,0.64],[0.88,0.6],[0.87,0.62],[0.91,0.4],[0.88,0.61],[0.89,0.6],[0.88,0.45],[0.91,0.39],[0.88,0.6],[0.9,0.49],[0.88,0.36],[0.91,0.36],[0.88,0.62],[0.88,0.4],[0.91,0.31],[0.91,0.29],[0.89,0.62],[0.89,0.42],[0.89,0.35],[0.91,0.35],[0.15,0.63],[0.14,0.39],[0.13,0.37],[0.1,0.37],[0.23,0.62],[0.14,0.46],[0.13,0.4],[0.12,0.39],[0.13,0.57],[0.16,0.45],[0.15,0.37],[0.11,0.38]],"female":[[0.9,0.63],[0.88,0.61],[0.88,0.61],[0.91,0.4],[0.88,0.62],[0.88,0.58],[0.9,0.44],[0.91,0.4],[0.87,0.62],[0.88,0.48],[0.9,0.36],[0.91,0.36],[0.89,0.62],[0.89,0.42],[0.92,0.31],[0.92,0.28],[0.89,0.62],[0.87,0.42],[0.89,0.36],[0.9,0.35],[0.15,0.63],[0.13,0.4],[0.12,0.4],[0.11,0.38],[0.24,0.62],[0.13,0.46],[0.12,0.4],[0.12,0.39],[0.13,0.57],[0.17,0.45],[0.15,0.4],[0.1,0.38]]};
function bowPosePlan(body,dir,session,index){
 if(session==='ataque_arco'){
  const d=dirs.indexOf(dir),i=Math.min(3,Math.max(0,Math.floor(Number(index)||0))),anchor=d>=0?bowActionHands[body]?.[d*4+i]:null;
  if(!anchor)return null;
  const view=d<5?'left':'right';
  return {anchor,dir:view,grip:bowGrip[view],angle:i===0?bowCarryAngle[dir]:0,behind:false};
 }
 const p=posePlan(body,dir,session,index),view=bowView[dir];if(!p||!view)return null;
 const resting=session==='parado'||session==='caminhada';
 // South-facing carry uses the original outward-facing crop, held beside the
 // anatomical right hip. Rotate the existing crop around its grip so both
 // curved tips face the ground; keep the inner edge behind the body.
 if(resting&&dir==='down')return {anchor:[Math.max(0,p.main.anchor[0]-.035),Math.min(1,p.main.anchor[1]+.025)],dir:'left',grip:bowGrip.left,angle:-Math.PI/2,behind:true};
 return {anchor:p.main.anchor,dir:view,grip:bowGrip[view],angle:resting?bowCarryAngle[dir]:0,behind:p.main.behind};
}
function layer(g,{id,dir,x,y,h,grip,angle=0}){const image=images.get(id+'/'+dir);if(!image)return false;const iw=image.naturalWidth,ih=image.naturalHeight;if(!(iw&&ih))return false;const k=h*(id==='wood_sword'?.35:id==='wood_shield'?.24:.40)/Math.max(iw,ih),[gx,gy]=grip||[.5,.52];
 g.save();try{g.translate(x,y);g.rotate(angle);g.drawImage(image,-gx*iw*k,-gy*ih*k,iw*k,ih*k);}finally{g.restore()}return true;}
function compose(g,opt,paint){const {id,off,body,dir,session,index,im,dx,dy,dw,dh}=opt;if(!['wood_sword','wood_bow'].includes(id)&&off!=='wood_shield')return paint();const b=bounds(im);if(!b)return paint();
 const pos=r=>({x:dx+(b.l+b.w*r[0])*dw/im.width,y:dy+(b.t+b.h*r[1])*dh/im.height});
 const plan=posePlan(body,dir,session,index);if(!plan)return paint();const layers=[];
 if(id==='wood_sword')layers.push({id,...plan.main,...pos(plan.main.anchor)});
 if(id==='wood_bow'){const bow=bowPosePlan(body,dir,session,index);if(bow)layers.push({id,...bow,...pos(bow.anchor)});}
 if(off==='wood_shield'&&id!=='wood_bow')layers.push({id:off,...plan.off,...pos(plan.off.anchor)});
 const draw=item=>layer(g,{...item,h:dh});
 for(const item of layers)if(item.behind)draw(item);
 const ok=paint();
 for(const item of layers)if(!item.behind&&draw(item)){
  // Reuse the actual body pixels at the fist, without redrawing the character.
  g.save();try{g.beginPath();g.ellipse(item.x,item.y,dh*.021,dh*.027,0,0,Math.PI*2);g.clip();(opt.paintBody||paint)();}finally{g.restore();}
 }
 return ok;
}
function flight(g,sx,sy,tx,ty,progress,cell){const im=images.get('wood_arrow/right');if(!im||progress<.35||progress>=1)return false;const t=Math.min(1,(progress-.35)/.65),x=sx+(tx-sx)*t,y=sy+(ty-sy)*t-Math.sin(Math.PI*t)*cell*.14,angle=Math.atan2(ty-sy,tx-sx),w=cell*.29,h=w*im.naturalHeight/im.naturalWidth;g.save();try{g.translate(x,y);g.rotate(angle);g.drawImage(im,-w/2,-h/2,w,h);}finally{g.restore()}return true;}
const api={compose,flight,posePlan,bowPosePlan};if(typeof module==='object'&&module.exports)module.exports=api;else{root.IlhamaWoodGear=api;load();}
})(typeof window==='undefined'?globalThis:window);
