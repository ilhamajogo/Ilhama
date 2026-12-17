/* Eight-frame isometric campfire animation, fixed stone-ring anchor. No per-frame image allocation. */
(function(root){
'use strict';
const flames=[
 [[-8,-9],[-10,-17],[-6,-23],[-3,-18],[0,-33],[4,-25],[6,-16],[10,-22],[11,-12],[6,-7],[-5,-7]],
 [[-9,-9],[-11,-15],[-8,-25],[-3,-19],[2,-30],[3,-35],[6,-23],[5,-17],[10,-19],[10,-10],[5,-7]],
 [[-9,-9],[-12,-18],[-8,-28],[-4,-20],[-1,-25],[-2,-34],[4,-29],[7,-19],[10,-25],[12,-15],[7,-7],[-4,-7]],
 [[-9,-8],[-10,-20],[-5,-25],[-4,-17],[1,-29],[6,-32],[5,-23],[8,-15],[10,-20],[12,-11],[5,-7],[-5,-7]]
];
function sample(now,x,y,reduced=false){const t=reduced?0:Math.max(0,now)+(x*71+y*109)%1300;return {frame:Math.floor(t/110)%4,glow:.13+.04*Math.sin(t/180),particles:reduced?[]:Array.from({length:7},(_,i)=>{const age=((t+i*271)%1900)/1900;return {x:Math.round(Math.sin(i*2.4+age*3)*5+age*9),y:Math.round(-25-age*29),alpha:(1-age)*.65,smoke:i>=4,size:i>=4?3+Math.floor(age*5):1+(i%2)};})};}
function drawFallback(g,cx,fy,cell,now,x,y,reduced=false,rotation=0){const a=sample(now,x,y,reduced);g.save();try{g.translate(Math.round(cx),Math.round(fy));g.scale(cell/48,cell/48);const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};const poly=(pts,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)g.lineTo(...pts[i]);g.closePath();g.fill();};
g.fillStyle='rgba(224,144,49,'+a.glow+')';g.beginPath();g.ellipse(0,-3,19,8,0,0,Math.PI*2);g.fill();
g.fillStyle='#22282088';g.beginPath();g.ellipse(0,-3,13,5,0,0,Math.PI*2);g.fill();
g.save();g.translate(0,-4);g.scale(1,.65);g.rotate((rotation||0)*Math.PI/2);g.scale(1,1/.65);g.translate(0,4);poly([[-13,-5],[-10,-10],[-5,-11],[1,-8],[7,-11],[13,-7],[13,-2],[8,0],[-10,0]],'#50483e');
rect(-12,-6,5,4,'#9b8d77');rect(8,-6,4,4,'#887a65');rect(-5,-3,5,3,'#766f5c');rect(2,-2,5,2,'#9a8a72');
poly([[-10,-9],[-7,-12],[10,-4],[7,-1]],'#4e3525');poly([[-8,-10],[-5,-10],[9,-4],[7,-3]],'#977046');poly([[8,-12],[11,-8],[-7,-2],[-10,-5]],'#684630');rect(-5,-7,10,3,'#9e4825');rect(-3,-6,6,2,'#ed9b43');g.restore();
poly(flames[a.frame],'#a94423');poly([[-7,-9],[-8,-17],[-4,-21],[-2,-15],[1,-27+(a.frame%2)*3],[4,-20],[5,-13],[8,-17],[8,-10],[4,-7]],'#ef8b30');poly([[-4,-9],[-5,-15],[-1,-13],[1,-21+(a.frame%2)*2],[4,-14],[4,-9]],'#ffd36b');rect(-1,-12,3,4,'#fff0ad');
for(const q of a.particles){g.globalAlpha=q.alpha;rect(q.x,q.y,q.size,q.size,q.smoke?'#a5a397':'#ffbd55');}g.globalAlpha=1;
}finally{g.restore();}return true;}
const FRAME_MS=120,FRAME_COUNT=8;
const sheet=typeof root.Image==='function'?new root.Image():null;
if(sheet)sheet.src='/assets/campfire-animation.png?v=1';
function animationFrame(now,x,y,reduced=false){const t=reduced?0:Math.max(0,now)+(x*71+y*109)%960;return Math.floor(t/FRAME_MS)%FRAME_COUNT;}
// Fixed crops measured from the approved 1774x887 sheet. Keep the ground anchor identical in every frame.
function frameRect(i){return {x:[26,470,913,1357][i%4],y:i<4?30:474,w:392,h:356};}
const sprite=typeof root.Image==='function'?new root.Image():null;
if(sprite)sprite.src='/assets/campfire-2p5d.webp?v=1';
function draw(g,cx,fy,cell,now,x,y,reduced=false,rotation=0){
 if(sheet?.complete&&sheet.naturalWidth===1774&&sheet.naturalHeight===887){
  const f=frameRect(animationFrame(now,x,y,reduced)),w=cell*.92,h=w*f.h/f.w;
  g.save();try{g.translate(Math.round(cx),Math.round(fy));g.imageSmoothingEnabled=true;if(rotation%2)g.scale(-1,1);g.drawImage(sheet,f.x,f.y,f.w,f.h,Math.round(-w/2),Math.round(-h),Math.round(w),Math.round(h));}finally{g.restore();}return true;
 }
 if(!sprite?.complete||!sprite.naturalWidth||!sprite.naturalHeight)return drawFallback(g,cx,fy,cell,now,x,y,reduced,rotation);
 const w=cell*.92,h=w*sprite.naturalHeight/sprite.naturalWidth;
 g.save();try{
  const alpha=g.globalAlpha;
  g.translate(Math.round(cx),Math.round(fy));
  // Anchor the stone ring at the foot of the tile. Mirror the symmetrical fire on alternating rotations.
  g.imageSmoothingEnabled=true;
  if(rotation%2)g.scale(-1,1);
  g.drawImage(sprite,Math.round(-w/2),Math.round(-h),Math.round(w),Math.round(h));
  if(!reduced){const a=sample(now,x,y,false),s=cell/48;
   for(const q of a.particles.slice(0,3)){g.globalAlpha=alpha*q.alpha*.8;g.fillStyle=q.smoke?'#9f8c7b':'#ffbf57';g.fillRect(Math.round(q.x*s*.55),Math.round((-h/s+12+q.y*.40)*s),Math.max(1,Math.round(s)),Math.max(1,Math.round(s)));}
  }
 }finally{g.restore();}return true;
}
const api={sample,draw,animationFrame,frameRect};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaFireVisual=api;
})(typeof window==='undefined'?globalThis:window);
