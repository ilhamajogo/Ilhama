'use strict';
const defaults=Object.freeze({body:'male',skin:'original',hairColor:'original',hairStyle:'original'});
const allowed={body:['male','female'],skin:['original','light','warm','medium','brown','deep'],hairColor:['original','black','brown','blond','red','gray'],hairStyle:['original','very_short','short','medium','spiky','long','bald']};
function validate(value){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!Object.hasOwn(allowed,k)))return null;const v={...defaults,...value};return Object.keys(allowed).every(k=>allowed[k].includes(v[k]))?v:null;}
// Creation accepts all cosmetic fields. Subsequent changes are limited to hair.
function update(current,patch){
 const old=validate(current);if(!old||!patch||typeof patch!=='object'||Array.isArray(patch))return null;
 if(Object.keys(patch).some(k=>!['body','skin','hairColor','hairStyle'].includes(k)))return null;
 // Older clients may still send the full object, but cannot change identity.
 if((Object.hasOwn(patch,'body')&&patch.body!==old.body)||(Object.hasOwn(patch,'skin')&&patch.skin!==old.skin))return null;
 return validate({...old,...patch,body:old.body,skin:old.skin});
}
module.exports={validate,update,defaults};
