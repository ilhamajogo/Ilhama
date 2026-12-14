/* Approved stone tool art; independent of the humanoid body pixels. */
(function(root){'use strict';
const dirs=['down','downRight','right','upRight','up','upLeft','left','downLeft'],ids=['axe','pickaxe'];
const anchors={"male":{"parado":[[0.099,0.61],[0.136,0.6],[0.445,0.597],[0.863,0.607],[0.892,0.587],[0.146,0.603],[0.545,0.593],[0.853,0.604]],"caminhada":[[0.119,0.6],[0.168,0.553],[0.125,0.621],[0.137,0.574],[0.128,0.598],[0.133,0.568],[0.323,0.614],[0.151,0.55],[0.306,0.566],[0.204,0.56],[0.191,0.597],[0.75,0.47],[0.895,0.536],[0.874,0.486],[0.849,0.582],[0.871,0.456],[0.895,0.577],[0.904,0.525],[0.873,0.53],[0.901,0.525],[0.891,0.574],[0.881,0.577],[0.229,0.597],[0.885,0.526],[0.796,0.587],[0.748,0.567],[0.799,0.587],[0.221,0.476],[0.877,0.588],[0.884,0.573],[0.557,0.596],[0.863,0.606]],"uso_ferramentas":[[0.5,0.764],[0.519,0.066],[0.504,0.771],[0.759,0.706],[0.397,0.085],[0.827,0.705],[0.837,0.677],[0.393,0.085],[0.862,0.678],[0.86,0.688],[0.324,0.08],[0.862,0.693],[0.507,0.794],[0.496,0.058],[0.5,0.794],[0.137,0.703],[0.616,0.072],[0.122,0.709],[0.124,0.701],[0.536,0.084],[0.151,0.701],[0.267,0.686],[0.43,0.074],[0.183,0.713]]},"female":{"parado":[[0.097,0.603],[0.113,0.599],[0.475,0.609],[0.842,0.596],[0.906,0.599],[0.115,0.605],[0.515,0.601],[0.875,0.597]],"caminhada":[[0.121,0.617],[0.123,0.567],[0.127,0.616],[0.145,0.575],[0.101,0.625],[0.116,0.563],[0.372,0.602],[0.159,0.542],[0.313,0.59],[0.168,0.563],[0.221,0.6],[0.756,0.475],[0.904,0.55],[0.905,0.501],[0.881,0.571],[0.869,0.455],[0.905,0.579],[0.9,0.543],[0.878,0.528],[0.908,0.533],[0.896,0.557],[0.883,0.564],[0.315,0.602],[0.831,0.508],[0.804,0.595],[0.765,0.567],[0.825,0.582],[0.18,0.489],[0.893,0.554],[0.872,0.57],[0.587,0.579],[0.876,0.606]],"uso_ferramentas":[[0.5,0.758],[0.515,0.065],[0.511,0.764],[0.759,0.708],[0.385,0.085],[0.824,0.71],[0.835,0.682],[0.387,0.079],[0.84,0.676],[0.856,0.694],[0.333,0.081],[0.874,0.695],[0.504,0.787],[0.504,0.062],[0.504,0.775],[0.129,0.699],[0.608,0.071],[0.106,0.712],[0.135,0.709],[0.537,0.074],[0.129,0.698],[0.261,0.69],[0.433,0.074],[0.183,0.703]]}};
const images=new Map(),bodyBounds=new WeakMap();let manifest=null,loading=null;
function icon(id){return ids.includes(id)?'/assets/stone-tools-v1/'+id+'/icon.png?v=2':null;}
function load(){if(loading)return loading;if(!root.fetch||!root.Image)return Promise.resolve(false);
 loading=root.fetch('/assets/stone-tools-v1/manifest.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Manifesto ferramentas');return r.json()}).then(async m=>{
 if(!m.approved||m.gitBlob!=="45ad116cd7d934a6c04814447d3a8fc58ec8e405")throw Error('Ferramentas nao aprovadas');
 await Promise.all(ids.flatMap(id=>dirs.map(dir=>new Promise((resolve,reject)=>{const im=new root.Image();im.onload=()=>{images.set(id+'/'+dir,im);resolve()};im.onerror=reject;im.src='/assets/stone-tools-v1/'+id+'/'+dir+'.png?v=2';}))));
 manifest=m;return true;
 }).catch(e=>{console.error('Ilhama: ferramentas de pedra',e);return false;});return loading;
}
function handRatio(body,dir,session,index){const d=dirs.indexOf(dir),n=({parado:1,caminhada:4,uso_ferramentas:3})[session];return d>=0&&n?anchors[body]?.[session]?.[d*n+Math.max(0,Math.min(n-1,index))]:null;}
function bounds(im){let b=bodyBounds.get(im);if(b)return b;const w=im.width,h=im.height,g=im.getContext('2d',{willReadFrequently:true}),a=g.getImageData(0,0,w,h).data;let l=w,t=h,r=-1,bot=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a[(y*w+x)*4+3]>128){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);bot=Math.max(bot,y);}if(r<l)return null;b={l,t,w:r-l+1,h:bot-t+1};bodyBounds.set(im,b);return b;}
// Reflect the artwork across its handle axis in the western view, preserving the exact grip and reach.
function bladeFace(id,dir){return id==='axe'&&dir==='left'?-1:1;}
function compose(g,{id,body,dir,session,index,im,dx,dy,dw,dh},drawBody){
 const frame=manifest?.frames?.[id]?.[dir],image=images.get(id+'/'+dir),a=handRatio(body,dir,session,index);
 if(!frame||!image||!a)return drawBody();const b=bounds(im);if(!b)return drawBody();
 const x=dx+(b.l+b.w*a[0])*dw/im.width,y=dy+(b.t+b.h*a[1])*dh/im.height;
 const vx=frame.tip[0]-frame.grip[0],vy=frame.tip[1]-frame.grip[1],reach=Math.hypot(vx,vy);
 if(reach<1)return drawBody();
 const k=dh*(id==='axe'?.25:.29)/reach,side=dir.includes('Left')||dir==='left'?-1:1;
 const aim=session==='uso_ferramentas'?(index===1?-Math.PI/2+(side*.22):Math.atan2(.42,side*.9)):Math.PI/2-side*.20;
 const paint=()=>{g.save();try{g.translate(x,y);g.rotate(aim);g.scale(1,bladeFace(id,dir));g.rotate(-Math.atan2(vy,vx));g.drawImage(image,-frame.grip[0]*k,-frame.grip[1]*k,frame.width*k,frame.height*k);}finally{g.restore()}};
 const behind=dir.startsWith('up')&&session!=='uso_ferramentas';if(behind)paint();const ok=drawBody();if(!behind){paint();g.save();try{g.beginPath();g.ellipse(x,y,dh*.023,dh*.027,0,0,Math.PI*2);g.clip();drawBody();}finally{g.restore()}}return ok;
}
const api={load,icon,handRatio,bladeFace,compose,ready:()=>!!manifest};
if(typeof module==='object'&&module.exports)module.exports=api;else{root.IlhamaStoneTools=api;load();}
})(typeof window==='undefined'?globalThis:window);
