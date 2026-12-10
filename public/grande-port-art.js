/* Rustic modular surfaces, world-aligned and cached for mobile. */
(function(root){'use strict';
const cache=new Map(),rnd=(x,y,k=0)=>{const v=Math.sin(x*127.1+y*311.7+k*71.7)*43758.5453;return v-Math.floor(v);};
const wood=['#916038','#a97744','#bc8c53','#a46e3e','#c2965b','#98683b'];
const stones=['#a18c70','#b5a083','#c2ae90','#96846c','#baa68b','#aa977b'];
function texture(type,x,y){const key=type+':'+x+':'+y;if(cache.has(key))return cache.get(key);const c=document.createElement('canvas');c.width=64;c.height=48;const g=c.getContext('2d');g.imageSmoothingEnabled=false;
 if(type==='wood'){g.fillStyle='#61432a';g.fillRect(0,0,64,48);for(let j=0;j<6;j++){const row=y*6+j,yy=j*8,shift=Math.floor(rnd(0,row,8)*32);g.fillStyle=wood[Math.floor(rnd(Math.floor(x/2),row)*wood.length)];g.fillRect(0,yy+1,64,6);g.fillStyle='#ddb27a';g.fillRect(0,yy+1,64,1);g.fillStyle='#78502e';g.fillRect(0,yy+6,64,1);for(let k=0;k<15;k++){const xx=Math.floor(rnd(x,row,k+21)*64),yy2=yy+2+Math.floor(rnd(x,row,k+80)*4);g.fillStyle=k%3?'#5d39232b':'#f9d39a48';g.fillRect(xx,yy2,Math.min(64-xx,3+Math.floor(rnd(x,row,k+12)*14)),1);}for(let xx=shift-(x%2)*32;xx<64;xx+=64){if(xx<0)continue;g.fillStyle='#523922';g.fillRect(xx,yy+1,1,6);g.fillRect(xx+2,yy+2,1,2);g.fillRect(xx-3,yy+2,1,2);}}}
 else{g.fillStyle='#635341';g.fillRect(0,0,64,48);for(let j=0;j<6;j++){const row=y*6+j,yy=j*8;for(let i=-1;i<7;i++){const xx=i*11+(row%2)*5,ix=x*6+i,r=rnd(ix,row);g.fillStyle=stones[Math.floor(r*stones.length)];g.beginPath();g.moveTo(xx+2,yy+1);g.lineTo(xx+8,yy+1);g.lineTo(xx+10,yy+3);g.lineTo(xx+9,yy+6);g.lineTo(xx+2,yy+7);g.lineTo(xx,yy+5);g.lineTo(xx,yy+3);g.closePath();g.fill();g.fillStyle='#e2cdb040';g.fillRect(xx+2,yy+1,6,1);g.fillStyle='#493e3344';g.fillRect(xx+2,yy+6,6,1);g.fillStyle='#f8e6c22b';g.fillRect(xx+3,yy+3,3,1);}}}
 if(cache.size>=300)cache.delete(cache.keys().next().value);cache.set(key,c);return c;}
function stone(g,x,y,cell,tilt,p){g.drawImage(texture('stone',p.x,p.y),Math.round(x),Math.round(y),Math.ceil(cell),Math.ceil(cell*tilt));}
function deck(g,x,y,cell,tilt,p,edge){const h=cell*tilt;if(edge.s){g.fillStyle='#412b1a';g.fillRect(x,y+h-1,cell,cell*.19);g.fillStyle='#8f6238';g.fillRect(x,y+h-1,cell,cell*.055);g.fillStyle='#624326';for(const f of [.12,.84])g.fillRect(x+cell*f,y+h,cell*.09,cell*.36);}g.drawImage(texture('wood',p.x,p.y),Math.round(x),Math.round(y),Math.ceil(cell),Math.ceil(h));if(edge.w||edge.e){g.fillStyle='#644226';g.fillRect(edge.w?x:x+cell-3,y,3,h);}}
function post(g,x,y,cell,tilt,p,edge){const h=cell*tilt;const pole=(px,py)=>{const w=cell*.11,ph=cell*.36;g.fillStyle='#432d1c';g.fillRect(px-w*.5,py-ph,w,ph+3);g.fillStyle='#9d6e3a';g.fillRect(px-w*.35,py-ph,w*.58,ph);g.fillStyle='#e2b478';g.fillRect(px-w*.5,py-ph-2,w,3);g.fillStyle='#d9bb82';g.fillRect(px-w*.5,py-ph*.64,w,2);};
 const rope=(ax,ay,bx,by)=>{g.beginPath();g.moveTo(ax,ay-cell*.24);g.quadraticCurveTo((ax+bx)/2,(ay+by)/2-cell*.09,bx,by-cell*.24);g.lineWidth=2.5;g.strokeStyle='#5a3a23';g.stroke();g.lineWidth=1.15;g.strokeStyle='#d9bf8b';g.stroke();};
 // Railings only on outer waterfront boundaries, never across land approaches.
 if(edge.s&&p.x%2===0){rope(x+5,y+h,x+cell-5,y+h);pole(x+5,y+h);pole(x+cell-5,y+h);}
 if(edge.w&&p.y%2===0){rope(x+4,y+4,x+4,y+h-4);pole(x+4,y+4);pole(x+4,y+h-4);}
 if(edge.e&&p.y%2===0){rope(x+cell-4,y+4,x+cell-4,y+h-4);pole(x+cell-4,y+4);pole(x+cell-4,y+h-4);}
}
root.IlhamaPortArt={stone,deck,post};
})(window);