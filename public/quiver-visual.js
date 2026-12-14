/* Automatic waist accessory for the authoritative ammunition slot; no new equipment slot. */
(function(root){'use strict';
const dirs=['down','downRight','right','upRight','up','upLeft','left','downLeft'],images=new Map(),boundsCache=new WeakMap();
// Right hip; position relative to the actual opaque body, not the full sprite canvas.
const hip={down:[.28,.51,false],downRight:[.26,.51,false],right:[.23,.52,false],upRight:[.73,.51,false],up:[.73,.51,false],upLeft:[.76,.51,true],left:[.78,.52,true],downLeft:[.78,.51,true]};
function plan(ammo,body,dir,session,index){
 if(typeof ammo!=='string'||!ammo||!hip[dir])return null;
 const [x,y,behind]=hip[dir],walking=session==='caminhada',crouch=session==='coleta_agachamento',mounted=session==='mounted';
 return {dir,frame:walking?'walk':'idle',anchor:[x, mounted?.71:crouch?.62:y+(body==='female'?.025:0)],behind,height:mounted?.34:crouch?.37:.25};
}
function load(){if(!root.Image)return;for(const dir of dirs)for(const frame of ['idle','walk']){const im=new root.Image(),key=frame+'-'+dir;im.onload=()=>images.set(key,im);im.src='/assets/quiver-v1/'+key+'.png?v=1';}}
function bounds(im){if(boundsCache.has(im))return boundsCache.get(im);const w=im.width,h=im.height;let ctx;if(im.getContext)ctx=im.getContext('2d',{willReadFrequently:true});else{const c=root.document.createElement('canvas');c.width=w;c.height=h;ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);}const a=ctx.getImageData(0,0,w,h).data;let l=w,t=h,r=-1,b=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a[(y*w+x)*4+3]>128){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);}const box=r>=l?{l,t,w:r-l+1,h:b-t+1}:null;boundsCache.set(im,box);return box;}
function compose(g,opt,paint){const {ammo,body,dir,session,index,im,dx,dy,dw,dh}=opt,p=plan(ammo,body,dir,session,index);if(!p||!im)return paint();const image=images.get(p.frame+'-'+dir);if(!image)return paint();
 let b;try{b=bounds(im);}catch(e){return paint();}if(!b)return paint();
 const h=b.h*dh/im.height*p.height,w=h*image.naturalWidth/image.naturalHeight,x=dx+(b.l+b.w*p.anchor[0])*dw/im.width,y=dy+(b.t+b.h*p.anchor[1])*dh/im.height;
 const draw=()=>{g.save();try{g.drawImage(image,x-w*.5,y-h*.46,w,h);}finally{g.restore();}};
 if(p.behind)draw();const ok=paint();if(!p.behind)draw();return ok;
}
const api={plan,compose,ready:()=>images.size};if(typeof module==='object'&&module.exports)module.exports=api;else{root.IlhamaQuiver=api;load();}
})(typeof window==='undefined'?globalThis:window);
