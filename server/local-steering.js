'use strict';
// Local joystick obstacle avoidance. Does not alter click-to-walk paths.
function steer(start,dir,canStep){
 const vectors={up:[0,-1],upRight:[1,-1],right:[1,0],downRight:[1,1],down:[0,1],downLeft:[-1,1],left:[-1,0],upLeft:[-1,-1]};
 const v=vectors[dir];if(!v||!start||typeof canStep!=='function')return null;
 const [dx,dy]=v,goal={x:start.x+dx,y:start.y+dy};
 if(canStep(start,goal))return goal;
 // Short, collision-safe search. Never step backwards against the input.
 // A lateral step is allowed only when the search proves a forward exit.
 const steps=Object.values(vectors).filter(([x,y])=>x*dx+y*dy>=0).sort((a,b)=>(b[0]*dx+b[1]*dy)-(a[0]*dx+a[1]*dy)||Math.abs(a[0]*dy-a[1]*dx)-Math.abs(b[0]*dy-b[1]*dx));
 const queue=[{p:{x:start.x,y:start.y},first:null,depth:0,cost:0}],seen=new Map([[start.x+','+start.y,0]]);
 let best=null;
 while(queue.length){
  const n=queue.shift();
  if(n.depth>=4)continue;
  for(const [sx,sy] of steps){
   const q={x:n.p.x+sx,y:n.p.y+sy},rx=q.x-start.x,ry=q.y-start.y,progress=rx*dx+ry*dy,lateral=Math.abs(rx*dy-ry*dx);
   if(lateral>2*(Math.abs(dx)+Math.abs(dy))||!canStep(n.p,q))continue;
   const depth=n.depth+1,cost=n.cost+(sx&&sy?425:300),key=q.x+','+q.y;
   if((seen.get(key)??Infinity)<=cost)continue;
   seen.set(key,cost);
   const first=n.first||q;
   if(progress>0){
    // Prefer quick forward progress and a small sideways deviation.
    const score=cost+lateral*100-progress*45;
    if(!best||score<best.score)best={first,score};
   }
   if(depth<4)queue.push({p:q,first,depth,cost});
  }
 }
 return best?.first||null;
}
module.exports={steer};
