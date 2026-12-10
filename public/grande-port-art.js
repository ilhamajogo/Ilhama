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

// Static hand-drawn pixel-scale maritime structures. Cache each reusable sprite.
const structureCache=new Map();
function structure(id){
 if(structureCache.has(id))return structureCache.get(id);
 const dims={port_reception:[166,128],port_shelter:[154,115],port_beacon:[70,198],port_net:[64,42],port_sign:[64,58]}[id];if(!dims)return null;
 const c=document.createElement('canvas');c.width=dims[0];c.height=dims[1];const g=c.getContext('2d'),W=c.width,H=c.height;g.imageSmoothingEnabled=false;
 const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
 const poly=(points,col,outline)=>{g.beginPath();g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.closePath();g.fillStyle=col;g.fill();if(outline){g.strokeStyle=outline;g.lineWidth=1.5;g.stroke();}};
 const line=(x,y,x2,y2,col,w=1)=>{g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.strokeStyle=col;g.lineWidth=w;g.stroke();};
 const shadow=(x,y,w,h)=>{g.fillStyle='#1b2a2060';g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill();};
 const beam=(x,y,w,h)=>{rect(x,y,w,h,'#4d3525');rect(x+1,y,w-2,h-1,'#956c42');rect(x+2,y,2,h-2,'#c19a62');};
 const stoneWall=(x,y,w,h)=>{rect(x,y,w,h,'#6c6251');for(let j=0;j<Math.ceil(h/9);j++)for(let i=-1;i<Math.ceil(w/15);i++){const px=x+i*15+(j%2)*7,py=y+j*9,x0=Math.max(x,px+1),x1=Math.min(x+w,px+14),hh=Math.min(8,y+h-py);if(x1<=x0||hh<=0)continue;rect(x0,py,x1-x0,hh,stones[Math.floor(rnd(i,j,3)*stones.length)]);rect(x0,py,x1-x0,1,'#d2c0a0');}};
 const roof=(l,t,r,base)=>{const mid=(l+r)/2, ridge=t,front=base;poly([[l,front],[mid,ridge],[r,front],[r-5,front+5],[l+5,front+5]],'#533726');poly([[l+2,front-2],[mid,ridge+2],[mid,front-2]],'#a66b3b');poly([[mid,ridge+2],[r-2,front-2],[mid,front-2]],'#83502f');for(let yy=ridge+8;yy<front-1;yy+=6){const frac=(yy-ridge)/(front-ridge),a=mid-(mid-l)*frac,b=mid+(r-mid)*frac;line(a+2,yy,b-2,yy,'#68412c');for(let x=Math.ceil(a+4);x<b-4;x+=10)line(x,yy-3,x+1,yy,'#c58b51');}line(l+1,front, r-1,front,'#d29b61',3);line(mid,ridge+2,mid,front-1,'#d3a16b',2);};
 if(id==='port_reception'){
 shadow(W/2,H-5,77,7);rect(15,58,136,60,'#574130');stoneWall(19,90,128,26);
 for(let x=19;x<147;x+=10){rect(x,58,9,32,wood[Math.floor(rnd(x,7)*wood.length)]);rect(x,58,1,32,'#d3a168');}
 for(const x of [16,75,144])beam(x,55,7,63);rect(18,89,128,4,'#654529');
 rect(69,78,28,39,'#382c22');rect(73,81,20,35,'#83582f');for(let x=76;x<93;x+=5)line(x,82,x,115,'#543a27');rect(88,99,3,3,'#d1ab62');rect(63,117,40,5,'#88775e');
 for(const x of [34,112]){rect(x-3,69,25,22,'#5b3b24');rect(x,72,19,15,'#416365');rect(x+2,73,15,3,'#9eb7a0');line(x+9,72,x+9,87,'#c5a57c',2);line(x,80,x+18,80,'#c5a57c');}
 roof(5,10,161,62);rect(56,64,54,12,'#4d3724');rect(58,65,50,9,'#ad8250');g.fillStyle='#fff0bd';g.font='bold 7px monospace';g.textAlign='center';g.fillText('RECEPÇÃO',83,73);
 }
 if(id==='port_shelter'){
 shadow(W/2,H-5,71,7);rect(13,100,128,8,'#694726');for(let i=0;i<12;i++)rect(15+i*10,100,8,5,wood[i%wood.length]);for(const x of [18,69,129])beam(x,42,7,61);rect(28,80,97,7,'#936c43');beam(34,87,5,15);beam(115,87,5,15);
 rect(39,65,29,11,'#92714c');for(let x=43;x<65;x+=7)line(x,65,x,75,'#53422e');rect(89,69,23,10,'#637e77');line(89,69,111,78,'#c7d5c2');roof(4,7,150,51);
 }
 if(id==='port_beacon'){
 shadow(35,H-5,27,7);poly([[10,190],[60,190],[52,54],[18,54]],'#5a5347');for(let y=58;y<189;y+=10){const f=(y-54)/136,l=Math.round(18-8*f),r=Math.round(52+8*f);stoneWall(l,y,r-l,Math.min(10,189-y));}
 poly([[14,190],[24,57],[29,57],[24,190]],'#e4d3b226');rect(10,190,50,4,'#736552');rect(27,164,15,26,'#3e3025');rect(30,166,9,24,'#9b6b3b');rect(32,112,7,11,'#463b2d');rect(12,46,46,9,'#5b3c26');rect(15,43,40,5,'#ba8f54');rect(19,18,32,25,'#533f2d');
 rect(22,21,26,19,'#dda448');rect(25,24,20,13,'#ffe2a0');rect(31,22,3,18,'#74512d');rect(40,22,3,18,'#74512d');poly([[12,19],[35,1],[58,19],[53,23],[17,23]],'#975b38','#4e3929');line(35,4,35,19,'#cc9d5c',2);
 }
 if(id==='port_net'){
 shadow(32,38,29,4);beam(5,5,5,33);beam(54,5,5,33);line(7,9,57,9,'#c1a578',2);for(let x=9;x<=53;x+=7){line(x,10,Math.min(55,x+18),35,'#b99d6b');line(x,10,Math.max(8,x-18),35,'#d5bb87');}line(8,35,55,35,'#77603b',2);
 }
 if(id==='port_sign'){
 shadow(32,55,10,3);beam(28,10,8,44);poly([[3,12],[49,12],[61,21],[49,30],[3,30]],'#855b32','#4f3825');line(4,13,48,13,'#d1a56b',2);g.fillStyle='#f9e9bc';g.font='bold 8px monospace';g.textAlign='center';g.fillText('VILA',29,24);
 }
 structureCache.set(id,c);return c;
}

