/* Ilhama original NPC collection. Standalone 48x64 pixel sprites.
 * These silhouettes and costume palettes are not derived from player atlases.
 * All coordinates are in a fixed sprite grid; feet anchor at (24,61).
 */
(function(root){'use strict';
const ids=['veteran','captain'],W=48,H=64,frames=new Map();
const designs={
 veteran:{id:'veteran',title:'Náufrago veterano',outline:'#332c25',skin:['#87583a','#b68051','#d5a575','#e8bc86'],hair:['#514a40','#80786a','#b8b1a0','#e1d8bf'],shirt:['#33483d','#506a4e','#74845b','#9b9c71'],coat:['#493626','#735035','#9d7446','#bf925a'],pants:['#393d37','#50584b','#707866'],boots:['#392d25','#644b35','#94734e'],accent:'#b98b4c'},
 captain:{id:'captain',title:'Capitão',outline:'#20282c',skin:['#80503b','#b17b52','#d4a071','#edbf8a'],hair:['#343335','#4b4944','#777367','#aaa293'],shirt:['#6d6251','#a49c80','#d1c6a3','#efe4c3'],coat:['#233744','#344d60','#4c6c7a','#6b8990'],pants:['#26363d','#3e5258','#647574'],boots:['#222b2e','#454749','#706c5d'],accent:'#c8a357'}
};
function pose(id,now=0,reduced=false){const t=reduced?0:((Math.floor(now)+(id==='captain'?1800:0))%9200+9200)%9200;return {frame:reduced?0:Math.floor(t/850)%2,side:!reduced&&t>=4300&&t<6500,gesture:!reduced&&t>=7100&&t<8150?1:0};}
function paint(g,id,p={frame:0,side:false,gesture:0}){
 const d=designs[id];if(!d)return false;const cap=id==='captain',o=d.outline,S=d.skin,Hr=d.hair,T=d.shirt,C=d.coat,P=d.pants,B=d.boots,shift=p.frame?1:0;
 const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
 const shape=(points,color)=>{g.fillStyle=color;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};
 const outline=(points,color)=>{shape(points,o);shape(color.points,color.fill);};
 // boots and staggered trouser legs
 shape([[12,42],[22,41],[25,49],[24,58],[10,58],[11,50]],o);
 shape([[25,42],[35,42],[36,51],[38,58],[25,58],[25,52]],o);
 rect(13,43,9,10,P[1]);rect(13,44,3,7,P[2]);rect(20,46,3,7,P[0]);rect(26,43,8,10,P[1]);rect(27,45,3,6,P[2]);rect(33,45,2,9,P[0]);
 shape([[11,51],[23,51],[24,57],[23,61],[8,61],[8,58],[11,56]],o);
 shape([[26,51],[35,51],[37,56],[41,58],[41,61],[25,61],[24,57]],o);
 rect(12,53,10,5,B[1]);rect(10,58,13,2,B[1]);rect(12,53,3,4,B[2]);rect(26,53,9,5,B[1]);rect(27,53,3,4,B[2]);rect(26,58,13,2,B[1]);rect(10,60,12,1,B[0]);rect(26,60,13,1,B[0]);
 g.save();g.translate(0,-shift);
 // body silhouette and sleeves, distinct broad coat versus rugged vest
 shape([[14,25],[20,23],[28,23],[35,26],[38,31],[40,41],[36,45],[34,43],[36,49],[26,50],[24,47],[22,49],[11,48],[13,42],[9,45],[6,42],[7,32]],o);
 shape([[15,27],[21,25],[27,25],[33,27],[35,34],[34,43],[34,47],[26,48],[24,45],[21,47],[13,47],[14,40],[12,34]],cap?C[1]:C[1]);
 shape([[17,26],[23,25],[29,26],[31,40],[27,44],[21,44],[17,40]],T[1]);
 rect(20,28,7,12,T[2]);rect(20,28,3,9,T[3]);
 if(!cap){for(const y of [30,34,38]){rect(18,y,11,2,T[0]);rect(20,y,6,1,T[1]);}}
 shape([[15,27],[19,26],[18,34],[21,42],[20,46],[14,46],[14,36]],C[2]);
 shape([[29,26],[33,28],[34,39],[33,47],[27,46],[29,39]],C[0]);
 rect(15,29,2,8,C[3]);rect(30,29,2,8,C[2]);
 // left sleeve and hand
 shape([[13,28],[8,32],[7,40],[10,43],[14,39],[15,32]],cap?C[1]:T[1]);
 rect(9,32,3,7,cap?C[2]:T[2]);rect(8,38,5,3,cap?d.accent:T[0]);rect(8,41,4,3,S[1]);rect(9,41,2,2,S[2]);
 // right arm, occasional greeting/adjusting hat
 if(p.gesture){shape([[34,28],[39,31],[42,24],[46,25],[44,34],[39,38],[34,34]],o);shape([[35,29],[39,33],[42,27],[44,28],[42,34],[39,36],[35,33]],cap?C[2]:T[1]);rect(42,23,4,4,S[2]);rect(43,22,2,3,S[3]);}
 else{shape([[34,28],[38,32],[39,40],[36,43],[32,39],[32,32]],cap?C[0]:T[0]);rect(34,32,3,7,cap?C[1]:T[1]);rect(34,38,4,2,cap?d.accent:T[2]);rect(35,41,3,3,S[1]);rect(35,41,2,2,S[2]);}
 // belt and individual outfit details
 rect(14,42,20,3,'#43382c');rect(15,42,18,1,'#8c6843');rect(22,42,5,3,d.accent);rect(23,43,3,1,o);
 if(cap){shape([[17,26],[21,28],[23,37],[18,34],[15,29]],C[3]);shape([[29,26],[26,29],[24,37],[30,34],[33,29]],C[2]);rect(16,28,5,2,d.accent);rect(29,28,5,2,d.accent);rect(17,31,1,2,d.accent);rect(30,31,1,2,d.accent);for(const y of [35,39,46]){rect(18,y,2,2,d.accent);rect(29,y,2,2,d.accent);}rect(29,41,3,1,d.accent);}
 else{rect(15,36,5,5,C[0]);rect(16,36,4,2,C[3]);rect(16,39,3,1,'#c3a675');rect(28,37,4,4,C[2]);rect(29,37,2,1,C[3]);shape([[18,25],[21,25],[26,30],[24,33],[19,29]],'#9a5638');rect(20,26,3,2,'#cb8253');}
 // neck, head, ears, beard and expressive eyes
 rect(20,22,9,5,o);rect(21,22,7,4,S[1]);rect(22,23,4,2,S[2]);
 shape([[17,8],[22,6],[30,7],[34,11],[35,17],[33,23],[29,26],[21,26],[16,22],[14,18],[14,12]],o);
 shape([[17,11],[21,8],[29,9],[32,12],[33,18],[30,23],[26,24],[20,23],[17,20],[16,15]],S[1]);
 shape([[18,12],[22,10],[27,10],[30,12],[29,18],[25,20],[19,19],[17,16]],S[2]);
 rect(18,13,3,3,S[3]);rect(16,17,2,3,S[1]);rect(32,16,2,3,S[0]);
 if(p.side){rect(23,14,3,1,Hr[0]);rect(25,15,2,2,o);rect(29,17,4,2,S[2]);rect(31,18,2,1,S[0]);}
 else{rect(18,14,4,1,Hr[0]);rect(26,14,4,1,Hr[0]);rect(19,15,2,2,o);rect(27,15,2,2,o);rect(20,15,1,1,S[3]);rect(28,15,1,1,S[3]);rect(23,16,2,3,S[0]);rect(23,16,1,2,S[3]);}
 if(cap){shape([[16,18],[19,19],[21,20],[25,19],[29,20],[32,18],[31,23],[27,25],[22,24],[18,23]],Hr[0]);rect(20,20,3,1,Hr[2]);rect(26,20,3,1,Hr[2]);rect(23,22,4,1,S[0]);}
 else{shape([[15,17],[18,18],[20,21],[23,20],[26,20],[29,19],[33,17],[32,23],[29,26],[25,28],[20,26],[17,23]],Hr[0]);shape([[18,19],[21,22],[25,21],[29,20],[30,23],[26,26],[22,25],[19,23]],Hr[1]);rect(20,22,2,3,Hr[2]);rect(26,22,2,3,Hr[2]);rect(23,24,2,2,Hr[3]);rect(22,20,5,1,Hr[0]);rect(23,21,3,1,S[0]);}
 // signature headwear; drawn into the same exclusive sprite, not an overlay on players
 if(cap){shape([[9,10],[13,7],[16,3],[21,2],[28,2],[33,4],[36,8],[40,10],[39,13],[9,13]],o);shape([[14,8],[17,4],[22,3],[28,3],[32,5],[34,9],[28,10],[19,10]],'#e0d3b3');rect(18,4,9,2,'#f2e5c4');rect(14,8,21,3,C[0]);rect(12,10,25,2,C[1]);rect(11,12,26,1,d.accent);rect(23,5,3,3,d.accent);rect(24,4,1,5,d.accent);rect(22,7,5,1,d.accent);}
 else{shape([[13,12],[14,7],[17,4],[24,3],[31,5],[35,9],[35,13],[31,12],[28,10],[23,11],[20,10],[16,13]],Hr[0]);shape([[15,8],[18,5],[24,4],[30,6],[32,9],[27,8],[23,9],[19,8]],Hr[2]);rect(18,5,5,2,Hr[3]);rect(26,6,3,2,Hr[1]);shape([[13,10],[17,9],[24,10],[30,9],[35,10],[34,13],[29,12],[23,13],[17,12],[14,14]],'#7e3e2d');rect(16,10,14,1,'#bb7045');rect(14,12,3,2,'#b16b43');shape([[33,11],[37,13],[36,17],[34,15],[34,13]],'#9a5638');}
 g.restore();return true;
}
function sprite(id,p){if(typeof document==='undefined')return null;const k=[id,p.frame,p.side?1:0,p.gesture].join(':');if(frames.has(k))return frames.get(k);const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.imageSmoothingEnabled=false;if(!paint(g,id,p))return null;frames.set(k,c);return c;}
function draw(g,id,footX,footY,height,now=0,reduced=false){if(!designs[id]||!(height>0))return false;const p=pose(id,now,reduced),im=sprite(id,p),w=height*W/H,x=Math.round(footX-w/2),y=Math.round(footY-height*61/H);g.save();g.imageSmoothingEnabled=false;if(im)g.drawImage(im,x,y,Math.round(w),Math.round(height));else{g.translate(x,y);g.scale(height/H,height/H);paint(g,id,p);}g.restore();return true;}
const api={ids,designs,pose,paint,draw,width:W,height:H};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaNPCVisual=api;
})(typeof window==='undefined'?globalThis:window);
