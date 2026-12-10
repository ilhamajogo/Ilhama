/* Rustic modular surfaces, world-aligned and cached for mobile. */
(function(root){'use strict';
const cache=new Map(),rnd=(x,y,k=0)=>{const v=Math.sin(x*127.1+y*311.7+k*71.7)*43758.5453;return v-Math.floor(v);};
const wood=['#916038','#a97744','#bc8c53','#a46e3e','#c2965b','#98683b'];
const stones=['#a18c70','#b5a083','#c2ae90','#96846c','#baa68b','#aa977b'];
function texture(type,x,y){const key=type+':'+x+':'+y;if(cache.has(key))return cache.get(key);const c=document.createElement('canvas');c.width=64;c.height=48;const g=c.getContext('2d');g.imageSmoothingEnabled=false;
 if(type==='wood'){
 g.fillStyle='#49321e';g.fillRect(0,0,64,48);
 for(let j=0;j<6;j++){const row=y*6+j,yy=j*8,offset=Math.floor(rnd(0,row,8)*110);
 for(let xx=0;xx<64;xx++){const wx=x*64+xx,board=Math.floor((wx+offset)/110),local=((wx+offset)%110+110)%110,r=rnd(board,row,2);
 if(local===0){g.fillStyle='#49301c';g.fillRect(xx,yy+1,1,6);continue;}
 g.fillStyle=wood[Math.floor(r*wood.length)];g.fillRect(xx,yy+1,1,6);
 g.fillStyle='#e5b575';g.fillRect(xx,yy+1,1,1);g.fillStyle='#704826';g.fillRect(xx,yy+6,1,1);
 for(let k=0;k<4;k++){const grain=Math.sin(wx*.11+row*1.7+k*1.6)+Math.sin(wx*.037+row*.9+k);if(grain>1.05){g.fillStyle='#56361f42';g.fillRect(xx,yy+2+k,1,1);}else if(grain<-.95){g.fillStyle='#f6d29a35';g.fillRect(xx,yy+2+k,1,1);}}
 if(local===3||local===106){g.fillStyle='#382d22';g.fillRect(xx,yy+2,1,1);g.fillRect(xx,yy+5,1,1);}
 if(local===Math.floor(25+r*55)){g.fillStyle='#654124';g.fillRect(xx-2,yy+3,5,2);g.fillStyle='#d1a068';g.fillRect(xx-1,yy+3,3,1);}
 }}
 }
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
function prop(g,id,x,y,cell,tilt,now=0,reduced=false){
 if(!['port_lantern','port_rope'].includes(id))return false;
 const foot=y+cell*tilt;g.save();g.translate(x+cell/2,foot);g.scale(cell/64,cell/64);
 if(id==='port_rope'){g.fillStyle='#37291e55';g.beginPath();g.ellipse(1,-3,20,6,0,0,Math.PI*2);g.fill();for(let i=0;i<5;i++){g.beginPath();g.ellipse(0,-8,18-i*2.8,7-i*.95,-.12,0,Math.PI*2);g.lineWidth=2.8;g.strokeStyle='#65451f';g.stroke();g.lineWidth=1.4;g.strokeStyle='#d9b779';g.stroke();}g.beginPath();g.moveTo(2,-8);g.quadraticCurveTo(18,-4,23,-10);g.lineWidth=2;g.strokeStyle='#d4b17a';g.stroke();}
 else{g.fillStyle='#382b1c66';g.beginPath();g.ellipse(2,-2,11,5,0,0,Math.PI*2);g.fill();g.fillStyle='#4e321d';g.fillRect(-7,-83,11,83);g.fillStyle='#8f6036';g.fillRect(-5,-82,6,81);g.fillStyle='#c69a62';g.fillRect(-4,-81,2,78);g.fillStyle='#402d20';g.fillRect(-10,-87,31,8);g.fillStyle='#b9874c';g.fillRect(-10,-87,31,3);g.fillStyle='#d2aa70';g.fillRect(-8,-69,12,3);g.fillRect(-8,-65,12,2);g.fillStyle='#493721';g.fillRect(14,-81,2,10);
 const light=g.createRadialGradient(15,-60,1,15,-60,23);light.addColorStop(0,'rgba(255,185,64,.40)');light.addColorStop(1,'rgba(255,180,50,0)');g.fillStyle=light;g.fillRect(-9,-84,48,48);
 g.fillStyle='#38271d';g.fillRect(8,-71,15,23);g.fillStyle='#ba792b';g.fillRect(10,-69,11,18);g.fillStyle='#ffb343';g.fillRect(12,-67,7,14);g.fillStyle='#fff0a1';g.fillRect(14,-64+(reduced?0:Math.sin(now/190)),3,10);g.fillStyle='#422c20';g.fillRect(7,-73,17,4);g.fillRect(7,-51,17,4);g.fillRect(14,-69,1,18);}
 g.restore();return true;}
root.IlhamaPortArt={stone,deck,post,prop};
})(window);