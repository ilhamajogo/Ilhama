(function(root){'use strict';
const IRON_SHEET_SHA='fe0bc8423ca71e6ae9b3345c44fc5bcb30d261242c2340c0e57db9e2cd5da841';
const opposite={right:'left',left:'right',upRight:'upLeft',upLeft:'upRight',downRight:'downLeft',downLeft:'downRight'};
function direction(key,keys,enabled){const dir=key.split('/')[2],index=keys.indexOf(key);return enabled&&key.startsWith('male/')&&index>=89&&opposite[dir]?opposite[dir]:dir;}
function adapt(p,from,to,dir,artDir){if(dir===artDir)return p;if(!(from?.w>0&&to?.w>0))throw Error('Arte do helmet indisponível');return {...p,scale:p.scale*from.w/to.w,artDirection:artDir};}
function matchesReview(review,dir,artDir){if(!review)return false;let signature;try{signature=JSON.parse(review.signature);}catch{return false;}return (signature?.[2]?.artDirection||dir)===artDir;}
const api={IRON_SHEET_SHA,direction,adapt,matchesReview};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaHelmetDirection=api;
})(typeof window==='undefined'?globalThis:window);
