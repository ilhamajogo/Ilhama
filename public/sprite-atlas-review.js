/* Separate review atlas. Original equipment/character atlases remain authoritative. */
(function(root){'use strict';
const URL='/assets/characters-review/',sections=['01_base','02_caminhada_previa','03_despertar_previa','04_combate_previa'],bodies=['male','female'],styles=['very_short','short','medium','spiky','long'],directions={down:'frente',up:'costas',left:'esquerda',right:'direita'};
const images=new Map(),loading=new Map(),tiles=new Map();let manifestPromise;
function validateManifest(m){
 if(m?.schema!==1||JSON.stringify(m.styles)!==JSON.stringify(styles)||!Array.isArray(m.groups)||m.groups.length!==8)throw Error('Manifesto incompatível');
 const keys=new Set();let count=0;
 for(const g of m.groups){const key=g.section+'/'+g.body,expected=[20,8,5,40][sections.indexOf(g.section)];if(!expected||!bodies.includes(g.body)||keys.has(key)||g.file!==g.section+'-'+g.body+'.webp'||!Number.isInteger(g.width)||!Number.isInteger(g.height)||g.width<=0||g.height<=0||g.width>2048||g.height*6>8192||g.cell?.[0]!== (g.section===sections[2]?256:192)||g.cell?.[1]!==256||Object.keys(g.frames||{}).length!==expected)throw Error('Grupo inválido: '+key);
 keys.add(key);for(const r of Object.values(g.frames)){if(!Array.isArray(r)||r.length!==4||!r.every(Number.isInteger)||r[0]<0||r[1]<0||r[2]!==g.cell[0]||r[3]!==g.cell[1]||r[0]+r[2]>g.width||r[1]+r[3]>g.height)throw Error('Quadro fora do atlas');count++;}}
 if(count!==146)throw Error('Total incompatível');return m;
}
function manifest(){if(!manifestPromise)manifestPromise=fetch(URL+'manifest.json?v=1').then(r=>{if(!r.ok)throw Error('Atlas indisponível');return r.json();}).then(validateManifest).catch(e=>{manifestPromise=null;throw e;});return manifestPromise;}
function decode(src){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Falha ao abrir atlas'));im.src=src;});}
async function loadGroup(section,body){const key=section+'/'+body;if(images.has(key))return images.get(key);if(loading.has(key))return loading.get(key);
 const task=manifest().then(async m=>{const group=m.groups.find(g=>g.section===section&&g.body===body);if(!group)throw Error('Grupo não encontrado');const im=await decode(URL+group.file+'?v=1');if(im.naturalWidth!==group.width||im.naturalHeight!==group.height*6)throw Error('Dimensões incorretas');const v={group,im};images.set(key,v);return v;}).finally(()=>loading.delete(key));loading.set(key,task);return task;}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function tile(p,name,look={},layer='both'){const r=p.group.frames[name];if(!r)throw Error('Quadro inexistente');const [x,y,w,h]=r,style=styles.indexOf(look.hairStyle),N=root.IlhamaNewCharacters,c=canvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;
 if(layer!=='hair'){g.drawImage(p.im,x,y,w,h,0,0,w,h);if(N&&look.skin&&look.skin!=='original'){const a=g.getImageData(0,0,w,h);N.recolorSkin(a.data,look.skin);g.putImageData(a,0,0);}}
 if(layer!=='body'&&style>=0){const hc=canvas(w,h),hg=hc.getContext('2d',{willReadFrequently:true});hg.drawImage(p.im,x,y+(style+1)*p.group.height,w,h,0,0,w,h);if(N&&look.hairColor&&look.hairColor!=='brown'){const a=hg.getImageData(0,0,w,h);N.recolorHair(a.data,look.hairColor);hg.putImageData(a,0,0);}g.drawImage(hc,0,0);}return c;
}
function eligible(look,equipment){if(!bodies.includes(look?.body||'male')||!(look?.hairStyle==='bald'||styles.includes(look?.hairStyle)))return false;if(typeof equipment==='string')return !equipment;return !['head','shirt','pants','boots','back','main','off','accessory','ammo'].some(k=>!!equipment?.[k]);}
const failed=new Set();
function collectionReady(look,equipment){if(!eligible(look,equipment))return false;const body=look.body||'male',key='01_base/'+body;if(images.has(key))return true;if(!loading.has(key)&&!failed.has(key))loadGroup('01_base',body).catch(()=>failed.add(key));return false;}
function drawCollection(g,look,dir,x,y,h){const body=look.body||'male',p=images.get('01_base/'+body);if(!p)return false;const name='coleta_'+(directions[dir]||directions.down),key=[body,name,look.skin,look.hairStyle,look.hairColor].join('|');let c=tiles.get(key);if(!c){c=tile(p,name,look);if(tiles.size>=48)tiles.delete(tiles.keys().next().value);tiles.set(key,c);}const w=h*.75;g.save();try{g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(c,Math.round(x-w/2),Math.round(y-h*123/128),Math.round(w),Math.round(h));return true;}finally{g.restore();}}
const api={validateManifest,manifest,loadGroup,tile,eligible,collectionReady,drawCollection,styles,sections};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaSpriteAtlas=api;
})(typeof window==='undefined'?globalThis:window);
