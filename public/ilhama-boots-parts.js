(function(root){'use strict';
const names=['left','right'],copy=v=>JSON.parse(JSON.stringify(v)),finite=(v,l,h)=>Number.isFinite(v)&&v>=l&&v<=h;
function split(data,w,h,dir,forcePair=false){
 if(data.length!==w*h*4||w<2||h<2)throw Error('Arte inválida');
 function piece(side,seam){let l=w,r=-1,t=h,b=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if((!seam||(side===0?x<seam[y]:x>=seam[y]))&&data[(y*w+x)*4+3]){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}if(r<l)return null;const width=r-l+1,height=b-t+1,out=new Uint8ClampedArray(width*height*4);for(let y=t;y<=b;y++)for(let x=l;x<=r;x++)if(!seam||(side===0?x<seam[y]:x>=seam[y]))out.set(data.subarray((y*w+x)*4,(y*w+x)*4+4),((y-t)*width+x-l)*4);return {x:l,y:t,w:width,h:height,data:out};}
 const full=()=>piece(0,null);
 if(!forcePair&&(dir==='right'||dir==='left')){const p=full();if(!p)throw Error('Bota vazia');return {left:{...p,hidden:dir==='right'},right:{...p,hidden:dir==='left'},single:true};}
 // Find a vertical seam through the middle. Transparent and dark seam pixels cost less than bright leather.
 const lo=Math.max(1,Math.floor(w*.25)),hi=Math.min(w-1,Math.ceil(w*.75)),n=hi-lo+1,parents=new Int16Array(h*n);let prev=new Float64Array(n);
 const cost=(x,y)=>{const i=(y*w+x)*4,j=i-4;const a=Math.min(data[i+3],data[j+3])/255,lum=(data[i]+data[i+1]+data[i+2]+data[j]+data[j+1]+data[j+2])/1530;return a*(2+lum*8)+Math.abs(x-w*.5)/w*.8;};
 for(let i=0;i<n;i++)prev[i]=cost(lo+i,0);
 for(let y=1;y<h;y++){const next=new Float64Array(n);for(let i=0;i<n;i++){let best=Infinity,at=i;for(let j=Math.max(0,i-2);j<=Math.min(n-1,i+2);j++){const v=prev[j]+Math.abs(j-i)*.7;if(v<best){best=v;at=j;}}next[i]=best+cost(lo+i,y);parents[y*n+i]=at;}prev=next;}
 let at=0;for(let i=1;i<n;i++)if(prev[i]<prev[at])at=i;const seam=new Int16Array(h);for(let y=h-1;y>=0;y--){seam[y]=lo+at;at=parents[y*n+at];}
 const a=piece(0,seam),b=piece(1,seam);if(!a||!b){const p=full();if(!p)throw Error('Bota vazia');return {left:{...p,hidden:false},right:{...p,hidden:true},single:true};}
 // Front-facing figures show their right foot on the left of the image.
 return ['down','downRight','downLeft'].includes(dir)?{left:b,right:a,single:false}:{left:a,right:b,single:false};
}
function migrate(p,parts,w,h){const q=copy(p);delete q.parts;const angle=p.angle*Math.PI/180,C=Math.cos(angle),S=Math.sin(angle),sx=p.scale*(p.stretchX??1),sy=p.scale;const out={...q,parts:{}};for(const id of names){const a=parts[id],dx=(a.x+a.w/2-w/2)*sx*(p.flip?-1:1),dy=(a.y+a.h/2-h/2)*sy;out.parts[id]={cx:p.cx+dx*C-dy*S,cy:p.cy+dx*S+dy*C,scale:p.scale,stretchX:p.stretchX??1,angle:p.angle,flip:p.flip,layer:p.layer,strokes:copy(p.strokes||[]),hidden:!!a.hidden,asset:id,stretchY:1};}return out;}
function valid(p,w,h){return p&&finite(p.cx,-w,w*2)&&finite(p.cy,-h,h*2)&&finite(p.scale,.0001,20)&&finite(p.stretchX??1,.25,3)&&finite(p.stretchY??1,.25,3)&&finite(p.angle,-720,720)&&typeof p.flip==='boolean'&&['front','back'].includes(p.layer)&&typeof p.hidden==='boolean'&&names.includes(p.asset);}
function selected(p,id){return p?.parts?(id==='both'?names:[id]):[];}
function edit(p,id,fn){const v=copy(p);for(const k of selected(v,id))v.parts[k]=fn(v.parts[k],k);return v;}
function dims(p,src){return {width:src.width*p.scale*(p.stretchX??1),height:src.height*p.scale*(p.stretchY??1)};}
function exportParts(p,src){const out={};for(const k of names){const v=p.parts[k],d=dims(v,src[v.asset]);out[k]={...copy(v),...d};delete out[k].scale;delete out[k].stretchX;delete out[k].stretchY;}return out;}
function importParts(p,src,w,h,M){if(!p||!names.every(k=>p[k]&&finite(p[k].width,.01,8192)&&finite(p[k].height,.01,8192)&&names.includes(p[k].asset)))return null;const out={};for(const k of names){const v=p[k],s=src[v.asset],scale=v.height/s.height,q={cx:v.cx,cy:v.cy,scale,stretchX:v.width/(s.width*scale),stretchY:1,angle:v.angle,flip:v.flip,layer:v.layer,hidden:v.hidden,asset:v.asset,strokes:M.clean(v.strokes,w,h).filter(x=>x.mode!=='erase')};if(!valid(q,w,h))return null;out[k]=q;}return out;}
const api={names,split,migrate,valid,selected,edit,dims,exportParts,importParts};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaBootsParts=api;
})(typeof window==='undefined'?globalThis:window);