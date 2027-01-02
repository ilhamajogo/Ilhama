"use strict";
// Pure special-hunt mechanics, not yet wired into the live server.
// Source: soul_war.lua, mirror_image.lua, globalevent-ebb_and_flow_change_maps.lua.
const FORMS=Object.freeze(["Druid's Apparition","Knight's Apparition","Paladin's Apparition","Sorcerer's Apparition"]);
const VOCATIONS=Object.freeze({"druid":FORMS[0],"elder druid":FORMS[0],"knight":FORMS[1],"elite knight":FORMS[1],"paladin":FORMS[2],"royal paladin":FORMS[2],"sorcerer":FORMS[3],"master sorcerer":FORMS[3]});
function chooseMirrorForm(vocation,roll,alternativeRoll){const same=VOCATIONS[String(vocation).toLowerCase().trim()];if(!same||!Number.isFinite(roll)||roll<0||roll>=1||!Number.isFinite(alternativeRoll)||alternativeRoll<0||alternativeRoll>=1)return null;const other=FORMS.filter(n=>n!==same);return roll<0.7?same:other[Math.floor(alternativeRoll*other.length)];}
function ebbPhase(start,now,interval=120000){if(!Number.isSafeInteger(start)||!Number.isSafeInteger(now)||now<start||!Number.isSafeInteger(interval)||interval<=0)throw Error("Invalid flood clock");const elapsed=now-start,index=Math.floor(elapsed/interval);return {phase:index%2?"inundated":"empty",index,changesAt:start+(index+1)*interval,remainingMs:interval-elapsed%interval};}
function floodDestination(position,isBoatSpot,wait,rooms){if(position?.z!==9)return null;if(!isBoatSpot)return {...wait};if(!rooms.length)throw Error("No verified flood refuge");let nearest=null,best=Infinity;for(const r of rooms){const q=r.corner,d=(position.x-q.x)**2+(position.y-q.y)**2+(position.z-q.z)**2;if(d<best){best=d;nearest=r.destination;}}return {...nearest};}
module.exports={FORMS,VOCATIONS,chooseMirrorForm,ebbPhase,floodDestination};
