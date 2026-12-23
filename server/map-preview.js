// Camera and decorative map layer for local preview. No movement or collision authority.
export function cameraFor(area,position,width,height,zoom=1){
 if(![1,1.5,2].includes(zoom)||!Number.isFinite(width)||width<=0||!Number.isFinite(height)||height<=0)throw Error('invalid camera');
 const [w,h]=area.size,scale=Math.min(width/Math.min(w,16),height/Math.min(h,12))*zoom;
 const px=position.x-area.origin[0]+.5,py=position.y-area.origin[1]+.5;
 const vw=width/scale,vh=height/scale;
 const clamp=(v,max)=>Math.max(0,Math.min(max,v));
 const left=vw>=w?(w-vw)/2:clamp(px-vw/2,w-vw);
 const top=vh>=h?(h-vh)/2:clamp(py-vh/2,h-vh);
 return {scale,left,top,firstX:Math.max(0,Math.floor(left)),lastX:Math.min(w,Math.ceil(left+vw)),firstY:Math.max(0,Math.floor(top)),lastY:Math.min(h,Math.ceil(top+vh))};
}
export function tileNoise(x,y,seed=0){return ((Math.imul(x+71,73856093)^Math.imul(y+137,19349663)^Math.imul(seed+1,83492791))>>>0)%100;}
export function routeTile(area,x,y){
 if(!area.route){
  if(x>=23&&x<=25||y>=23&&y<=25)return true;
  return Object.values(area.services).some(([sx,sy])=>(Math.abs(x-sx)<=2&&Math.abs(y-sy)<=2)||(Math.abs(y-sy)<=1&&x>=Math.min(sx,24)&&x<=Math.max(sx,24)));
 }
 for(let i=1;i<area.route.length;i++){
  const [ax,ay]=area.route[i-1],[bx,by]=area.route[i];
  if(ax===bx&&Math.abs(x-ax)<=1&&y>=Math.min(ay,by)&&y<=Math.max(ay,by))return true;
  if(ay===by&&Math.abs(y-ay)<=1&&x>=Math.min(ax,bx)&&x<=Math.max(ax,bx))return true;
 }
 return false;
}
export function propAt(area,x,y){
 if(routeTile(area,x,y)||x<1||y<1||x>=area.size[0]-1||y>=area.size[1]-1)return null;
 if(!area.route&&Object.values(area.services).some(([sx,sy])=>Math.abs(x-sx)<=3&&Math.abs(y-sy)<=3))return null;
 const n=tileNoise(x,y,area.origin[0]);
 if(area.id==='floresta')return n<23?'tree':n<36?'grass':null;
 if(area.id==='cavernas')return n<25?'rock':n<30?'crystal':null;
 if(area.id==='ruinas')return n<15?'pillar':n<27?'rock':null;
 return n<10?'tree':n<15?'grass':null;
}

export function motionBetween(previous,next,start){
 const adjacent=previous&&previous.area===next.area&&Math.abs(previous.x-next.x)+Math.abs(previous.y-next.y)===1;
 return {from:adjacent?previous:next,to:next,start,duration:adjacent?240:0};
}
export function motionAt(m,time){
 const fraction=m.duration?Math.max(0,Math.min(1,(time-m.start)/m.duration)):1;
 return {x:m.from.x+(m.to.x-m.from.x)*fraction,y:m.from.y+(m.to.y-m.from.y)*fraction,moving:fraction<1};
}
