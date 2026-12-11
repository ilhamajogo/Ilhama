/* Local recovery journal. Never restores a stale draft over a newer official version. */
(function(root){'use strict';
function forMap(sector='06/23'){const prefix=sector==='naufragio'?'ilhama:naufragio':'ilhama:grande:porto',AUTO=prefix+':autosave:v1',MANUAL=prefix+':draft:v1',KEY=prefix+':recovery:v2';
const canonical=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const equal=(a,b)=>canonical(a)===canonical(b);
function read(storage,key){try{const v=storage.getItem(key);return v?JSON.parse(v):null;}catch{return null;}}
function save(storage,snapshot,revision,kind='edit'){const entry={snapshot,revision,time:Date.now(),kind};storage.setItem(KEY,JSON.stringify(entry));return entry;}
function recover(storage,revision,official){const current=read(storage,KEY),auto=read(storage,AUTO),manual=read(storage,MANUAL);const candidates=[current,auto,manual&&{snapshot:manual,revision:0,time:0,kind:'legacy'}].filter(v=>v?.snapshot&&v.snapshot.sector===sector);const match=candidates.find(v=>v.revision===revision&&!equal(v.snapshot,official));if(current&&current.revision===revision&&equal(current.snapshot,official))return {draft:null,other:null};return {draft:match||null,other:match?null:candidates.find(v=>!equal(v.snapshot,official))||null};}
return {save,recover,equal,KEY,AUTO};}
const api={...forMap(),forMap};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaMapRecovery=api;
})(typeof window==='undefined'?globalThis:window);