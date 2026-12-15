'use strict';
const CACHE='ilhama-assets-v1',MANIFEST='/game-resources/manifest';
let manifestPromise=null;
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
async function manifest(){
 if(!manifestPromise)manifestPromise=fetch(MANIFEST,{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('manifest');const m=await r.json();return new Map(m.entries.map(e=>[e.url,e.hash]));}).catch(()=>{manifestPromise=null;return null;});
 return manifestPromise;
}
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.mode==='navigate'&&url.origin===self.location.origin){manifestPromise=null;return;}
 if(event.request.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith('/assets/')||url.searchParams.has('ilhama-content')||event.request.headers.has('range'))return;
 event.respondWith((async()=>{try{const m=await manifest(),hash=m?.get(url.pathname);if(hash){const cache=await caches.open(CACHE),hit=await cache.match(url.pathname+'?ilhama-content='+hash);if(hit)return hit;}}catch{}return fetch(event.request);})());
});
