/* Local daylight, projected shadows and low-cost atmosphere. Pure geometry + cached light textures. */
(function(root){'use strict';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),TAU=Math.PI*2;
function frameInterval(mode){return mode==='light'?1000/30:1000/60;}
function nearestStone(resources,p){let best=null,distance=Infinity;for(const r of resources){if(r.item!=='stone'||r.depleted)continue;const d=Math.abs(r.x-p.x)+Math.abs(r.y-p.y);if(d<distance){distance=d;best=r;}}return best;}
function settings(value){return value==='light'?'light':'natural';}
function shadowPlan(o){if(!o||o.kind==='placementPreview'||o.kind==='treeRegrow')return null;
 if(o.kind==='natural'){if(o.item==='fiber'&&o.visual==='palm')return {width:.72,length:1.78,alpha:.30};if(o.item==='berry')return {width:.64,length:.62,alpha:.23};if(o.item==='rock'&&!o.depleted)return {width:.71,length:.62,alpha:.25};return null;}
 if(o.kind==='decor'&&o.tree)return {width:clamp((o.w||1.3)*.54,.45,1.45),length:clamp((o.h||1.8)*.82,.7,2.6),alpha:.30};
 if(o.kind==='player'||o.kind==='npc')return {width:.27,length:.63,alpha:.21};
 if(o.kind==='deer')return {width:.50,length:.66,alpha:.23};
 if(o.kind==='crab')return {width:.32,length:.22,alpha:.20};
 if(o.kind==='shelter')return {width:.90,length:.90,alpha:.24};
 if(o.kind==='boat')return null; // Waterline foam replaces an incorrect dry-ground shadow.
 return null;}
function wind(now,x,y,plant='tree',reduced=false){if(reduced)return 0;const t=Math.max(0,now)/1000,phase=x*.73+y*.47,gust=.64+.36*Math.sin(t*.48+x*.23+y*.17),amplitude=plant==='palm'?.025:plant==='shrub'?.032:.016;return amplitude*gust*(Math.sin(t*1.23+phase)*.72+Math.sin(t*2.11+phase*.58)*.28);}
function fireLight(now,x,y,reduced=false){const t=reduced?0:now/1000+x*.19+y*.21;return {radius:1.55+.09*Math.sin(t*2.3)+.035*Math.sin(t*5.1),alpha:.20+.035*Math.sin(t*2.8)+.012*Math.sin(t*6.2)};}
// Decorative wreckage uses the existing original atlas and never modifies the world state.
const WRECK=Object.freeze({w:3.45,h:2.5875,offsetY:.24});
function wreckDetails(boat,tiles,occupied=[],size=40){
 if(!boat||!Array.isArray(tiles))return [];
 const blocked=new Set(occupied.filter(Boolean).map(o=>Math.round(o.x)+','+Math.round(o.y)));
 const parts=[[-2,-1,'driftwood',.73,.36],[2,-1,'crate',.54,.53],[-3,0,'barrel',.48,.50],[3,0,'driftwood',.69,.35],[-2,1,'crate',.49,.39],[2,1,'log',.62,.30],[-3,-1,'shell',.25,.21],[3,-1,'starfish',.29,.23]];
 return parts.flatMap(([dx,dy,id,w,h])=>{const x=boat.x+dx,y=boat.y+dy;if(x<0||y<0||x>=size||y>=size||blocked.has(x+','+y))return [];const terrain=tiles[y*size+x];if(!['water','sand'].includes(terrain))return [];const water=terrain==='water';if(water&&['shell','starfish'].includes(id))return [];return [{x,y,id,w,h,water,kind:'wreckDetail',depth:0}];});
}
function wreckBob(now,x,y,reduced=false){return reduced?0:Math.sin(now/1350+x*.8+y*.4)*.035;}
function wreckFoam(g,x,y,cell,tilt,now,reduced=false,small=false){
 const phase=reduced?.4:(now%2300)/2300;const cx=x+cell/2,cy=y+cell*tilt,rx=cell*(small?.27:1.65),ry=cell*(small?.085:.23);
 g.save();g.lineWidth=Math.max(.7,cell*.018);for(let i=0;i<3;i++){const p=(phase+i/3)%1;g.strokeStyle='rgba(209,244,230,'+(.26*(1-p))+')';g.beginPath();g.ellipse(cx,cy+cell*.12*p,rx*(.83+.27*p),ry*(.85+.38*p),0,.08+Math.sin(i)*.15,Math.PI*.94);g.stroke();}g.restore();
}
function create(){let mode='natural';try{mode=settings(root.localStorage?.getItem('ilhama-visual-effects'));}catch{}const images=new Map();
 function configure(value){mode=settings(value);try{root.localStorage?.setItem('ilhama-visual-effects',mode);}catch{}return mode;}
 function texture(id){if(images.has(id))return images.get(id);const c=root.document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),r=g.createRadialGradient(48,48,1,48,48,47);const colors=id==='shadow'?['rgba(13,29,20,0.86)','rgba(14,31,20,0.42)','rgba(15,32,22,0)']:['rgba(255,196,91,0.95)','rgba(255,168,57,0.38)','rgba(255,152,43,0)'];r.addColorStop(0,colors[0]);r.addColorStop(.52,colors[1]);r.addColorStop(1,colors[2]);g.fillStyle=r;g.fillRect(0,0,96,96);images.set(id,c);return c;}
 function ground(ctx,objects,camera,cell,tilt,now,reduced){if(mode==='light')return;const shadow=texture('shadow'),light=texture('fire');ctx.save();ctx.imageSmoothingEnabled=true;for(const o of objects){const s=shadowPlan(o);if(!s)continue;const x=(o.x-camera.x+.5)*cell,y=(o.y-camera.y+1)*cell*tilt;ctx.save();ctx.globalAlpha=s.alpha;ctx.translate(x+cell*s.length*.20,y+cell*tilt*s.length*.19);ctx.rotate(.53);ctx.drawImage(shadow,-cell*s.width*.5,-cell*tilt*s.length*.21,cell*s.width*1.65,cell*tilt*s.length*1.08);ctx.restore();}
 for(const o of objects){if(o.kind!=='campfire')continue;const x=(o.x-camera.x+.5)*cell,y=(o.y-camera.y+1)*cell*tilt,f=fireLight(now,o.x,o.y,reduced),rx=cell*f.radius,ry=rx*tilt;ctx.globalAlpha=f.alpha;ctx.drawImage(light,x-rx,y-ry,rx*2,ry*2);}ctx.restore();}
 function daylight(ctx){if(mode==='light')return;ctx.save();ctx.globalCompositeOperation='source-over';ctx.fillStyle='rgba(255,233,174,0.035)';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);ctx.restore();}
 return {mode:()=>mode,configure,ground,daylight,wind:(now,x,y,plant,reduced)=>mode==='light'?0:wind(now,x,y,plant,reduced)};}
const api={settings,frameInterval,nearestStone,shadowPlan,wind,fireLight,create,WRECK,wreckDetails,wreckBob,wreckFoam};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaIslandVisual=api;
})(typeof window==='undefined'?globalThis:window);
