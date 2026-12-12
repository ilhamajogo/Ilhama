/* Shared cosmetic catalogue. Add only complete, approved artwork.
 Set entries: {slot:'set',name,icon,hideHair,atlas:{male:{front,behind?},female:{front,behind?}}}.
 Each atlas: transparent 576 x 1024, 3 pose columns, 4 direction rows.
 Weapon entries: {slot:'weapon',name,icon,held:{realItemId:assetUrl}}.
 Held textures must match the real item's attachment dimensions and grip.
 All entries are independent of actual gear and grant no stats. */
(function(root){'use strict';
const catalog=Object.freeze({});
const slots=Object.freeze(['set','weapon']);
function entry(id,cat=catalog){return typeof id==='string'&&Object.hasOwn(cat,id)?cat[id]:null;}
function active(owned,chosen,cat=catalog){const out={set:null,weapon:null};for(const slot of slots){const id=chosen?.[slot];if(Array.isArray(owned)&&owned.includes(id)&&entry(id,cat)?.slot===slot)out[slot]=id;}return out;}
const api={catalog,slots,entry,active};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaVisuals=api;
})(typeof window==='undefined'?globalThis:window);
