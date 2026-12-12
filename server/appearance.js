'use strict';
const defaults=Object.freeze({body:'male',skin:'original',hairColor:'original',hairStyle:'original'});
const allowed={body:['male','female'],skin:['original','light','warm','medium','brown','deep'],hairColor:['original','black','brown','blond','red','gray'],hairStyle:['original','very_short','short','medium','spiky','long','bald']};
function validate(value){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!Object.hasOwn(allowed,k)))return null;const v={...defaults,...value};return Object.keys(allowed).every(k=>allowed[k].includes(v[k]))?v:null;}
// Creation is the only moment when body, skin and hair can be chosen.
function update(current,patch){
 const old=validate(current);if(!old||!patch||typeof patch!=='object'||Array.isArray(patch))return null;
 if(Object.keys(patch).some(k=>!Object.hasOwn(allowed,k)||patch[k]!==old[k]))return null;
 return old;
}
module.exports={validate,update,defaults};
