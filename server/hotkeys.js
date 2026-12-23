// Server-side hotkey selection, isolated from the engine until an adapter is implemented.
export function createHotkeyEngine(catalog, slots, {now=0}={}) {
  const copy=x=>JSON.parse(JSON.stringify(x));
  const int=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
  const require=(v,msg)=>{if(!v)throw Error(msg);};
  const fields=new Set(["self.hp","self.mana","self.trapped","self.paralyzed","self.magicShield","target.hp","area.count"]);
  const operators={"<":(a,b)=>a<b,"<=":(a,b)=>a<=b,"=":(a,b)=>a===b,">=":(a,b)=>a>=b,">":(a,b)=>a>b};
  const boolFields=new Set(["self.trapped","self.paralyzed","self.magicShield"]);
  require(int(now),"invalid clock");
  require(Array.isArray(catalog)&&catalog.length<=256,"invalid catalog");
  const actions=new Map();
  for(const a of copy(catalog)){
    require(typeof a.id==="string"&&a.id.length>0&&!actions.has(a.id),"duplicate action");
    require(["magic","rune","item","attack"].includes(a.kind)&&["self","target","area"].includes(a.target),"invalid action kind or target");
    require(int(a.minLevel,1)&&int(a.minMagicLevel)&&Array.isArray(a.vocations)&&a.vocations.every(v=>typeof v==="string"),"invalid requirements");
    require(int(a.mana)&&int(a.gold)&&int(a.cooldownMs,1)&&int(a.groupCooldownMs)&&typeof a.group==="string","invalid costs or cooldown");
    require(int(a.range,0,20)&&(!a.itemId||typeof a.itemId==="string"),"invalid range or item");
    actions.set(a.id,a);
  }
  require(Array.isArray(slots)&&slots.length<=16,"invalid slots");
  const used=new Set(),bar=copy(slots);
  for(const s of bar){
    require(int(s.slot,1,16)&&!used.has(s.slot)&&actions.has(s.actionId)&&typeof s.enabled==="boolean"&&int(s.priority,0,100),"invalid slot");
    used.add(s.slot);
    require(Array.isArray(s.ignore)&&s.ignore.length<=100&&s.ignore.every(x=>typeof x==="string"&&x.length>0),"invalid ignore list");
    require(Array.isArray(s.conditions)&&s.conditions.length<=12,"invalid conditions");
    for(const c of s.conditions){
      require(fields.has(c.field)&&Object.prototype.hasOwnProperty.call(operators,c.op),"invalid condition");
      if(boolFields.has(c.field))require(c.op==="="&&c.unit==="boolean"&&typeof c.value==="boolean","invalid boolean");
      else if(c.field==="area.count")require(c.unit==="number"&&int(c.value,0,1000),"invalid count");
      else require(["number","percent"].includes(c.unit)&&int(c.value,0,c.unit==="percent"?100:Number.MAX_SAFE_INTEGER),"invalid threshold");
    }
  }
  bar.sort((a,b)=>a.priority-b.priority||a.slot-b.slot);
  let lastTime=now,sequence=0,pending=null,retryUntil=0;
  const actionUntil=new Map(),groupUntil=new Map();
  function clock(t){require(int(t,lastTime)&&t<=Number.MAX_SAFE_INTEGER-86400000,"nonmonotonic clock");lastTime=t;}
  function resource(value,max){return int(value)&&int(max,1)&&value<=max;}
  function validateState(state){
    require(state&&typeof state.active==="boolean"&&resource(state.hp,state.maxHp)&&resource(state.mana,state.maxMana)&&int(state.level,1)&&int(state.magicLevel)&&int(state.gold)&&typeof state.vocation==="string","invalid player state");
    require(state.inventory&&typeof state.inventory==="object"&&!Array.isArray(state.inventory)&&Object.values(state.inventory).every(x=>int(x)),"invalid inventory");
    require(["trapped","paralyzed","magicShield"].every(k=>typeof state[k]==="boolean"),"invalid status");
    require(Array.isArray(state.enemies)&&state.enemies.length<=1000,"invalid enemy list");
    const ids=new Set();
    for(const e of state.enemies){
      require(typeof e.id==="string"&&e.id.length>0&&!ids.has(e.id)&&typeof e.species==="string"&&resource(e.hp,e.maxHp)&&int(e.distance,0,1000)&&typeof e.visible==="boolean"&&typeof e.attackable==="boolean","invalid enemy");
      ids.add(e.id);
    }
  }
  function condition(c,state,target,count){
    let v,max;
    switch(c.field){
      case "self.hp":v=state.hp;max=state.maxHp;break;
      case "self.mana":v=state.mana;max=state.maxMana;break;
      case "target.hp":if(!target)return false;v=target.hp;max=target.maxHp;break;
      case "area.count":v=count;break;
      default:v=state[c.field.slice(5)];
    }
    if(c.unit==="percent")v=v/max*100;
    return operators[c.op](v,c.value);
  }
  function choose(state,t){
    clock(t);
    validateState(state);
    if(pending||t<retryUntil||!state.active||state.hp===0)return null;
    for(const slot of bar){
      if(!slot.enabled)continue;
      const a=actions.get(slot.actionId);
      if(t<(actionUntil.get(a.id)||0)||t<(groupUntil.get(a.group)||0))continue;
      if(state.level<a.minLevel||state.magicLevel<a.minMagicLevel||(a.vocations.length&&!a.vocations.includes(state.vocation)))continue;
      if(state.mana<a.mana||state.gold<a.gold||(a.itemId&&(!Object.prototype.hasOwnProperty.call(state.inventory,a.itemId)||state.inventory[a.itemId]<1)))continue;
      const targets=state.enemies.filter(e=>e.hp>0&&e.visible&&e.attackable&&e.distance<=a.range&&!slot.ignore.includes(e.species)).sort((x,y)=>x.distance-y.distance||(x.id<y.id?-1:x.id>y.id?1:0));
      const current=targets.find(e=>e.id===state.targetId)||targets[0]||null;
      if(a.target!=="self"&&!current)continue;
      if(!slot.conditions.every(c=>condition(c,state,current,targets.length)))continue;
      const command={id:++sequence,slot:slot.slot,actionId:a.id,targetId:a.target==="self"?null:current.id,eligibleTargetIds:a.target==="area"?targets.map(e=>e.id):[]};
      pending={command,action:a};
      return copy(command);
    }
    return null;
  }
  function settle(id,accepted,t){
    clock(t);
    require(pending&&id===pending.command.id&&typeof accepted==="boolean","invalid action acknowledgement");
    const a=pending.action;
    pending=null;
    if(accepted){actionUntil.set(a.id,t+a.cooldownMs);groupUntil.set(a.group,Math.max(groupUntil.get(a.group)||0,t+a.groupCooldownMs));}
    else retryUntil=t+250;
  }
  function snapshot(){return {pending:pending?copy(pending.command):null,actionUntil:Object.fromEntries(actionUntil),groupUntil:Object.fromEntries(groupUntil),retryUntil};}
  return Object.freeze({choose,settle,snapshot});
}
