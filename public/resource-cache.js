(function(root){'use strict';
const CACHE='ilhama-assets-v1',MANIFEST='/game-resources/manifest';
const key=e=>e.url+'?ilhama-content='+e.hash;
function create(){
 let registration=null;
 if(root.isSecureContext&&'serviceWorker'in navigator&&'caches'in root)registration=navigator.serviceWorker.register('/resource-worker.js',{scope:'/'}).catch(()=>null);
 async function prepare(report=()=>{}){
  if(!registration){report({phase:'unavailable'});return;}
  report({phase:'checking'});
  const reg=await registration;if(!reg){report({phase:'unavailable'});return;}
  const ready=await Promise.race([navigator.serviceWorker.ready,new Promise(resolve=>setTimeout(()=>resolve(null),8000))]);if(!ready){report({phase:'unavailable'});return;}
  if(!navigator.serviceWorker.controller)await new Promise(resolve=>{const done=()=>{clearTimeout(timer);navigator.serviceWorker.removeEventListener('controllerchange',done);resolve();};const timer=setTimeout(done,8000);navigator.serviceWorker.addEventListener('controllerchange',done);if(navigator.serviceWorker.controller)done();});
  if(!navigator.serviceWorker.controller){report({phase:'unavailable'});return;}
  const response=await fetch(MANIFEST,{cache:'no-store'});if(!response.ok)throw Error('Manifesto indisponível');
  const manifest=await response.json();if(!Array.isArray(manifest.entries)||!manifest.entries.length||!Number.isSafeInteger(manifest.total)||manifest.total<=0||!manifest.entries.every(e=>typeof e.url==='string'&&e.url.startsWith('/assets/')&&Number.isSafeInteger(e.bytes)&&e.bytes>=0&&/^[a-f0-9]{64}$/.test(e.hash))||manifest.entries.reduce((n,e)=>n+e.bytes,0)!==manifest.total)throw Error('Manifesto inválido');
  const cache=await caches.open(CACHE),pending=[];let loaded=0,transferred=0,speed=0,lastBytes=0,lastTime=performance.now(),lastReport=0;
  for(let i=0;i<manifest.entries.length;i+=32){const group=manifest.entries.slice(i,i+32),hits=await Promise.all(group.map(e=>cache.match(key(e))));group.forEach((e,j)=>{if(hits[j])loaded+=e.bytes;else pending.push(e);});}
  const downloadTotal=pending.reduce((n,e)=>n+e.bytes,0);const update=(force=false)=>{const now=performance.now();if(now-lastTime>=500){speed=(transferred-lastBytes)*1000/(now-lastTime);lastTime=now;lastBytes=transferred;}if(force||now-lastReport>=100){lastReport=now;report({phase:'downloading',loaded:Math.min(transferred,downloadTotal),total:downloadTotal,speed});}};
  if(!pending.length){report({phase:'ready',loaded:manifest.total,total:manifest.total,speed:0});return;}
  update(true);let cursor=0,error=null;
  async function work(){while(!error&&cursor<pending.length){const e=pending[cursor++];try{
   const r=await fetch(key(e),{cache:'no-store'});if(!r.ok)throw Error('Falha ao baixar recurso');
   const chunks=[];let bytes=0;
   if(r.body?.getReader){const reader=r.body.getReader();for(;;){const {done,value}=await reader.read();if(done)break;chunks.push(value);bytes+=value.byteLength;loaded+=value.byteLength;transferred+=value.byteLength;update();}}
   else{const value=new Uint8Array(await r.arrayBuffer());chunks.push(value);bytes=value.byteLength;loaded+=bytes;transferred+=bytes;update();}
   if(bytes!==e.bytes)throw Error('Recurso mudou durante o download');
   const data=new Blob(chunks);const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await data.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');if(hash!==e.hash)throw Error('Recurso atualizado durante o download');const headers=new Headers(r.headers);headers.delete('content-encoding');headers.delete('content-length');headers.set('content-length',String(bytes));
   await cache.put(key(e),new Response(data,{status:200,headers}));update();
  }catch(e){error=e;}}}
  await Promise.all(Array.from({length:Math.min(3,pending.length)},work));
  if(error)throw error;
  for(let i=0;i<manifest.entries.length;i+=32){const group=manifest.entries.slice(i,i+32);if(!(await Promise.all(group.map(e=>cache.match(key(e))))).every(Boolean))throw Error('Cache incompleto');}
  const currentKeys=new Set(manifest.entries.map(e=>new URL(key(e),root.location.origin).href));try{for(const request of await cache.keys())if(!currentKeys.has(request.url))await cache.delete(request);}catch{}
  report({phase:'ready',loaded:manifest.total,total:manifest.total,speed:0});
 }
 return {prepare};
}
root.IlhamaResourceCache={create};
})(window);