function prop(g,id,x,y,cell,tilt,now=0,reduced=false){
 const sprite=structure(id);if(sprite){const scale=cell/64;g.drawImage(sprite,Math.round(x+cell/2-sprite.width*scale/2),Math.round(y+cell*tilt-sprite.height*scale),Math.round(sprite.width*scale),Math.round(sprite.height*scale));return true;}
 if(!['port_lantern','port_rope'].includes(id))return false;
 const foot=y+cell*tilt;g.save();g.translate(x+cell/2,foot);g.scale(cell/64,cell/64);
 if(id==='port_rope'){g.fillStyle='#37291e55';g.beginPath();g.ellipse(1,-3,20,6,0,0,Math.PI*2);g.fill();for(let i=0;i<5;i++){g.beginPath();g.ellipse(0,-8,18-i*2.8,7-i*.95,-.12,0,Math.PI*2);g.lineWidth=2.8;g.strokeStyle='#65451f';g.stroke();g.lineWidth=1.4;g.strokeStyle='#d9b779';g.stroke();}g.beginPath();g.moveTo(2,-8);g.quadraticCurveTo(18,-4,23,-10);g.lineWidth=2;g.strokeStyle='#d4b17a';g.stroke();}
 else{g.fillStyle='#382b1c66';g.beginPath();g.ellipse(2,-2,11,5,0,0,Math.PI*2);g.fill();g.fillStyle='#4e321d';g.fillRect(-7,-83,11,83);g.fillStyle='#8f6036';g.fillRect(-5,-82,6,81);g.fillStyle='#c69a62';g.fillRect(-4,-81,2,78);g.fillStyle='#402d20';g.fillRect(-10,-87,31,8);g.fillStyle='#b9874c';g.fillRect(-10,-87,31,3);g.fillStyle='#d2aa70';g.fillRect(-8,-69,12,3);g.fillRect(-8,-65,12,2);g.fillStyle='#493721';g.fillRect(14,-81,2,10);
 const light=g.createRadialGradient(15,-60,1,15,-60,23);light.addColorStop(0,'rgba(255,185,64,.40)');light.addColorStop(1,'rgba(255,180,50,0)');g.fillStyle=light;g.fillRect(-9,-84,48,48);
 g.fillStyle='#38271d';g.fillRect(8,-71,15,23);g.fillStyle='#ba792b';g.fillRect(10,-69,11,18);g.fillStyle='#ffb343';g.fillRect(12,-67,7,14);g.fillStyle='#fff0a1';g.fillRect(14,-64+(reduced?0:Math.sin(now/190)),3,10);g.fillStyle='#422c20';g.fillRect(7,-73,17,4);g.fillRect(7,-51,17,4);g.fillRect(14,-69,1,18);}
 g.restore();return true;}
root.IlhamaPortArt={stone,deck,post,prop};
})(window);