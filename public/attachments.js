/* Ilhama: per-frame attachment sockets measured on the original-derived 96x128 character frames. */
(function(root){
'use strict';
const points={"male":{"down":{"idle":[[30,80,66,80],[30,81,66,81]],"walk":[[40,73,66,77],[30,78,69,77],[27,81,67,75],[29,75,70,75]],"collect":[[30,80,66,80],[36,99,72,113],[35,101,73,118]],"use":[[30,83,66,83],[38,73,45,77],[27,71,35,70]],"react":[[24,65,71,52],[16,56,74,68]]},"up":{"idle":[[66,80,30,80],[66,81,29,81]],"walk":[[66,65,26,77],[68,72,27,80],[66,68,28,80],[68,72,26,79]],"collect":[[66,80,30,80],[71,116,23,83],[71,100,27,96]],"use":[[66,83,30,83],[64,62,33,61],[75,59,62,60]],"react":[[68,44,25,54],[77,46,15,49]]},"left":{"idle":[[55,81],[51,78]],"walk":[[33,74],[52,76],[57,76],[33,75]],"collect":[[55,81],[20,115],[20,118]],"use":[[51,81],[30,71,26,65],[23,64,31,64]],"react":[[67,60,24,50],[66,61,26,49]]},"right":{"idle":[[42,80],[42,77]],"walk":[[60,75],[58,75,67,67],[39,77,65,70],[46,78,64,75]],"collect":[[42,80],[73,112],[72,119]],"use":[[42,81],[64,71],[72,64,75,60]],"react":[[33,67,71,52],[31,63,72,51]]}},"female":{"down":{"idle":[[32,81,64,81],[32,81,64,81]],"walk":[[34,84,61,83],[34,82,62,83],[36,82,62,82],[35,82,63,83]],"collect":[[33,83,63,83],[38,90,63,96],[39,119,63,105]],"use":[[35,75,61,81],[27,57,70,67],[50,91,54,91]],"react":[[35,74,62,74],[40,87,54,83]]},"up":{"idle":[[64,81,32,81],[64,81,32,81]],"walk":[[61,83,34,83],[62,84,35,84],[62,84,34,83],[62,82,35,83]],"collect":[[63,83,32,83],[65,96,33,96],[65,107,31,102]],"use":[[62,68,32,71],[68,64,26,69],[61,79,32,70]],"react":[[62,74,33,74],[68,77,38,82]]},"left":{"idle":[[48,83],[48,83]],"walk":[[57,84,40,82],[56,84],[56,84],[56,84,37,82]],"collect":[[48,84],[41,94],[33,119]],"use":[[39,77],[24,66],[33,95]],"react":[[42,75],[45,84]]},"right":{"idle":[[47,83],[47,83]],"walk":[[61,83],[59,80],[41,83],[58,82]],"collect":[[48,84],[55,94],[63,119]],"use":[[57,76],[72,66],[58,82]],"react":[[51,77],[50,84]]}}};
const registry=new Map();
// Asset-specific grip in source pixels. Other equipment is registered after its own artwork is calibrated.
register('fishing_rod',{asset:'hq/fishing_rod_held',grip:[31,94],source:[128,128],height:70,slot:'main',mirrorLeft:true,restTilt:1.25});
register('pickaxe',{asset:'hq/pickaxe_held',grip:[35,93],source:[128,128],height:48,slot:'main',mirrorLeft:true});
register('wood_sword',{asset:'item/wood_sword',grip:[16,49],source:[64,64],height:60,slot:'main',mirrorLeft:true});
// The HQ axe artwork has its stone edge on the left; mirror only when facing right.
register('axe',{asset:'hq/axe_held',grip:[44,93],source:[128,128],height:39,slot:'main',mirrorLeft:false,mirrorRight:true});
function register(id,meta){if(typeof id!=='string'||!meta||!['main','off'].includes(meta.slot)||!Array.isArray(meta.grip)||meta.grip.length!==2||!Array.isArray(meta.source)||meta.source.length!==2||!meta.source.every(v=>Number.isFinite(v)&&v>0)||!meta.grip.every((v,i)=>Number.isFinite(v)&&v>=0&&v<meta.source[i])||!Number.isFinite(meta.height)||meta.height<=0||typeof meta.asset!=='string')throw Error('Metadados de encaixe inválidos');registry.set(id,{...meta,grip:[...meta.grip],source:[...meta.source]});}
function anchor(body,dir,action,frame,slot='main'){const list=points[body]?.[dir]?.[action];if(!list||!Number.isInteger(frame)||frame<0||frame>=list.length)return null;const p=list[frame],n=slot==='main'?0:slot==='off'?2:-1;return n>=0&&p.length>n?[p[n],p[n+1]]:null;}
function layout(footX,footY,height){return {x:Math.round(footX-height*.75/2),y:Math.round(footY-height*123/128),w:Math.round(height*.75),h:Math.round(height)};}
// Default resting animation for all registered hand items.
function restAngle(meta,dir,action,frame,slot='main'){
 if(action!=='idle'&&action!=='walk')return null;
 const side=dir==='right'||dir==='up'?1:-1;
 const sway=action==='walk'?[0,.09,0,-.09][Math.max(0,Math.floor(Number(frame)||0))%4]:0;
 const tilt=Number.isFinite(meta.restTilt)?meta.restTilt:2.9;
 return (slot==='off'&&(dir==='up'||dir==='down')?-side:side)*(tilt+sway);
}
function plan(body,dir,action,frame,footX,footY,height,equipment,override=null){const box=override?.box||layout(footX,footY,height),gear=typeof equipment==='string'?{main:equipment}:equipment||{},out=[];for(const slot of ['main','off']){const id=gear[slot],m=registry.get(id),a=override?.anchor?override.anchor(slot):anchor(body,dir,action,frame,slot);if(!m||m.slot!==slot||!a)continue;const scale=box.h/128*m.height/m.source[1];const dynamicRod=id==='fishing_rod'&&Number.isFinite(gear.rodAngle),defaultFlip=!dynamicRod&&((dir==='left'&&!!m.mirrorLeft)||(dir==='right'&&!!m.mirrorRight)),flip=dynamicRod?false:override?.flip?override.flip(id,slot,defaultFlip):defaultFlip,angle=dynamicRod?gear.rodAngle:(restAngle(m,dir,action,frame,slot)??(override?.angle?override.angle(id,slot):0)),radius=override?.handRadius||3.2;out.push({id,asset:m.asset,x:box.x+a[0]*box.w/96,y:box.y+a[1]*box.h/128,w:m.source[0]*scale,h:m.source[1]*scale,gx:m.grip[0]*scale,gy:m.grip[1]*scale,flip,angle,behind:override?.behind?!!override.behind(id,slot):dir==='up',rx:radius*box.w/96,ry:radius*box.h/128});}return out;}
function paint(g,item,im){if(!im)return false;g.save();try{g.translate(item.x,item.y);if(item.angle)g.rotate(item.angle);if(item.flip)g.scale(-1,1);g.drawImage(im,-item.gx,-item.gy,item.w,item.h);}finally{g.restore();}return true;}
function compose(g,items,resolve,drawBody){for(const item of items)if(item.behind)paint(g,item,resolve(item.asset));const drawn=drawBody();if(!drawn)return false;for(const item of items)if(!item.behind&&paint(g,item,resolve(item.asset))){g.save();try{g.beginPath();g.ellipse(item.x,item.y,item.rx,item.ry,0,0,Math.PI*2);g.clip();drawBody();}finally{g.restore();}}return true;}
function rodAngle(dx,dy){const n=Math.hypot(dx,dy)||1;return Math.atan2(dy/n*.32-.72,dx/n*.9)-Math.atan2(-86,75);}
function rodTip(item){if(!item||item.id!=='fishing_rod')return null;if(item.rodSprite){const x=(item.tip[0]-item.grip[0])*item.scale,y=(item.tip[1]-item.grip[1])*item.scale,a=item.angle;return {x:item.x+x*Math.cos(a)-y*Math.sin(a),y:item.y+x*Math.sin(a)+y*Math.cos(a)};}let x=(106/128*item.w-item.gx)*(item.flip?-1:1),y=8/128*item.h-item.gy;const angle=item.angle||0;return {x:item.x+x*Math.cos(angle)-y*Math.sin(angle),y:item.y+x*Math.sin(angle)+y*Math.cos(angle)};}

// Independent rod atlas. Original sheet coordinates, measured grip and tip per direction.
// Row-major direction order: S, SE, E, NE, N, NW, W, SW.
const rodDirections=['down','downRight','right','upRight','up','upLeft','left','downLeft'];
const rodCells=[
 [[219,504,85,391],[24,305],[27,8]],
 [[630,501,288,358],[56,269],[278,9]],
 [[1102,615,363,205],[44,158],[352,15]],
 [[1651,564,270,330],[215,257],[8,8]],
 [[227,1148,75,401],[34,74],[11,393]],
 [[609,1166,302,290],[253,236],[6,9]],
 [[1103,1253,352,158],[314,133],[9,12]],
 [[1634,1161,289,323],[240,266],[6,9]]
];
let rodSheet=null;
function loadRodSheet(){
 if(!root.Image)return;
 const im=new root.Image();
 im.onload=()=>{if(im.naturalWidth===2048&&im.naturalHeight===2048)rodSheet=im;};
 im.onerror=()=>{rodSheet=null;};
 im.src='/assets/fishing-rod-v2/sheet.png?v=1';
}
function fishingRodReady(){return !!rodSheet;}
function fishingRodIcon(){return rodSheet?'/assets/fishing-rod-v2/icon.png?v=1':null;}
// Preserve the existing grip position and projected reach. Rotate the actual
// grip-to-tip vector, not the sprite rectangle; the line and rod share one transform.
function directionalRod(item,dir){
 if(!item||item.id!=='fishing_rod')return null;
 const i=rodDirections.indexOf(dir);if(i<0)return null;
 const [crop,grip,tip]=rodCells[i],vx=tip[0]-grip[0],vy=tip[1]-grip[1];
 const oldX=(106/128*item.w-item.gx)*(item.flip?-1:1),oldY=8/128*item.h-item.gy;
 const scale=Math.hypot(oldX,oldY)/Math.hypot(vx,vy);
 if(!Number.isFinite(scale)||scale<=0)return null;
 const angle=(item.angle||0)+Math.atan2(oldY,oldX)-Math.atan2(vy,vx);
 return {...item,rodSprite:true,crop,tip,grip,scale,angle,flip:false,behind:dir.startsWith('up')};
}
function paintFishingRod(g,item){
 if(!rodSheet||!item?.rodSprite)return false;
 const [sx,sy,sw,sh]=item.crop,[gx,gy]=item.grip,k=item.scale;
 g.save();try{g.translate(item.x,item.y);g.rotate(item.angle);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(rodSheet,sx,sy,sw,sh,-gx*k,-gy*k,sw*k,sh*k);}finally{g.restore();}
 return true;
}

const api={directionalRod,paintFishingRod,fishingRodReady,fishingRodIcon,register,anchor,layout,plan,paint,compose,restAngle,rodAngle,rodTip};if(typeof module==='object'&&module.exports)module.exports=api;else {root.IlhamaAttachments=api;loadRodSheet();}
})(typeof window==='undefined'?globalThis:window);
