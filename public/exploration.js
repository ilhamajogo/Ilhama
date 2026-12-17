/* Local exploration radar and bounded camera. No world-wide overview. */
(function(root){'use strict';
const SIZE=40,RADIUS=3,WINDOW=13,MIN=5,MAX=9,DEFAULT=7,MAX_AXIS=16;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function zoom(view,delta){return clamp(view+delta,MIN,MAX);}
function viewport(view,width,height,tilt=.75,cell=64){
 const ratio=clamp(width/Math.max(1,height),.25,5),v=clamp(view,MIN,MAX);
 let cols=ratio>=1?v*ratio*tilt:v,rows=cols/(ratio*tilt);
 cols*=Math.min(1,MAX_AXIS/Math.max(cols,rows));
 const w=Math.max(cell,Math.round(cell*cols)),h=Math.max(48,Math.round(w/ratio));
 return {width:w,height:h,cols:w/cell,rows:h/(cell*tilt)};
}
function valid(x,y,size=SIZE){return Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<size&&y<size;}
function reveal(seen,x,y){const size=Math.sqrt(seen.length);if(!valid(x,y,size))return false;let changed=false;for(let dy=-RADIUS;dy<=RADIUS;dy++)for(let dx=-RADIUS;dx<=RADIUS;dx++){if(dx*dx+dy*dy>RADIUS*RADIUS||!valid(x+dx,y+dy,size))continue;const i=(y+dy)*size+x+dx;if(!seen[i]){seen[i]=1;changed=true;}}return changed;}
function storageKey(id){return 'ilhama-explored-tutorial-compact-v1:'+id;}
function load(storage,id,size=SIZE){const seen=new Uint8Array(size*size);try{const raw=storage.getItem(storageKey(id));if(typeof raw==='string'&&raw.length===seen.length&&/^[01]+$/.test(raw))for(let i=0;i<seen.length;i++)seen[i]=raw.charCodeAt(i)-48;}catch{}return seen;}
function save(storage,id,seen){try{storage.setItem(storageKey(id),Array.from(seen).join(''));return true;}catch{return false;}}
const palette={water:'#31596c',sand:'#b6a477',forest:'#536c43',grass:'#677a4a',dirt:'#8b7350',rock:'#777d78'};
function tilesAround(seen,tiles,x,y){const size=Math.sqrt(tiles.length),half=(WINDOW-1)/2,out=[];for(let dy=-half;dy<=half;dy++)for(let dx=-half;dx<=half;dx++){const tx=x+dx,ty=y+dy,i=ty*size+tx;out.push({dx,dy,color:valid(tx,ty,size)&&seen[i]?(palette[tiles[i]]||'#555c47'):'#18231e'});}return out;}
function draw(g,seen,tiles,x,y,dir){if(!valid(x,y,Math.sqrt(tiles.length)))return;const cell=8,half=(WINDOW-1)/2,center=(half+.5)*cell;g.clearRect(0,0,WINDOW*cell,WINDOW*cell);for(const t of tilesAround(seen,tiles,x,y)){g.fillStyle=t.color;g.fillRect((t.dx+half)*cell,(t.dy+half)*cell,cell,cell);}g.save();g.translate(center,center);g.rotate(({up:0,right:Math.PI/2,down:Math.PI,left:-Math.PI/2})[dir]||0);g.beginPath();g.moveTo(0,-5);g.lineTo(4,4);g.lineTo(0,2);g.lineTo(-4,4);g.closePath();g.lineWidth=1.5;g.strokeStyle='#18231e';g.stroke();g.fillStyle='#f5db91';g.fill();g.restore();}
const api={SIZE,RADIUS,WINDOW,MIN,MAX,DEFAULT,MAX_AXIS,zoom,viewport,reveal,load,save,tilesAround,draw};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaExploration=api;
})(typeof window==='undefined'?globalThis:window);
