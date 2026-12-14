/* Ilhama - equipment slot presentation; the server remains authoritative. */
(function(root){
'use strict';
const labels={head:'Cabeça',shirt:'Torso',pants:'Pernas',boots:'Pés',back:'Bag/Bolsa',main:'Arma',off:'Escudo',ammo:'Munição',accessory:'Acessório'};
const enabled=['head','shirt','pants','boots','back','main','off','ammo'];
function slotState(p,slot,items={}){
 const active=enabled.includes(slot)&&!(slot==='off'&&p.equipped==='wood_bow'),id=active?(slot==='main'?(p.equipped==='fishing_rod'?null:p.equipped):slot==='ammo'?(p.ammo==='wood_arrow'&&p.bag?.wood_arrow>0?p.ammo:null):p.gear?.[slot])||null:null;
 return {slot,label:labels[slot],active,id,name:id?((items[id]||id)+(slot==='ammo'?' ×'+p.bag[id]:'')):active?'Vazio':slot==='off'?'Arco equipado':'Em preparo'};
}
function compatible(slot,id,catalog={}){return slot==='main'?['axe','pickaxe','wood_sword','wood_bow'].includes(id):slot==='ammo'?id==='wood_arrow':slot==='off'?id==='wood_shield':enabled.includes(slot)&&Object.hasOwn(catalog,id)&&catalog[id].slot===slot;}
function entries(bag,slot,catalog){return Object.entries(bag||{}).filter(([id,n])=>id!=='cloth_gloves'&&n>0&&(!slot||compatible(slot,id,catalog)));}
function renderSlot(button,status,state,iconFor){
 const placeholder=button.querySelector('svg');let image=button.querySelector('.gearItemIcon');
 if(image)image.remove();
 if(state.id){const icon=iconFor(state.id);icon.classList.add('gearItemIcon');icon.setAttribute('aria-hidden','true');if(icon.tagName==='IMG')icon.addEventListener('error',()=>{icon.remove();if(placeholder)placeholder.classList.remove('gearPlaceholderHidden');},{once:true});button.prepend(icon);}
 if(placeholder)placeholder.classList.toggle('gearPlaceholderHidden',!!state.id);
 status.textContent=state.name;button.disabled=!state.active;button.setAttribute('aria-pressed',String(!!state.id));button.setAttribute('aria-label',state.label+': '+state.name+(state.active?(state.id?' — guardar na bolsa':' — escolher item'):''));
}
const api={labels,enabled,slotState,compatible,entries,renderSlot};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaGearUI=api;
})(typeof window==='undefined'?globalThis:window);
