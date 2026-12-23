// Visual IDs are independent from game definitions; no gameplay fields accepted.
export function validateVisualCatalog(catalog){
 if(catalog?.version!==1||catalog.tileSize!==32||!Array.isArray(catalog.assets))throw Error('invalid visual catalog');
 const ids=new Set(),allowed=['id','category','src','frameWidth','frameHeight','frames','rows','anchorX','anchorY','license'];
 for(const a of catalog.assets){
  if(!a||Object.keys(a).some(k=>!allowed.includes(k))||!/^[a-z0-9-]+$/.test(a.id)||ids.has(a.id)||!['outfit','creature','tile','item'].includes(a.category)||!/^assets\/[a-z0-9-]+\.(svg|png)$/.test(a.src)||a.frameWidth!==32||a.frameHeight!==32||!Number.isInteger(a.frames)||a.frames<1||a.frames>16||![1,4,8].includes(a.rows)||!Number.isInteger(a.anchorX)||a.anchorX<0||a.anchorX>32||!Number.isInteger(a.anchorY)||a.anchorY<0||a.anchorY>32||typeof a.license!=='string'||!a.license)throw Error('invalid visual asset');
  ids.add(a.id);
 }
 return new Map(catalog.assets.map(a=>[a.id,Object.freeze({...a})]));
}
export function frameRect(a,frame=0,direction=0){
 if(!Number.isInteger(frame)||!Number.isInteger(direction)||frame<0||direction<0)throw Error('invalid frame');
 return {sx:frame%a.frames*a.frameWidth,sy:direction%a.rows*a.frameHeight,sw:a.frameWidth,sh:a.frameHeight};
}
