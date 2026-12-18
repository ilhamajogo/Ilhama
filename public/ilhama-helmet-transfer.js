/* Comparação local de duas cabeças; preserva a camada de helmet aprovada. */
(function(root){'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),names={down:'S',downRight:'SE',right:'L',upRight:'NE',up:'N',upLeft:'NO',left:'O',downLeft:'SO'};
const finite=a=>a&&[a.cx,a.top,a.span,a.angle||0].every(Number.isFinite)&&a.span>=6;
const apply=(t,x,y)=>({x:t.A*x-t.B*y+t.tx,y:t.B*x+t.A*y+t.ty});
function around(a,b,s,angle){const A=s*Math.cos(angle),B=s*Math.sin(angle);return {A,B,tx:b.cx-A*a.cx+B*a.top,ty:b.top-B*a.cx-A*a.top,scale:s,rot:angle*180/Math.PI};}
function geometry(male,female,ma,fa,dir,landmarks){
 if(!finite(ma)||!finite(fa)||!names[dir])throw Error('Cabeça não localizada com segurança.');
 const ratio=fa.span/ma.span,angle=(fa.angle||0)-(ma.angle||0);
 if(ratio<.70||ratio>1.40||Math.abs(angle)>Math.PI/5)throw Error('Diferença de geometria muito grande; confira os mapas de cabeça.');
 const base=around(ma,fa,ratio,angle);let result={...base,method:'contorno e eixo da cabeça',review:true,pairs:0,rms:null},mp={},fp={};
 if(landmarks){
  const seed=a=>({bounds:{x:a.cx-a.span*.5,y:a.top,w:a.span,h:a.span},points:{head_top:{x:a.cx,y:a.top}},headWidth:a.span});
  const d=names[dir];mp=landmarks.body(male,seed(ma),d);fp=landmarks.body(female,seed(fa),d);
  const seen=new Set(),pairs=[];
  for(const k of landmarks.activeKeys(d)){
   if(seen.has(k))continue;seen.add(k);const a=mp[k],b=fp[k];
   if(!a?.visible||!b?.visible||Math.min(a.confidence||0,b.confidence||0)<.4)continue;
   const q=apply(base,a.x,a.y);
   if(Math.hypot(q.x-b.x,q.y-b.y)>fa.span*.25)continue;
   pairs.push([k,k,k.startsWith('eye_')?1.5:k.includes('top_center')?2:1]);
  }
  if(pairs.length>=4){try{const t=landmarks.solve(fp,mp,d,pairs),top=apply(t,ma.cx,ma.top),baseline=apply(base,ma.cx,ma.top);if(t.scale>=.70&&t.scale<=1.40&&Math.abs(t.rot)<=30&&Math.abs(t.scale-ratio)<=.20&&Math.hypot(top.x-baseline.x,top.y-baseline.y)<=fa.span*.17&&t.rms<=fa.span*.10)result={...t,method:'contorno + pontos anatômicos correspondentes',review:true};}catch{}}
 }
 return {...result,maleHead:ma,femaleHead:fa,maleEyes:['eye_left','eye_right'].map(k=>mp[k]).filter(p=>p?.visible&&p.confidence>=.4),femaleEyes:['eye_left','eye_right'].map(k=>fp[k]).filter(p=>p?.visible&&p.confidence>=.4)};
}
function tweak(t,dx=0,dy=0,scale=1,angle=0){if(![dx,dy,scale,angle].every(Number.isFinite)||Math.abs(dx)>150||Math.abs(dy)>150||scale<.65||scale>1.5||Math.abs(angle)>45)throw Error('Ajuste fora do limite.');const c=t.femaleHead,rad=angle*Math.PI/180,C=scale*Math.cos(rad),D=scale*Math.sin(rad),ox=t.tx-c.cx,oy=t.ty-c.top;return {...t,A:C*t.A-D*t.B,B:D*t.A+C*t.B,tx:c.cx+C*ox-D*oy+dx,ty:c.top+D*ox+C*oy+dy};}
function audit(layer,body,w,h,t){let count=0,contact=0,edges=0,low=0;const a=t.femaleHead,limit=a.top+a.span*1.15;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(layer[i+3]<32)continue;count++;if(body[i+3]>=32)contact++;if(y>limit)low++;if(x===0||y===0||x===w-1||y===h-1)edges++;}const eyeCoverage=t.femaleEyes.map(p=>{const x=clamp(Math.round(p.x),0,w-1),y=clamp(Math.round(p.y),0,h-1);return layer[(y*w+x)*4+3]>=128;});return {count,contact,edges,low,eyeCoverage,ok:count>0&&contact>=count*.06&&low<=count*.20&&edges===0&&!eyeCoverage.some(Boolean)};}
function bounds(im){let l=im.width,r=-1,t=im.height,b=-1;for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++)if(im.data[(y*im.width+x)*4+3]){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}if(r<l)throw Error('Camada masculina vazia.');return {l,r,t,b};}
function clipped(box,t,w,h){return [box.l,box.r+1].some(x=>[box.t,box.b+1].some(y=>{const q=apply(t,x,y);return q.x<0||q.y<0||q.x>w||q.y>h;}));}
const api={geometry,tweak,apply,audit,bounds,clipped};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaHelmetTransfer=api;
})(typeof window==='undefined'?globalThis:window);
