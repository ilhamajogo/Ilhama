// Server-side stamina clock, not yet bound to TFS or persistent sessions.
export function createStamina({remainingMs=43200000,now=0,mode="idle",trainingRate=null}={}){
  const max=43200000, modes=new Set(["idle","hunt","training","offline"]);
  const integer=n=>Number.isSafeInteger(n)&&n>=0;
  if(!integer(now)||!integer(remainingMs)||remainingMs>max||!modes.has(mode))throw Error("invalid stamina state");
  if(trainingRate!==null&&(!integer(trainingRate)||trainingRate===0||trainingRate>100))throw Error("invalid provisional training rate");
  if(mode==="training"&&trainingRate===null)throw Error("training rate not configured");
  let remaining=remainingMs,last=now,current=mode;
  function snapshot(){return {remainingMs:remaining,maxMs:max,mode:current,updatedAt:last,rewardsAllowed:current==="hunt"&&remaining>0};}
  function advance(t){
    if(!integer(t)||t<last)throw Error("nonmonotonic stamina clock");
    const elapsed=t-last;
    if(current==="hunt")remaining=Math.max(0,remaining-elapsed);
    else if(current==="offline")remaining+=Math.min(max-remaining,elapsed);
    else if(current==="training")remaining+=Math.min(max-remaining,Math.min(elapsed,max)*trainingRate);
    last=t;return snapshot();
  }
  function transition(next,t){
    if(!modes.has(next)||(next==="training"&&trainingRate===null))throw Error("invalid or unconfigured mode");
    advance(t);current=next;return snapshot();
  }
  function rewardEligibility(t){advance(t);return {xp:current==="hunt"&&remaining>0,loot:current==="hunt"&&remaining>0};}
  return Object.freeze({snapshot,advance,transition,rewardEligibility});
}
