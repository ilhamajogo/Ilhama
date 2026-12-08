'use strict';
const spec=require('./catalog.json');
function validateAppearance(value,previous=spec.defaults){
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const keys=['body','skin','hairColor','hairStyle'];
 if(Object.keys(value).some(k=>!keys.includes(k)))return null;
 const next={...previous,...value};
 for(const k of keys){if(typeof next[k]!=='string'||!spec[k].includes(next[k]))return null;}
 if(!spec.hairStyleReady.includes(next.hairStyle))return null;
 return Object.fromEntries(keys.map(k=>[k,next[k]]));
}
module.exports={validateAppearance,defaults:spec.defaults};
