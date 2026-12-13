/* Projeção 2.5D e sprites direcionais originais. */
(function(){const P=(function presentation(){
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 function joystickDirection(dx,dy,dead=0){if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.hypot(dx,dy)<=dead)return null;const sectors=['right','downRight','down','downLeft','left','upLeft','up','upRight'];return sectors[(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8];}
 // Touch sectors favour the four diagonals slightly, while preserving exact
 // cardinal commands. Normalized coordinates also support non-square HUDs.
 function touchDirection(dx,dy,width,height){if(!(width>0&&height>0))return null;const x=dx/(width/2),y=dy/(height/2);if(Math.hypot(x,y)<.25)return null;const ax=Math.abs(x),ay=Math.abs(y),threshold=Math.tan(Math.PI*17/180);if(ax>0&&ay>0&&Math.min(ax,ay)/Math.max(ax,ay)>=threshold)return (y<0?'up':'down')+(x<0?'Left':'Right');return ax>ay?(x<0?'left':'right'):(y<0?'up':'down');}
 function stepInterval(dir){return /^(up|down)(Left|Right)$/.test(dir||'')?425:300;}
 function keyboardDirection(dirs){const a=new Set(dirs);return joystickDirection(Number(a.has('right'))-Number(a.has('left')),Number(a.has('down'))-Number(a.has('up')));}
 function position(m,now){const f=clamp((now-m.start)/(m.duration||260),0,1);return {x:m.from.x+(m.to.x-m.from.x)*f,y:m.from.y+(m.to.y-m.from.y)*f,dir:m.dir,walking:f<1&&(m.from.x!==m.to.x||m.from.y!==m.to.y)};}
 function advance(m,p,now,duration=260){if(m&&m.to.x===p.x&&m.to.y===p.y)return m;const to={x:p.x,y:p.y};let from=m?position(m,now):to;const dx=m?p.x-m.to.x:0,dy=m?p.y-m.to.y:0;const dir=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):dy?(dy>0?'down':'up'):(m?.dir||'down');if(m&&(Math.abs(dx)>1||Math.abs(dy)>1))from=to;return {from,to,dir,diagonal:Math.abs(dx)===1&&Math.abs(dy)===1?joystickDirection(dx,dy):null,start:now,duration};}
 function advancePlayer(m,p,now){
 const to={x:p.x,y:p.y},stepMs=clamp(p.moveMs||300,260,450);
 if(!m)return {...advance(null,p,now,stepMs),walkSince:now,warp:false};
 if(m.to.x===to.x&&m.to.y===to.y)return m;
 const dx=to.x-m.to.x,dy=to.y-m.to.y,dir=Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy?dy>0?'down':'up':m.dir;
 // Classify actual discontinuity from confirmed tiles, not the unfinished visual position.
 const warp=Math.abs(dx)>1||Math.abs(dy)>1;
 if(warp)return {from:to,to,dir,diagonal:null,start:now,duration:stepMs,walkSince:now,warp:true};
 const from=position(m,now),remaining=Math.max(0,m.start+m.duration-now);
 const duration=stepMs+32-Math.min(70,remaining);
 return {from:{x:from.x,y:from.y},to,dir,diagonal:dx&&dy?joystickDirection(dx,dy):null,start:now,duration,walkSince:now-m.start<=m.duration+70?(m.walkSince??m.start):now,warp:false};
 }
 function actionDirection(dx,dy,fallback='down'){if(Math.abs(dx)<.001&&Math.abs(dy)<.001)return fallback||'down';return Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'up':'down';}
 function remainingEffect(ms,receivedAt,now){return Math.max(0,(Number(ms)||0)-Math.max(0,now-receivedAt));}
 function followCamera(camera,goal,elapsed=16.67,warp=false){if(!camera||warp)return {...goal};const f=1-Math.exp(-clamp(elapsed,0,80)/70);return {x:camera.x+(goal.x-camera.x)*f,y:camera.y+(goal.y-camera.y)*f};}
 function playerPosition(m,now){const v=position(m,now);return {...v,walkElapsed:Math.max(0,now-(m.walkSince??m.start))};}
 function screen(x,y,camera,cell,tilt){return [(x-camera.x)*cell,(y-camera.y)*cell*tilt];}
 function tile(x,y,camera,cell,tilt){return {x:Math.floor(x/cell+camera.x),y:Math.floor(y/(cell*tilt)+camera.y)};}
 const cache=new Map();
 function avatar(dir,phase,other){
  const key=dir+':'+phase+':'+other;if(cache.has(key))return cache.get(key);
  const c=document.createElement('canvas');c.width=c.height=48;const g=c.getContext('2d');
  const r=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h);};
  const poly=(a,col)=>{g.fillStyle=col;g.beginPath();g.moveTo(...a[0]);for(let i=1;i<a.length;i++)g.lineTo(...a[i]);g.closePath();g.fill();};
  const shadow=()=>{g.fillStyle='#172d2570';g.beginPath();g.ellipse(24,42,12,4,0,0,Math.PI*2);g.fill();};
  shadow();if(dir==='left'){g.translate(48,0);g.scale(-1,1);}
  const side=dir==='left'||dir==='right',back=dir==='up',coat=other?'#657e80':'#89865a',lit=other?'#9bb4b0':'#bab483',dark=other?'#405c60':'#5c6040',s=phase===1?3:phase===2?-3:0,bob=phase?1:0;
  const skin='#c6a078',skinL='#e0ba90',skinD='#956f51',hair='#4a352b',hairL='#7d5940';
  function leg(x,y){r(x,y,7,9,'#514b39');r(x+1,y,4,7,'#827658');r(x-1,y+7,9,4,'#352e28');r(x,y+7,6,1,'#78674d');}
  if(side){leg(22+s,31-Math.abs(s)/3);leg(20-s,32);}
  else{leg(16,31+s);leg(25,31-s);}
  if(side){
   r(15,20+bob,8,13,dark);poly([[17,17+bob],[29,17+bob],[33,25+bob],[30,34+bob],[17,34+bob],[14,28+bob]],dark);r(18,19+bob,11,13,coat);r(19,20+bob,4,8,lit);
   r(16,30+bob,15,3,'#57432f');r(27,30+bob,3,2,'#bfa46a');
   const arm=phase===1?-2:phase===2?2:0;r(21+arm,21+bob,5,10,lit);r(22+arm,30+bob,5,5,skin);
   poly([[18,8+bob],[23,5+bob],[29,6+bob],[33,10+bob],[33,16+bob],[29,20+bob],[20,19+bob],[17,15+bob]],hair);
   r(24,10+bob,8,8,skin);r(28,12+bob,5,5,skinL);r(32,14+bob,3,3,skin);r(29,12+bob,2,2,'#302e28');r(29,18+bob,4,1,skinD);r(19,8+bob,10,3,hairL);r(19,11+bob,5,6,hair);
  }else{
   poly([[16,17+bob],[32,17+bob],[36,26+bob],[32,34+bob],[16,34+bob],[12,26+bob]],dark);
   r(17,19+bob,14,13,coat);r(17,20+bob,4,10,lit);r(30,20+bob,2,10,dark);
   r(15,29+bob,18,3,'#57432f');if(!back)r(23,29+bob,3,3,'#bfa46a');
   r(10,21+bob+s,5,9,dark);r(11,21+bob+s,3,8,lit);r(10,29+bob+s,5,4,skin);
   r(33,21+bob-s,5,9,dark);r(34,21+bob-s,3,8,coat);r(33,29+bob-s,5,4,skin);
   poly([[17,8+bob],[21,5+bob],[28,5+bob],[32,9+bob],[32,16+bob],[28,20+bob],[20,20+bob],[16,15+bob]],hair);
   if(back){r(18,8+bob,12,9,hair);r(20,7+bob,8,3,hairL);r(21,11+bob,7,2,hairL);r(21,18+bob,6,2,skinD);r(20,21+bob,8,9,dark);r(21,21+bob,6,7,'#776344');r(21,25+bob,6,1,'#b59a65');}
   else{r(19,10+bob,10,8,skinL);r(19,8+bob,11,4,hair);r(19,13+bob,2,2,'#39352c');r(27,13+bob,2,2,'#39352c');r(22,17+bob,5,1,skinD);r(20,6+bob,7,2,hairL);}
  }
  cache.set(key,c);return c;
 }
 function draw(g,x,y,cell,dir,phase,other){const s=Math.round(cell*1.18);g.drawImage(avatar(dir,phase,other),Math.round(x+(cell-s)/2),Math.round(y+cell-s),s,s);}
 function playerLook(player,local){
 const source=local&&player.id===local.id?local:player;
 return {appearance:source.appearance,equipment:{...(source.gear||{}),main:source.equipped||null,...(source.visuals?.set?{visualSet:source.visuals.set}:{}),...(source.visuals?.weapon?{visualWeapon:source.visuals.weapon}:{})}};
 }
 function drawPlayer(renderer,ctx,player,local,dir,frame,x,y,w,h,pose=null,temporaryTool=undefined,options=null){
 const {appearance,equipment}=playerLook(player,local);if(temporaryTool!==undefined){equipment.main=temporaryTool;if(equipment.visualWeapon)equipment.visualWeapon=null;}if(Number.isFinite(options?.rodAngle))equipment.rodAngle=options.rodAngle;
 return renderer.character(ctx,(!appearance?.hairStyle||appearance.hairStyle==='original')?{...appearance,hairStyle:'short'}:appearance,dir,frame,x,y,w,h,pose,equipment);
 }
 function resourceTarget(px,py,camera,cell,tilt,world,hit){const ground=tile(px,py,camera,cell,tilt);const exact=(world.loot||[]).some(o=>o.hasLoot&&o.x===ground.x&&o.y===ground.y)||(world.drops||[]).some(o=>o.x===ground.x&&o.y===ground.y)||(world.animals||[]).some(o=>o.x===ground.x&&o.y===ground.y)||(world.npcs||[]).some(o=>o.x===ground.x&&o.y===ground.y)||(world.buildings||[]).some(o=>o.x===ground.x&&o.y===ground.y);if(exact)return ground;const trees=(world.trees||[]).filter(o=>!o.down).map(o=>({...o,sprite:o.id})),resources=(world.resources||[]).filter(o=>!o.depleted).map(o=>({...o,sprite:o.visual}));const all=[...resources,...trees];if(all.some(o=>o.x===ground.x&&o.y===ground.y))return ground;for(const o of all.sort((a,b)=>b.y-a.y)){if(!o.sprite||!Number.isFinite(o.w)||!Number.isFinite(o.h)||o.w<=0||o.h<=0)continue;const [x,y0]=screen(o.x+(o.ox||0),o.y+(o.oy||0),camera,cell,tilt),y=y0-(o.z||0)*cell,cx=x+cell/2,cy=y+cell*tilt-cell*o.h/2,angle=-(o.rotation||0)*Math.PI/180,dx=px-cx,dy=py-cy,u=.5+(dx*Math.cos(angle)-dy*Math.sin(angle))*(o.flip?-1:1)/(cell*o.w),v=.5+(dx*Math.sin(angle)+dy*Math.cos(angle))/(cell*o.h);if(u>=0&&u<1&&v>=0&&v<1&&hit(o.sprite,u,v))return {x:o.x,y:o.y};}return ground;}
 return {resourceTarget,clamp,joystickDirection,touchDirection,stepInterval,keyboardDirection,position,advance,advancePlayer,actionDirection,remainingEffect,playerPosition,followCamera,screen,tile,draw,playerLook,drawPlayer};
})();if(typeof module==='object'&&module.exports)module.exports=P;else window.IlhamaMotion=P;})();
