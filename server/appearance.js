'use strict';
const defaults=Object.freeze({body:'male',skin:'original',hairColor:'original',hairStyle:'original'});
const allowed={body:['male','female'],skin:['original','light','warm','medium','brown','deep'],hairColor:['original','black','brown','blond','red','gray'],hairStyle:['original']};
function validate(value){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!Object.hasOwn(allowed,k)))return null;const v={...defaults,...value};return Object.keys(allowed).every(k=>allowed[k].includes(v[k]))?v:null;}
module.exports={validate,defaults};
