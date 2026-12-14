'use strict';
// One spatial store, with local sector views for the existing rules and renderers.
// Existing saves keep their local coordinates; the world coordinate is derived without migration.
const Base=require('../public/grande-map');
const fields=['trees','resources','animals','buildings','drops','loot'];
function create(){
 const regions=new Map(),stores=Object.fromEntries(fields.map(k=>[k,new Map()]));
 const origin=id=>{const r=Base.REGIONS[id];if(!r)throw Error('Regiao desconhecida: '+id);return {x:r.sx*Base.SECTOR,y:r.sy*Base.SECTOR};};
 function global(id,p){const o=origin(id);return {x:o.x+p.x,y:o.y+p.y};}
 function local(id,p){const o=origin(id);return {x:p.x-o.x,y:p.y-o.y};}
 function regionAt(x,y){if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=Base.WORLD_SIZE||y>=Base.WORLD_SIZE)return null;for(const id of regions.keys()){const q=local(id,{x,y});if(q.x>=0&&q.y>=0&&q.x<Base.SECTOR&&q.y<Base.SECTOR)return id;}return null;}
 class SectorView{
  constructor(id,field){this.id=id;this.field=field;this.keysLocal=new Set();}
  token(k){if(this.field==='loot')return this.id+':'+k;const [x,y]=String(k).split(',').map(Number),p=global(this.id,{x,y});return p.x+','+p.y;}
  get size(){return this.keysLocal.size;}
  has(k){return this.keysLocal.has(k);}
  get(k){return this.has(k)?stores[this.field].get(this.token(k)):undefined;}
  set(k,v){this.keysLocal.add(k);stores[this.field].set(this.token(k),v);return this;}
  delete(k){if(!this.keysLocal.delete(k))return false;stores[this.field].delete(this.token(k));return true;}
  clear(){for(const k of this.keysLocal)stores[this.field].delete(this.token(k));this.keysLocal.clear();}
  *keys(){yield* this.keysLocal;}
  *values(){for(const k of this.keysLocal)yield this.get(k);}
  *entries(){for(const k of this.keysLocal)yield [k,this.get(k)];}
  [Symbol.iterator](){return this.entries();}
  forEach(fn,self){for(const [k,v] of this)fn.call(self,v,k,this);}
 }
 function attach(id,w,{tiles,walkable,water}){
  const old=regions.get(id),views={};
  for(const field of fields){
   const current=w[field]||new Map(),prior=old?.views[field];
   if(current===prior){views[field]=prior;continue;}
   const entries=[...current];if(prior)prior.clear();
   const view=new SectorView(id,field);for(const [k,v] of entries)view.set(k,v);
   w[field]=views[field]=view;
  }
  regions.set(id,{id,world:w,views,tiles,walkable,water});
  return w;
 }
 function cell(x,y){const id=regionAt(x,y);if(!id)return null;const q=local(id,{x,y}),r=regions.get(id),k=q.y*Base.SECTOR+q.x;return {region:id,x,y,local:q,tile:r.tiles()[k],walkable:r.walkable(q.x,q.y),water:r.water(q.x,q.y)};}
 function metadata(){return {id:'ilhama',size:Base.WORLD_SIZE,sectorSize:Base.SECTOR,regions:[...regions.keys()].map(id=>({id,name:Base.REGIONS[id].name,origin:origin(id)}))};}
 function entityAt(field,x,y){return stores[field]?.get(x+','+y);}
 return {attach,origin,global,local,regionAt,cell,metadata,entityAt,world:id=>regions.get(id)?.world};
}
module.exports={create};
