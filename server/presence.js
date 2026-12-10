'use strict';
const IDLE_MS=10*60*1000;
function present(p,now=Date.now()){return !!p&&(!!p.socket||(Number(p.detachedUntil)||0)>now);}
function attach(p,socket,now=Date.now()){p.socket=socket;p.detachedUntil=0;p.lastActivity=now;p.lastSeen=now;}
function touch(p,now=Date.now()){if(p.socket)p.lastActivity=now;}
function detach(p,now=Date.now(),keep=true){p.socket=null;p.lastSeen=now;p.detachedUntil=keep?now+IDLE_MS:0;}
function due(p,now=Date.now()){if(p.socket)return now-(p.lastActivity??now)>=IDLE_MS;return p.detachedUntil>0&&now>=p.detachedUntil;}
function canEvict(p,now,loading=false){return !loading&&!p.saving&&!p.changingLook&&!present(p,now)&&now-p.lastSeen>300000;}
module.exports={IDLE_MS,present,attach,touch,detach,due,canEvict};