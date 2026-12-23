// Internal laboratory controller: no I/O, public endpoint or live player mutations.
export function createAdventureController(layout,{premium=false,now=0}={}){
  if(typeof premium!=="boolean"||!Number.isSafeInteger(now)||now<0)throw Error("invalid initial state");
  const absolute=(a,p)=>({x:a.origin[0]+p[0],y:a.origin[1]+p[1],z:layout.world.z});
  const equal=(a,b)=>a&&b&&a.x===b.x&&a.y===b.y&&a.z===b.z;
  const town=absolute(layout.city,layout.city.temple);
  const hunts=new Map(layout.hunts.map(h=>[h.id,{entry:absolute(h,h.entry),route:h.route.map(p=>absolute(h,p))}]));
  for(const h of hunts.values())if(h.route.length<3||!equal(h.entry,h.route[0])||!equal(h.entry,h.route.at(-1)))throw Error("invalid route");
  let s={phase:"city",hunt:null,position:town,premium,connected:true,offlineSince:null,lastTime:now,pending:null,routeIndex:0,sequence:0,returnReason:null};
  const snapshot=()=>JSON.parse(JSON.stringify(s));
  function clock(t){if(!Number.isSafeInteger(t)||t<s.lastTime)throw Error("nonmonotonic time");s.lastTime=t;}
  function command(kind,to){if(s.pending)throw Error("pending command");s.pending={id:++s.sequence,kind,to:{...to}};}
  function finish(){s.phase=s.returnReason==="free_timeout"&&!s.connected?"disconnected":"city";s.hunt=null;s.routeIndex=0;s.returnReason=null;}
  function returning(reason){s.phase="returning";s.returnReason=reason;if(!s.pending){if(equal(s.position,town))finish();else command("transfer",town);}}
  function timeout(){if(!s.premium&&!s.connected&&s.offlineSince!==null&&s.lastTime-s.offlineSince>=900000){
    if(s.phase==="city"||s.phase==="preparing"){s.phase="disconnected";s.hunt=null;}
    else if(s.phase==="traveling"||s.phase==="hunting")returning("free_timeout");
    else if(s.phase==="returning")s.returnReason="free_timeout";
  }}
  function prepare(id,t){clock(t);timeout();if(!s.connected||s.phase!=="city"||!hunts.has(id))throw Error("cannot prepare");s.hunt=id;s.phase="preparing";return snapshot();}
  function start(t){clock(t);timeout();if(!s.connected||s.phase!=="preparing")throw Error("cannot start");s.phase="traveling";command("transfer",hunts.get(s.hunt).entry);return snapshot();}
  function stop(t){clock(t);timeout();if(s.phase==="preparing"){s.phase="city";s.hunt=null;}else if(s.phase==="traveling"||s.phase==="hunting")returning("manual");return snapshot();}
  function disconnect(t){clock(t);if(s.connected){s.connected=false;s.offlineSince=t;}timeout();return snapshot();}
  function reconnect(t){clock(t);timeout();s.connected=true;s.offlineSince=null;if(s.phase==="disconnected")s.phase="city";return snapshot();}
  function tick(t,{combatBusy=false}={}){clock(t);timeout();if(s.pending||s.phase!=="hunting"||combatBusy)return snapshot();
    const route=hunts.get(s.hunt).route;
    for(let i=0;i<route.length&&equal(s.position,route[s.routeIndex]);i++)s.routeIndex=(s.routeIndex+1)%route.length;
    const target=route[s.routeIndex],p=s.position;
    const next={x:p.x+Math.sign(target.x-p.x),y:p.y,z:p.z};
    if(next.x===p.x)next.y=p.y+Math.sign(target.y-p.y);
    if(!equal(next,p))command("walk",next);
    return snapshot();
  }
  function acknowledge(id,actualPosition,t){clock(t);timeout();if(!s.pending||s.pending.id!==id||!equal(actualPosition,s.pending.to))throw Error("invalid acknowledgement");
    s.position={...s.pending.to};s.pending=null;
    if(s.phase==="traveling"){s.phase="hunting";s.routeIndex=1;}
    else if(s.phase==="returning"){if(equal(s.position,town))finish();else command("transfer",town);}
    return snapshot();
  }
  function death(t){clock(t);if(!["hunting","traveling","returning"].includes(s.phase))throw Error("not in adventure");s.phase="dead";s.pending=null;s.hunt=null;s.returnReason=null;return snapshot();}
  return Object.freeze({snapshot,prepare,start,stop,disconnect,reconnect,tick,acknowledge,death});
}
