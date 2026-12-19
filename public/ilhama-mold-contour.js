(function(root){'use strict';
// Segment the image inside a broad search zone. The polygon provides only
// approximate foreground/background seeds. The output is a new pixel boundary.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function area(p){return p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0];},0)/2;}
function segmentDist(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);}
function inside(x,y,p){let z=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])z=!z;}return z;}
function simple(p){const o=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);for(let i=0;i<p.length;i++)for(let j=i+2;j<p.length;j++){if(i===0&&j===p.length-1)continue;const a=p[i],b=p[(i+1)%p.length],c=p[j],d=p[(j+1)%p.length];if(o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0)return false;}return true;}
function simplify(p,tol){let q=p.slice(),changed=true;while(changed&&q.length>3){changed=false;for(let i=0;i<q.length;i++){const a=q[(i+q.length-1)%q.length],b=q[i],c=q[(i+1)%q.length];if(segmentDist(b[0],b[1],a,c)<=tol){q.splice(i,1);changed=true;break;}}}return q;}
function contrast(im,a,b){const d=im.data,i=a*4,j=b*4,x=d[i+3]/255,y=d[j+3]/255;return Math.max(Math.abs(x-y),Math.min(1,Math.min(x,y)*(Math.abs(d[i]-d[j])+Math.abs(d[i+1]-d[j+1])+Math.abs(d[i+2]-d[j+2]))/255));}
// Integer-capacity Dinic max-flow, compact adjacency lists.
function graph(n){const head=new Int32Array(n).fill(-1),to=new Int32Array(n*14+64),next=new Int32Array(to.length),cap=new Int32Array(to.length),level=new Int32Array(n),work=new Int32Array(n),queue=new Int32Array(n);let m=0;
 function add(a,b,c,d=0){if(m+2>to.length)throw Error('Área muito grande');to[m]=b;cap[m]=c;next[m]=head[a];head[a]=m++;to[m]=a;cap[m]=d;next[m]=head[b];head[b]=m++;}
 function bfs(s,t){level.fill(-1);let a=0,b=1;queue[0]=s;level[s]=0;while(a<b){const v=queue[a++];for(let e=head[v];e>=0;e=next[e])if(cap[e]>0&&level[to[e]]<0){level[to[e]]=level[v]+1;queue[b++]=to[e];}}return level[t]>=0;}
 function push(v,t,f){if(v===t)return f;for(let e=work[v];e>=0;e=work[v]=next[e])if(cap[e]>0&&level[to[e]]===level[v]+1){const q=push(to[e],t,Math.min(f,cap[e]));if(q){cap[e]-=q;cap[e^1]+=q;return q;}}return 0;}
 function solve(s,t){let passes=0;while(bfs(s,t)){if(++passes>1500)throw Error('Separação inconclusiva');work.set(head);while(push(s,t,1000000000));}return level;}
 return {add,solve};
}
function outline(mask,w,h){const stride=w+1,edges=new Map(),add=(x,y,u,v)=>{const a=y*stride+x,b=v*stride+u;if(!edges.has(a))edges.set(a,[]);edges.get(a).push(b);};
 const on=(x,y)=>x>=0&&x<w&&y>=0&&y<h&&mask[y*w+x];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(on(x,y)){if(!on(x,y-1))add(x,y,x+1,y);if(!on(x+1,y))add(x+1,y,x+1,y+1);if(!on(x,y+1))add(x+1,y+1,x,y+1);if(!on(x-1,y))add(x,y+1,x,y);}
 let best=null;while(edges.size){const start=edges.keys().next().value;let v=start,p=[],closed=false;for(let k=0;k<=4*w*h;k++){p.push([v%stride,Math.floor(v/stride)]);const out=edges.get(v);if(!out?.length)break;const n=out.pop();if(!out.length)edges.delete(v);v=n;if(v===start){closed=true;break;}}if(!closed){edges.delete(start);continue;}if(p.length>=3&&(!best||Math.abs(area(p))>Math.abs(area(best))))best=p;}return best;
}
function refine(im,polygon,options={}){const original=polygon.map(p=>p.slice()),fallback=reason=>({polygon:original,changed:false,supported:0,reason});try{
 if(original.length<3||original.length>80||!simple(original)||Math.abs(area(original))<3)return fallback('Marque uma área fechada aproximada.');
 const xs=original.map(p=>p[0]),ys=original.map(p=>p[1]),span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)),r=clamp(Math.round(options.radius||span*.24),5,42),l=clamp(Math.floor(Math.min(...xs)-r-2),0,im.width-1),t=clamp(Math.floor(Math.min(...ys)-r-2),0,im.height-1),right=clamp(Math.ceil(Math.max(...xs)+r+2),0,im.width-1),bottom=clamp(Math.ceil(Math.max(...ys)+r+2),0,im.height-1),w=right-l+1,h=bottom-t+1,n=w*h;
 if(n>100000)return fallback('Região grande demais para rastrear com precisão no navegador.');
 const guide=new Uint8Array(n),signed=new Float32Array(n),opaque=new Uint8Array(n),pix=new Int32Array(n);let deepest=-1,deep=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x,xx=l+x,yy=t+y,i=yy*im.width+xx;pix[k]=i;opaque[k]=im.data[i*4+3]>=96?1:0;const yes=inside(xx+.5,yy+.5,original);guide[k]=yes?1:0;let d=Infinity;for(let j=0;j<original.length;j++)d=Math.min(d,segmentDist(xx+.5,yy+.5,original[j],original[(j+1)%original.length]));signed[k]=yes?d:-d;if(yes&&opaque[k]&&d>deep){deep=d;deepest=k;}}
 if(deepest<0)return fallback('Nenhum pixel da sprite dentro da marcação.');
 const g=graph(n+2),S=n,T=n+1,INF=1000000;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x,d=signed[k],a=opaque[k],border=x===0||y===0||x===w-1||y===h-1;
  // Outer/background seeds and an interior core. Within the search band
  // image discontinuities dominate; a very small unary prior limits leaks.
  let src=0,sink=0;if(!a||border||d<-r)sink=INF;else if(k===deepest||d>Math.min(r*.8,deep*.76))src=INF;else if(d>0)src=Math.round(1+4*d/r);else sink=Math.round(1+4*(-d)/r);
  if(src)g.add(S,k,src);if(sink)g.add(k,T,sink);
  for(const q of [x+1<w?k+1:-1,y+1<h?k+w:-1])if(q>=0){const edge=contrast(im,pix[k],pix[q]),cost=Math.max(1,Math.round(6+240*Math.exp(-7*edge)));g.add(k,q,cost,cost);}
 }
 const levels=g.solve(S,T),mask=new Uint8Array(n),seen=new Uint8Array(n),queue=new Int32Array(n);let total=0;for(let i=0;i<n;i++)if(levels[i]>=0&&opaque[i])mask[i]=1;
 // Retain only the component containing the selected interior seed.
 let a=0,b=1;queue[0]=deepest;seen[deepest]=1;while(a<b){const k=queue[a++],x=k%w,y=Math.floor(k/w);for(const q of [x?k-1:-1,x+1<w?k+1:-1,y?k-w:-1,y+1<h?k+w:-1])if(q>=0&&mask[q]&&!seen[q]){seen[q]=1;queue[b++]=q;}}for(let k=0;k<n;k++){mask[k]&=seen[k];total+=mask[k];}
 if(total<3)return fallback('Não foi possível separar a região.');
 function quality(m){let good=0,count=0,sum=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x;for(const q of [x+1<w?k+1:-1,y+1<h?k+w:-1])if(q>=0&&m[k]!==m[q]){const e=contrast(im,pix[k],pix[q]);count++;sum+=e;if(e>.22)good++;}}return {support:count?good/count:0,mean:count?sum/count:0};}
 const old=quality(guide),now=quality(mask);if(now.support<.38||now.mean<old.mean+.025&&now.support<old.support+.07)return fallback('Traços insuficientes para melhorar o contorno com segurança.');
 let p=outline(mask,w,h);if(!p)return fallback('Não foi encontrado um contorno fechado.');p=p.map(([x,y])=>[clamp(x+l,0,im.width-1),clamp(y+t,0,im.height-1)]);
 // Simplify only the extracted pixel contour, never the user's path.
 let tol=.55,q=simplify(p,tol);while(q.length>80&&tol<3){tol+=.25;q=simplify(p,tol);}const ratio=Math.abs(area(q)/area(original));if(q.length<3||q.length>80||!simple(q)||ratio<.45||ratio>2.2)return fallback('Separação ambígua; reduza o alcance ou marque novamente.');
 if(area(q)*area(original)<0)q.reverse();
 return {polygon:q,changed:true,supported:Math.round(now.support*100),radius:r,method:'image-region-cut',reason:'Novo contorno extraído dos pixels e traços da sprite. Confira as divisões internas.'};
 }catch(e){return fallback('Rastreamento inconclusivo: '+e.message);}}
const api={refine,area};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaMoldContour=api;
})(typeof window==='undefined'?globalThis:window);