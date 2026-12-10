'use strict';
// Each character has one writer. Requests arriving during a write schedule a fresh snapshot.
function createSaveQueue(write){const states=new WeakMap();return function save(p){let q=states.get(p);if(q){q.pending=true;return q.promise;}q={pending:true,promise:null};states.set(p,q);q.promise=Promise.resolve().then(async()=>{let ok=false;try{while(q.pending){q.pending=false;try{ok=await write(p)===true;}catch{ok=false;}}return ok;}finally{states.delete(p);p.saving=null;}});p.saving=q.promise;return q.promise;};}
module.exports={createSaveQueue};