/* Projeção 2.5D e sprites direcionais originais. */
(function(){const P=(function presentation(){
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 function joystickDirection(dx,dy,dead=0){if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.hypot(dx,dy)<=dead)return null;const sectors=['right','downRight','down','downLeft','left','upLeft','up','upRight'];return sectors[(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8];}
 // Touch sectors favour the four diagonals slightly, while preserving exact
 // cardinal commands. Normalized coordinates also support non-square HUDs.
 function touchDirection(dx,dy,width,height){if(!(width>0&&height>0))return null;const x=dx/(width/2),y=dy/(height/2);if(Math.hypot(x,y)<.25)return null;const ax=Math.abs(x),ay=Math.abs(y),threshold=Math.tan(Math.PI*17/180);if(ax>0&&ay>0&&Math.min(ax,ay)/Math.max(ax,ay)>=threshold)return (y<0?'up':'down')+(x<0?'Left':'Right');return ax>ay?(x<0?'left':'right'):(y<0?'up':'down');}
 function stepInterval(dir){return /^(up|down)(Left|Right)$/.test(dir||'')?636:450;}
 function keyboardDirection(dirs){const a=new Set(dirs);return joystickDirection(Number(a.has('right'))-Number(a.has('left')),Number(a.has('down'))-Number(a.has('up')));}
 function position(m,now){const f=clamp((now-m.start)/(m.duration||260),0,1);return {x:m.from.x+(m.to.x-m.from.x)*f,y:m.from.y+(m.to.y-m.from.y)*f,dir:m.dir,walking:f<1&&(m.from.x!==m.to.x||m.from.y!==m.to.y)};}
 function advance(m,p,now,duration=260){if(m&&m.to.x===p.x&&m.to.y===p.y)return m;const to={x:p.x,y:p.y};let from=m?position(m,now):to;const dx=m?p.x-m.to.x:0,dy=m?p.y-m.to.y:0;const dir=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):dy?(dy>0?'down':'up'):(m?.dir||'down');if(m&&(Math.abs(dx)>1||Math.abs(dy)>1))from=to;return {from,to,dir,diagonal:Math.abs(dx)===1&&Math.abs(dy)===1?joystickDirection(dx,dy):null,start:now,duration};}
 function advancePlayer(m,p,now){
 const to={x:p.x,y:p.y},stepMs=clamp(p.moveMs||450,260,750);
 if(!m)return {...advance(null,p,now,stepMs),walkSince:now,warp:false};
 if(m.to.x===to.x&&m.to.y===to.y)return m;
 const dx=to.x-m.to.x,dy=to.y-m.to.y,dir=Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy?dy>0?'down':'up':m.dir;
 // Classify actual discontinuity from confirmed tiles, not the unfinished visual position.
 const warp=Math.abs(dx)>1||Math.abs(dy)>1;
 if(warp)return {from:to,to,dir,diagonal:null,start:now,duration:stepMs,walkSince:now,warp:true};
 const from=position(m,now),remaining=Math.max(0,m.start+m.duration-now);
 const duration=stepMs+48-Math.min(48,remaining);
 return {from:{x:from.x,y:from.y},to,dir,diagonal:dx&&dy?joystickDirection(dx,dy):null,start:now,duration,walkSince:now-m.start<=m.duration+110?(m.walkSince??m.start):now,warp:false};
 }
 function actionDirection(dx,dy,fallback='down'){if(Math.abs(dx)<.001&&Math.abs(dy)<.001)return fallback||'down';return Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'up':'down';}
 function remainingEffect(ms,receivedAt,now){return Math.max(0,(Number(ms)||0)-Math.max(0,now-receivedAt));}
 function followCamera(camera,goal,elapsed=16.67,warp=false){if(!camera||warp)return {...goal};const f=1-Math.exp(-clamp(elapsed,0,100)/90);return {x:camera.x+(goal.x-camera.x)*f,y:camera.y+(goal.y-camera.y)*f};}
 function playerPosition(m,now){const v=position(m,now);return {...v,walkElapsed:v.walking?Math.max(0,now-(m.walkSince??m.start)):0};}
 function screen(x,y,camera,cell,tilt){return [(x-camera.x)*cell,(y-camera.y)*cell*tilt];}
 function tile(x,y,camera,cell,tilt){return {x:Math.floor(x/cell+camera.x),y:Math.floor(y/(cell*tilt)+camera.y)};}
 function draw(g,x,y,cell,dir,phase,other){return !!window.IlhamaHD?.character(g,{body:'male',skin:'original',hairStyle:'bald'},dir,phase,x+cell/2,y+cell,cell*.79,cell*1.185);}
 function playerLook(player,local){
 const source=local&&player.id===local.id?local:player;
 return {appearance:source.appearance,equipment:{...(source.gear||{}),main:source.equipped||null,ammo:source.ammo||null,...(source.visuals?.set?{visualSet:source.visuals.set}:{}),...(source.visuals?.weapon?{visualWeapon:source.visuals.weapon}:{})}};
 }
 function drawPlayer(renderer,ctx,player,local,dir,frame,x,y,w,h,pose=null,temporaryTool=undefined,options=null){
 const {appearance,equipment}=playerLook(player,local);if(temporaryTool!==undefined){equipment.main=temporaryTool;if(equipment.visualWeapon)equipment.visualWeapon=null;}if(Number.isFinite(options?.rodAngle))equipment.rodAngle=options.rodAngle;
 return renderer.character(ctx,(!appearance?.hairStyle||appearance.hairStyle==='original')?{...appearance,hairStyle:'short'}:appearance,dir,frame,x,y,w,h,pose,equipment);
 }
 function resourceTarget(px,py,camera,cell,tilt,world,hit){const ground=tile(px,py,camera,cell,tilt);const exact=(world.loot||[]).some(o=>o.hasLoot&&o.x===ground.x&&o.y===ground.y)||(world.drops||[]).some(o=>o.x===ground.x&&o.y===ground.y)||(world.animals||[]).some(o=>o.x===ground.x&&o.y===ground.y)||(world.npcs||[]).some(o=>o.x===ground.x&&o.y===ground.y)||(world.buildings||[]).some(o=>o.x===ground.x&&o.y===ground.y);if(exact)return ground;const trees=(world.trees||[]).filter(o=>!o.down).map(o=>({...o,sprite:o.id})),resources=(world.resources||[]).filter(o=>!o.depleted).map(o=>({...o,sprite:o.visual}));const all=[...resources,...trees];if(all.some(o=>o.x===ground.x&&o.y===ground.y))return ground;for(const o of all.sort((a,b)=>b.y-a.y)){if(!o.sprite||!Number.isFinite(o.w)||!Number.isFinite(o.h)||o.w<=0||o.h<=0)continue;const [x,y0]=screen(o.x+(o.ox||0),o.y+(o.oy||0),camera,cell,tilt),y=y0-(o.z||0)*cell,cx=x+cell/2,cy=y+cell*tilt-cell*o.h/2,angle=-(o.rotation||0)*Math.PI/180,dx=px-cx,dy=py-cy,u=.5+(dx*Math.cos(angle)-dy*Math.sin(angle))*(o.flip?-1:1)/(cell*o.w),v=.5+(dx*Math.sin(angle)+dy*Math.cos(angle))/(cell*o.h);if(u>=0&&u<1&&v>=0&&v<1&&hit(o.sprite,u,v))return {x:o.x,y:o.y};}return ground;}
 return {resourceTarget,clamp,joystickDirection,touchDirection,stepInterval,keyboardDirection,position,advance,advancePlayer,actionDirection,remainingEffect,playerPosition,followCamera,screen,tile,draw,playerLook,drawPlayer};
})();if(typeof module==='object'&&module.exports)module.exports=P;else window.IlhamaMotion=P;})();
