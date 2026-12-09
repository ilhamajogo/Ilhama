(function(root){'use strict';
const weights={session:10,map:10,terrain:25,characters:25,fauna:15,icons:10,frame:5};
function progress(done){return Object.entries(weights).reduce((total,[key,value])=>total+(done.has(key)?value:0),0);}
function ready(done){return Object.keys(weights).every(k=>done.has(k));}
const api={weights,progress,ready};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaLoading=api;
})(typeof window==='undefined'?globalThis:window);