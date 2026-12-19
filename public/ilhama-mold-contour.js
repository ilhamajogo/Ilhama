(function(root){'use strict';
// A small, local edge snap. Input is a user-selected polygon, not a detected
// body part. No image pixels are changed and weak or ambiguous edges are left alone.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function area(p){return p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0];},0)/2;}
function orient(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
function simple(p){for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];for(let j=i+2;j<p.length;j++){if(i===0&&j===p.length-1)continue;const c=p[j],d=p[(j+1)%p.length];if(orient(a,b,c)*orient(a,b,d)<0&&orient(c,d,a)*orient(c,d,b)<0)return false;}}return true;}
function clean(p){return p.filter((v,i)=>i===0||dist(v,p[i-1])>.01).filter((v,i,a)=>i!==a.length-1||dist(v,a[0])>.01);}
function densify(p){const lengths=p.map((v,i)=>dist(v,p[(i+1)%p.length])),total=lengths.reduce((a,b)=>a+b,0);let step=Math.max(5,total/Math.max(1,80-p.length));const out=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],n=Math.max(1,Math.ceil(lengths[i]/step));for(let j=0;j<n;j++)out.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);}return out.length>80?p.map(v=>v.slice()):out;}
function pixel(im,x,y){x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=im.width||y>=im.height)return [0,0,0,0];const i=(y*im.width+x)*4;return [im.data[i],im.data[i+1],im.data[i+2],im.data[i+3]];}
function contrast(a,b){const x=a[3]/255,y=b[3]/255,alpha=Math.abs(x-y);const rgb=Math.min(x,y)*(Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2]))/765;return Math.max(alpha,Math.min(1,rgb*2.1));}
function edge(im,x,y,nx,ny){let s=0;for(const t of [-2,0,2]){const u=x-ny*t,v=y+nx*t;s+=contrast(pixel(im,u-nx*1.5,v-ny*1.5),pixel(im,u+nx*1.5,v+ny*1.5));}return s/3;}
// Simplify a chain only when its deviation is below one pixel. Preserve
// the user vertices as anchors (particularly at wrists and shared seams).
function simplify(p,tol=1){let q=p.slice(),changed=true;while(changed&&q.length>3){changed=false;for(let i=0;i<q.length;i++){const a=q[(i+q.length-1)%q.length],b=q[i],c=q[(i+1)%q.length],l=dist(a,c);if(!l)continue;const t=((b[0]-a[0])*(c[0]-a[0])+(b[1]-a[1])*(c[1]-a[1]))/(l*l);if(t<0||t>1)continue;const err=dist(b,[a[0]+t*(c[0]-a[0]),a[1]+t*(c[1]-a[1])]);if(err<=tol){q.splice(i,1);changed=true;break;}}}return q;}
function roughness(p){let s=0;for(let i=0;i<p.length;i++){const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length],u=dist(a,b),v=dist(b,c);if(u&&v)s+=Math.acos(clamp(((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))/(u*v),-1,1));}return s;}
function perimeter(p){return p.reduce((s,a,i)=>s+dist(a,p[(i+1)%p.length]),0);}
function refine(im,polygon,options={}){
 const original=clean(polygon.map(p=>p.slice())),fallback=(reason)=>({polygon:polygon.map(p=>p.slice()),changed:false,supported:0,reason});
 if(original.length<3||original.length>80||!simple(original)||Math.abs(area(original))<3)return fallback('Contorno precisa de correção manual.');
 const p=densify(original),n=p.length,rad=clamp(Math.round(options.radius||Math.max(3,Math.min(6,Math.sqrt(Math.abs(area(original)))*.065))),2,8),K=2*rad+1;
 const candidates=p.map((v,i)=>{const prev=p[(i+n-1)%n],next=p[(i+1)%n],tx=next[0]-prev[0],ty=next[1]-prev[1],len=Math.hypot(tx,ty)||1,nx=-ty/len,ny=tx/len;
 return Array.from({length:K},(_,j)=>{const d=j-rad,x=clamp(v[0]+nx*d,0,im.width-1),y=clamp(v[1]+ny*d,0,im.height-1),e=edge(im,x,y,nx,ny);return {x,y,d,e,score:e<.23?(d===0?0:-.12-Math.abs(d)*.04):e-.075*Math.abs(d)};});});
 // Cyclic dynamic program: prefer coherent changes along an edge instead of
 // jumping from one nearby line to another. Anchor the first point softly.
 let best=null;
 for(let start=0;start<K;start++){
  let values=Array(K).fill(-Infinity);values[start]=candidates[0][start].score;const back=[];
  for(let i=1;i<n;i++){const next=Array(K).fill(-Infinity),row=Array(K).fill(-1);for(let j=0;j<K;j++)for(let k=0;k<K;k++){if(Math.abs(j-k)>Math.max(3,Math.ceil(rad*.75)))continue;const v=values[k]+candidates[i][j].score-.14*Math.abs(j-k);if(v>next[j]){next[j]=v;row[j]=k;}}values=next;back.push(row);}
  for(let end=0;end<K;end++){const score=values[end]-.14*Math.abs(end-start);if(!Number.isFinite(score)||Math.abs(end-start)>Math.max(3,Math.ceil(rad*.75))||best&&score<=best.score)continue;const idx=Array(n);idx[n-1]=end;for(let i=n-1;i>0;i--)idx[i-1]=back[i-1][idx[i]];if(idx[0]===start)best={score,idx};}
 }
 if(!best)return fallback('Sem contorno estável.');
 let supported=0,moved=0;
 // Do not selectively jump individual points to edges after solving. Blend
 // the coherent displacement field, then smooth its vectors cyclically.
 const offsets=p.map((v,i)=>{const c=candidates[i][best.idx[i]],z=candidates[i][rad];if(c.e>=.30)supported++;const confidence=clamp((c.e-.20)/.25,0,1),gain=clamp((c.e-z.e)/.22,0,1),weight=confidence*gain;return [(c.x-v[0])*weight,(c.y-v[1])*weight];});
 let smooth=offsets;
 for(let pass=0;pass<3;pass++)smooth=smooth.map((v,i)=>{const a=smooth[(i+n-1)%n],b=smooth[(i+1)%n];return [(a[0]+2*v[0]+b[0])/4,(a[1]+2*v[1]+b[1])/4];});
 const raw=p.map((v,i)=>{const d=smooth[i];if(Math.hypot(...d)>=.65)moved++;return [Math.round(clamp(v[0]+d[0],0,im.width-1)),Math.round(clamp(v[1]+d[1],0,im.height-1))];});
 const q=simplify(clean(raw),1.35),ratio=Math.abs(area(q)/area(original));
 // If the contour gains too much angular noise or perimeter, reject the
 // whole attempt instead of keeping an uneven chain.
 if(!moved||supported/n<.35||q.length<3||q.length>80||!simple(q)||area(q)*area(original)<=0||ratio<.78||ratio>1.30||roughness(q)>roughness(original)+1.6||perimeter(q)>perimeter(original)*1.16)return fallback('Borda ambígua ou contorno irregular: mantida a marcação manual.');
 if(JSON.stringify(q)===JSON.stringify(original))return fallback('Contorno já regular.');
 return {polygon:q,changed:true,supported:Math.round(100*supported/n),moved,radius:rad,reason:'Contorno suavizado e ajustado às bordas próximas; confira as divisões internas.'};
}
const api={refine,area};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaMoldContour=api;
})(typeof window==='undefined'?globalThis:window);