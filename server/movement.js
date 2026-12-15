'use strict';const G=require('./world'),{steer}=require('./local-steering');const INTENT_TTL=450,TICK_MS=40;
function clear(p){p.moveIntent=null;}
function set(p,dir,now=Date.now()){if(dir===null){clear(p);return true;}if(!G.directionValid(dir))return false;p.moveIntent={dir,expires:now+INTENT_TTL};return true;}
function active(p,now=Date.now()){if(!p.moveIntent||p.moveIntent.expires<=now){clear(p);return false;}return true;}
function tick(w,p,now=Date.now()){if(!active(p,now)||(p.pendingAction&&p.pendingAction.kind!=='attack')||p.hp<=0||now<(p.nextMoveAt||0))return false;const t=steer(p,p.moveIntent.dir,(a,b)=>G.canStep(w,a,b));return !!t&&G.movePlayer(w,p,t,now);}
module.exports={INTENT_TTL,TICK_MS,clear,set,active,tick,steer};