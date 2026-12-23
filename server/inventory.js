// Private, in-memory inventory model. Not a second authoritative TFS inventory.
export function createInventory(catalog,{bagSlots=20,depotSlots=100,capacity=40000,gold=0}={}){
  const copy=x=>JSON.parse(JSON.stringify(x));
  const integer=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  const valid=(ok,msg)=>{if(!ok)throw Error(msg);};
  const key=x=>typeof x==="string"&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
  const sum=(a,b)=>{const n=a+b;valid(integer(n),"quantity overflow");return n;};
  valid(integer(bagSlots,1,1000)&&integer(depotSlots,1,10000)&&integer(capacity,1)&&integer(gold),"invalid limits");
  valid(Array.isArray(catalog),"invalid catalog");
  const definitions=new Map();
  for(const item of copy(catalog)){
    valid(key(item.id)&&!definitions.has(item.id)&&integer(item.stack,1,10000)&&integer(item.weight,0)&&
      (item.slot===null||key(item.slot))&&(item.sell===null||integer(item.sell))&&integer(item.minLevel,1)&&Array.isArray(item.vocations)&&item.vocations.every(key),"invalid item");
    valid(item.slot===null||item.stack===1,"equipment cannot stack");
    valid(item.buy===undefined||item.buy===null||integer(item.buy,1),"invalid purchase price");
    valid(item.buy==null||item.sell===null||item.sell<=item.buy,"invalid price spread");
    definitions.set(item.id,item);
  }
  let s={bag:[],depot:[],equipment:[],gold,nextId:1,lastDispatch:null,policies:[]};
  const ledger=new Map();
  const definition=id=>{const d=definitions.get(id);valid(d,"unknown item");return d;};
  function weight(draft){return [...draft.bag,...draft.equipment].reduce((n,x)=>sum(n,definition(x.item).weight*x.quantity),0);}
  function check(draft){
    valid(draft.bag.length<=bagSlots&&draft.depot.length<=depotSlots&&weight(draft)<=capacity,"storage full");
    valid(integer(draft.gold),"invalid gold");
  }
  function add(draft,where,item,quantity){
    const d=definition(item),list=draft[where],limit=where==="bag"?bagSlots:depotSlots;
    let left=quantity;
    for(const x of list){
      if(x.item!==item||d.stack===1)continue;
      const n=Math.min(left,d.stack-x.quantity);x.quantity+=n;left-=n;if(!left)break;
    }
    while(left&&list.length<limit){
      const n=Math.min(left,d.stack);
      list.push({id:"i"+draft.nextId++,item,quantity:n});
      left-=n;
    }
    return left;
  }
  function remove(list,id,qty){
    const index=list.findIndex(x=>x.id===id);
    valid(index>=0&&integer(qty,1,list[index].quantity),"item or quantity unavailable");
    const item=list[index],moved={...item,quantity:qty};
    item.quantity-=qty;
    if(item.quantity===0)list.splice(index,1);
    return moved;
  }
  function move(draft,from,to,id,qty){
    const original=draft[from].find(x=>x.id===id);
    valid(original&&integer(qty,1,original.quantity),"item unavailable");
    const d=definition(original.item);
    if(qty===original.quantity&&d.stack===1){
      draft[to].push(remove(draft[from],id,qty));
    }else{
      const x=remove(draft[from],id,qty);
      valid(add(draft,to,x.item,x.quantity)===0,"destination full");
    }
    check(draft);
  }
  function snapshot(){return {...copy(s),capacity,weight:weight(s),bagSlots,depotSlots};}
  function execute(id,op,ctx={}){
    valid(key(id)&&op&&typeof op.type==="string","invalid command");
    // All operations are private server calls. Context is never supplied by a browser.
    const signature=JSON.stringify(Object.keys(op).sort().map(k=>[k,op[k]]));
    if(ledger.has(id)){const old=ledger.get(id);valid(old.signature===signature,"conflicting command id");return copy(old.result);}
    const d=copy(s);let result;
    switch(op.type){
      case "policy":{
        definition(op.item);
        valid(["none","sell","depot","guild"].includes(op.destination)&&typeof op.collect==="boolean","invalid policy");
        d.policies=d.policies.filter(x=>x.item!==op.item);
        d.policies.push({item:op.item,destination:op.destination,collect:op.collect});
        result={saved:true};break;
      }
      case "loot":{
        // An immutable, eligible reward event, not a client request.
        valid(ctx.phase==="hunt"&&typeof ctx.rewardsAllowed==="boolean"&&integer(op.quantity,1,1000000),"invalid loot event");
        const def=definition(op.item),policy=d.policies.find(x=>x.item===op.item);
        if(!ctx.rewardsAllowed||policy?.collect===false){result={collected:0,unclaimed:op.quantity};break;}
        const n=def.weight===0?op.quantity:Math.min(op.quantity,Math.floor((capacity-weight(d))/def.weight));
        const left=add(d,"bag",op.item,n);
        result={collected:n-left,unclaimed:op.quantity-n+left};break;
      }
      case "transfer":{
        valid(ctx.phase==="city"&&["bag","depot"].includes(op.from)&&["bag","depot"].includes(op.to)&&op.from!==op.to,"depot access denied");
        move(d,op.from,op.to,op.id,op.quantity);
        result={moved:op.quantity};break;
      }
      case "equip":{
        valid(ctx.phase==="city"||ctx.phase==="hunt","cannot equip");
        const item=d.bag.find(x=>x.id===op.id);
        valid(item,"item unavailable");
        const def=definition(item.item);
        valid(def.slot&&integer(ctx.level,1)&&ctx.level>=def.minLevel&&(!def.vocations.length||def.vocations.includes(ctx.vocation)),"equipment requirements");
        const old=d.equipment.findIndex(x=>definition(x.item).slot===def.slot);
        const equipped=remove(d.bag,item.id,1);
        if(old>=0)d.bag.push(d.equipment.splice(old,1)[0]);
        d.equipment.push(equipped);
        result={equipped:equipped.id};break;
      }
      case "unequip":{
        valid(ctx.phase==="city"||ctx.phase==="hunt","cannot unequip");
        d.bag.push(remove(d.equipment,op.id,1));
        result={unequipped:op.id};break;
      }
      case "buy":{
        valid(ctx.phase==="city"&&ctx.merchantAccess===true&&integer(op.quantity,1,1000),"merchant unavailable");
        const def=definition(op.item);
        valid(def.buy!=null,"item not sold");
        valid(op.unitPrice===def.buy,"price changed");
        const total=def.buy*op.quantity;
        valid(integer(total)&&d.gold>=total,"insufficient gold");
        valid(add(d,"bag",op.item,op.quantity)===0,"not enough space");
        d.gold-=total;
        result={item:op.item,quantity:op.quantity,unitPrice:def.buy,total,gold:d.gold};
        break;
      }
      case "sell":{
        valid(ctx.phase==="city"&&ctx.merchantAccess===true&&integer(op.quantity,1,1000),"merchant unavailable");
        const item=d.bag.find(x=>x.id===op.id);
        valid(item&&op.quantity<=item.quantity,"item unavailable");
        const def=definition(item.item);
        valid(def.sell!==null&&op.unitPrice===def.sell,"not sellable or price changed");
        const total=def.sell*op.quantity;
        valid(integer(total),"sale overflow");
        d.gold=sum(d.gold,total);
        remove(d.bag,item.id,op.quantity);
        result={item:item.item,quantity:op.quantity,unitPrice:def.sell,total,gold:d.gold};
        break;
      }
      case "dispatch":{
        valid(ctx.phase==="hunt"&&typeof ctx.premium==="boolean"&&integer(ctx.now),"dispatch not available");
        const cooldown=ctx.premium?1800000:3600000;
        valid(d.lastDispatch===null||ctx.now>=d.lastDispatch&&ctx.now-d.lastDispatch>=cooldown,"dispatch cooldown");
        const moved=[],skipped=[];
        for(const original of [...d.bag]){
          const dest=d.policies.find(x=>x.item===original.item)?.destination||"none";
          if(dest==="none")continue;
          const def=definition(original.item);
          if(dest==="guild"){skipped.push({id:original.id,reason:"guild_not_connected"});continue;}
          if(dest==="sell"){
            if(def.sell===null){skipped.push({id:original.id,reason:"not_sellable"});continue;}
            const amount=def.sell*original.quantity;
            valid(integer(amount),"sale overflow");
            d.gold=sum(d.gold,amount);remove(d.bag,original.id,original.quantity);
            moved.push({item:original.item,quantity:original.quantity,destination:dest,gold:amount});
          }else{
            // Entire stack or nothing; other eligible stacks can still be dispatched.
            const trial=copy(d);
            try{move(trial,"bag","depot",original.id,original.quantity);}
            catch{skipped.push({id:original.id,reason:"depot_full"});continue;}
            Object.assign(d,trial);
            moved.push({item:original.item,quantity:original.quantity,destination:dest,gold:0});
          }
        }
        if(moved.length)d.lastDispatch=ctx.now;
        result={moved,skipped,nextDispatchAt:d.lastDispatch===null?null:d.lastDispatch+cooldown};break;
      }
      default:throw Error("unknown operation");
    }
    check(d);s=d;ledger.set(id,{signature,result:copy(result)});return copy(result);
  }
  function merchantCatalog(){
    return [...definitions.values()].filter(d=>d.buy!=null||d.sell!==null).map(d=>({id:d.id,buy:d.buy??null,sell:d.sell,quantity:s.bag.filter(x=>x.item===d.id).reduce((n,x)=>sum(n,x.quantity),0)}));
  }
  return Object.freeze({snapshot,execute,merchantCatalog});
}
