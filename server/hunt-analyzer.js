// Internal session ledger; input events must originate from the trusted game server.
export function createHuntAnalyzer({startMs=0}={}){
  const safe=n=>Number.isSafeInteger(n)&&n>=0;
  const valid=(v,m)=>{if(!v)throw Error(m)};
  valid(safe(startMs),"invalid session start");
  let time=startMs,end=null;
  const ledger=new Map(),monsters=new Map(),items=new Map(),supplies=new Map(),received=new Map(),dealt=new Map();
  let xp=0,raw=0,rawKnown=true,kills=0,gold=0,lootValue=0,costs=0,valuationsKnown=true;
  const add=(a,b)=>{const n=a+b;valid(safe(n),"counter overflow");return n;};
  const key=x=>typeof x==="string"&&x.length>0&&x.length<=100;
  function record(e){
    valid(e&&key(e.id)&&safe(e.at)&&key(e.type),"invalid event");
    const previous=ledger.get(e.id);
    // Validate canonical payload for duplicates without depending on key order.
    const signature=JSON.stringify(Object.keys(e).sort().map(k=>[k,e[k]]));
    if(previous!==undefined){valid(previous===signature,"conflicting event id");return false;}
    valid(end===null&&e.at>=time,"closed session or out-of-order event");
    switch(e.type){
      case "kill":{
        valid(key(e.species)&&safe(e.xp)&&(e.rawXp===null||safe(e.rawXp)),"invalid kill");
        const nextXp=add(xp,e.xp),nextRaw=e.rawXp===null?raw:add(raw,e.rawXp),nextKills=add(kills,1),count=add(monsters.get(e.species)||0,1);
        xp=nextXp;raw=nextRaw;rawKnown=rawKnown&&e.rawXp!==null;kills=nextKills;monsters.set(e.species,count);break;
      }
      case "gold":valid(safe(e.amount),"invalid gold");gold=add(gold,e.amount);break;
      case "loot":{
        valid(key(e.item)&&safe(e.quantity)&&e.quantity>0&&(e.unitValue===null||safe(e.unitValue)),"invalid loot");
        const prev=items.get(e.item)||{quantity:0,estimatedValue:0,complete:true};
        const value=e.unitValue===null?0:e.quantity*e.unitValue;
        valid(safe(value),"invalid loot value");
        const next={quantity:add(prev.quantity,e.quantity),estimatedValue:add(prev.estimatedValue,value),complete:prev.complete&&e.unitValue!==null};
        lootValue=add(lootValue,value);valuationsKnown=valuationsKnown&&e.unitValue!==null;items.set(e.item,next);break;
      }
      case "expense":{
        valid(key(e.item)&&safe(e.quantity)&&e.quantity>0&&safe(e.gold),"invalid expense");
        const prev=supplies.get(e.item)||{quantity:0,gold:0};
        const next={quantity:add(prev.quantity,e.quantity),gold:add(prev.gold,e.gold)};
        costs=add(costs,e.gold);supplies.set(e.item,next);break;
      }
      case "damage":{
        valid(["received","dealt"].includes(e.direction)&&key(e.source)&&safe(e.amount),"invalid damage");
        const map=e.direction==="received"?received:dealt;
        map.set(e.source,add(map.get(e.source)||0,e.amount));break;
      }
      default:throw Error("unknown event");
    }
    ledger.set(e.id,signature);time=e.at;return true;
  }
  function snapshot(now=time,{xpToNext=null}={}){
    valid(safe(now)&&now>=time&&(xpToNext===null||safe(xpToNext)),"invalid report time");
    const durationMs=(end??now)-startMs;
    const net=gold+lootValue-costs;
    const rate=n=>durationMs>=60000?Math.round(n*3600000/durationMs):null;
    const xpPerHour=rate(xp);
    return {durationMs,closed:end!==null,kills,xp,rawXp:rawKnown?raw:null,gold,estimatedLootValue:lootValue,valuationComplete:valuationsKnown,costs,estimatedNet:net,xpPerHour,rawXpPerHour:rawKnown?rate(raw):null,estimatedNetPerHour:valuationsKnown?rate(net):null,
      nextLevelMs:xpToNext!==null&&xpPerHour>0?Math.ceil(xpToNext*3600000/xpPerHour):null,
      monsters:Object.fromEntries(monsters),items:Object.fromEntries(items),supplies:Object.fromEntries(supplies),damageReceived:Object.fromEntries(received),damageDealt:Object.fromEntries(dealt)};
  }
  function finish(at){valid(safe(at)&&at>=time,"invalid end");if(end!==null){valid(end===at,"already closed");return snapshot(at);}end=at;time=at;return snapshot(at);}
  return Object.freeze({record,snapshot,finish});
}
