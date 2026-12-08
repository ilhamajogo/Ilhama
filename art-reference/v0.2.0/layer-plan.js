'use strict';
(function(root){
const directions=['down','up','left','right'],actions={idle:2,walk:4,collect:3,use:3,react:2},slots=['head','shirt','pants','gloves','boots','main','back','off','ammo','accessory'],previewSlots=['head','shirt','pants','gloves','boots','main'];
function plan(look,gear,action,dir,frame){
 if(!['male','female'].includes(look?.body)||!Object.hasOwn(actions,action)||!directions.includes(dir)||!Number.isInteger(frame)||frame<0||frame>=actions[action])throw Error('Quadro inválido');
 const key=look.body+'/'+action+'/'+dir+'.png',layers=[];
 if(!gear?.head&&['long','tied'].includes(look.style))layers.push({kind:'hair-extension',path:'hair/candidate/'+look.style+'/'+key});
 layers.push({kind:'base',path:'characters/sprites/'+key,mask:'characters/masks-candidate/'+key});
 for(const slot of ['pants','boots','shirt','gloves','head'])if(gear?.[slot])layers.push({kind:slot,path:'equipment/candidate/'+slot+'/'+key});
 if(gear?.main)layers.push({kind:'tool-preview',path:'equipment/icons/main.png',static:true});
 return {frame:[96,128],pivot:[48,123],sourceX:frame*96,layers};
}
function animalPlan(id,dir,walking,step){if(!['deer','young_wolf','boar','crab'].includes(id)||!directions.includes(dir)||!Number.isInteger(step)||step<0)throw Error('Fauna inválida');return {path:'animals/sprites/'+id+'/'+dir+'.png',frame:[128,128],pivot:[64,122],sourceX:(walking?1+step%4:0)*128};}
const api={plan,animalPlan,slots,previewSlots};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaV020Plan=api;
})(typeof window==='undefined'?globalThis:window);
