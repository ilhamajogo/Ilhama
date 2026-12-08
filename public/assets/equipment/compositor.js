/* Ilhama: contrato de composição visual; não altera inventário nem gameplay. */
(function(root){
'use strict';
const dirs=['down','up','left','right'], bodies=['male','female'];
const order={
 down:['back','pants','boots','shirt','body','head','gloves','ammo','left_hand','right_hand'],
 up:['left_hand','right_hand','pants','boots','shirt','body','gloves','head','back','ammo'],
 left:['right_hand','back','pants','boots','shirt','body','head','gloves','ammo','left_hand'],
 right:['left_hand','back','pants','boots','shirt','body','head','gloves','ammo','right_hand']
};
function plan(catalog,appearance,dir,frame){
 if(!dirs.includes(dir)||!bodies.includes(appearance.body)||!Number.isInteger(frame)||frame<0||frame>4)throw new Error('Aparência ou quadro inválido');
 const body=appearance.body, equipped=appearance.equipment||{}, byId=new Map(catalog.items.map(i=>[i.id,i]));
 const layers=[{path:'characters/base/'+body+'/'+dir+'.png',id:'base'}];
 for(const slot of order[dir]){
  const item=byId.get(equipped[slot]);
  if(item&&item.slot===slot&&item.layers[body])layers.push({path:item.layers[body].replace('{direction}',dir),id:item.id});
 }
 return layers.map(l=>({...l,sx:frame*64,sy:0,w:64,h:96}));
}
function draw(ctx,catalog,appearance,dir,frame,images,footX,footY,scale=1){
 const layers=plan(catalog,appearance,dir,frame);
 if(!images.get(layers[0].path))return false;
 for(const l of layers){const img=images.get(l.path);if(img)ctx.drawImage(img,l.sx,l.sy,l.w,l.h,Math.round(footX-32*scale),Math.round(footY-88*scale),64*scale,96*scale);}
 return true;
}
const api={plan,draw};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaEquipmentArt=api;
})(typeof window!=='undefined'?window:globalThis);
