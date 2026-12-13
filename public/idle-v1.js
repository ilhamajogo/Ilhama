/* Ilhama idle v1: original ZIP sprites, aligned to the old feet and visible height. */
(function(root){'use strict';
const directions={down:'S',downRight:'SE',right:'L',upRight:'NE',up:'N',upLeft:'NO',left:'O',downLeft:'SO'},images=new Map(),normalized=new Map(),W=192,H=256;
function canvas(){const c=root.document.createElement('canvas');c.width=W;c.height=H;return c;}
function bounds(im,w,h){const c=root.document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,w,h);const a=g.getImageData(0,0,w,h).data;let l=w,t=h,r=-1,b=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a[(y*w+x)*4+3]>128){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}return r>=l?{l,t,r,b}:null;}
function load(){if(!root.Image)return;for(const body of ['male','female'])for(const [dir,d] of Object.entries(directions)){const key=body+'/'+dir,im=new root.Image();im.onload=()=>{if(im.naturalWidth===512&&im.naturalHeight===640)images.set(key,im);};im.src='/assets/humanos-base/v1/'+(body==='female'?'humanoF':'humanoM')+'/parado/'+d+'/00.webp';}}
function frame(body,dir,reference){const key=body+'/'+dir,im=images.get(key);if(!im||!reference)return null;if(normalized.has(key))return normalized.get(key);
 try{const src=bounds(im,512,640),dst=bounds(reference,W,H);if(!src||!dst)return null;const s=(dst.b-dst.t+1)/(src.b-src.t+1),c=canvas(),g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(im,W/2-256*s,dst.b+1-(src.b+1)*s,512*s,640*s);normalized.set(key,c);return c;}catch(e){return null;}
}
function draw(g,look,dir,reference,x,y,h){try{const body=look?.body==='female'?'female':'male',im=frame(body,dir,reference),A=root.IlhamaPoseAppearance;if(!im||!A)return false;const layers=A.compose(im,'idle-v1/'+body+'/'+dir,W,H,look,dir);if(layers.look.hairStyle!=='bald'&&!layers.hair)return false;const w=h*W/H;g.save();try{g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';const dx=Math.round(x-w/2),dy=Math.round(y-h*123/128),dw=Math.round(w),dh=Math.round(h);g.drawImage(layers.body,dx,dy,dw,dh);if(layers.hair)g.drawImage(layers.hair,dx,dy,dw,dh);}finally{g.restore();}return true;}catch(e){return false;}}
root.IlhamaIdleV1={draw,frame,ready:()=>images.size};load();
})(typeof window==='undefined'?globalThis:window);
