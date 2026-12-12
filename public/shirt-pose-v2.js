/* Cloth shirt revision 2. Head anchors measured in the exact approved frames;
   independent torso and upper-arm geometry for every pose. No base bitmap changes. */
(function(root){'use strict';
const footDirs=['downLeft','upLeft','upRight','downRight'],mountDirs=['down','downLeft','left','upLeft','up','upRight','right','downRight'];
const anchors={
 foot:{male:[[[94,24,49],[93,24,49],[91.5,25,52],[91,25,49]],[[97.5,25,50],[95.5,26,50],[98.5,25,50],[100,25,49]],[[98,25,49],[102.5,25,50],[100,25,49],[99,25,49]],[[98.5,24,50],[99,25,51],[97.5,24,52],[97.5,25,50]]],female:[[[91,25,51],[88,25,53],[87,25,51],[91,25,51]],[[97,26,51],[96.5,26,50],[99,25,51],[103.5,26,50]],[[98,25,51],[96.5,25,50],[94.5,25,52],[101.5,25,50]],[[99,26,51],[96,25,49],[98,26,53],[102,25,51]]]},
 mount:{male:[[[130,58,37],[127,56,38],[128,58,37],[127.5,58,37]],[[146.5,68,36],[145.5,65,36],[145,70,37],[145,65,37]],[[151.5,78,38],[150,85,37],[150,81,37],[150,82,37]],[[137.5,72,38],[137.5,81,36],[137,74,37],[138,75,37]],[[129,55,35],[127.5,55,36],[128,55,35],[129,57,35]],[[112,72,37],[113.5,70,36],[113.5,72,36],[114.5,76,36]],[[105.5,81,36],[105,87,37],[106,82,37],[105.5,88,38]],[[106.5,78,36],[106,82,35],[106.5,77,36],[106.5,85,36]]],female:[[[129.5,55,37],[128.5,55,37],[129,55,37],[128.5,53,38]],[[145.5,64,38],[141,62,37],[144.5,64,38],[141.5,63,38]],[[146.5,76,38],[147.5,81,38],[147.5,78,38],[147.5,75,38]],[[139,70,39],[136.5,70,38],[137,70,39],[136,67,39]],[[127.5,54,37],[126.5,54,38],[127,56,37],[127.5,52,38]],[[110.5,69,40],[109.5,69,40],[110,69,39],[113.5,67,40]],[[108.5,81,38],[108.5,83,38],[108.5,81,38],[108.5,77,38]],[[107.5,76,38],[106.5,77,38],[106.5,78,38],[106.5,76,38]]]}
};
const templates={foot:{downLeft:[[-.69,1.15],[.63,1.16],[.46,2.48],[-.52,2.43]],upLeft:[[-.58,1.30],[.63,1.09],[.44,2.43],[-.47,2.53]],upRight:[[-.63,1.09],[.58,1.30],[.47,2.53],[-.44,2.43]],downRight:[[-.63,1.16],[.69,1.15],[.52,2.43],[-.46,2.48]]},mount:{down:[[-.69,1.04],[.69,1.04],[.45,2.08],[-.45,2.08]],downLeft:[[-.40,1.10],[.62,1.00],[.53,2.20],[-.43,2.16]],left:[[-.28,1.10],[.53,1.00],[.46,2.26],[-.29,2.23]],upLeft:[[-.40,1.12],[.62,1.00],[.48,2.20],[-.45,2.22]],up:[[-.66,1.00],[.66,1.00],[.45,2.15],[-.45,2.15]],upRight:[[-.62,1.00],[.40,1.12],[.45,2.22],[-.48,2.20]],right:[[-.53,1.00],[.28,1.10],[.29,2.23],[-.46,2.26]],downRight:[[-.62,1.00],[.40,1.10],[.43,2.16],[-.53,2.20]]}};
function geometry(key){
 const parts=key.split('/'),mode=parts[0];let body,dir,f,row;
 if(mode==='foot'){const m=/^(male|female)-(downLeft|upLeft|upRight|downRight)-([0-3])$/.exec(parts[1]||'');if(!m)return null;body=m[1];dir=m[2];f=Number(m[3]);row=footDirs.indexOf(dir);}
 else if(mode==='mount'){if(!['8','16'].includes(parts[1]))return null;body=parts[1]==='16'?'female':'male';row=Number(parts[2]);f=Number(parts[3]);dir=mountDirs[row];}else return null;
 const v=anchors[mode]?.[body]?.[row]?.[f],q=templates[mode]?.[dir];if(!v||!q)return null;
 const [cx,t,s]=v,scale=body==='female'?.90:1,torso=q.map(([x,y],i)=>[Math.round(cx+x*s*scale),Math.round(t+(y-(body==='female'&&i>=2?.06:0))*s)]);
 const left=torso[0],right=torso[1],side=dir==='left'||dir==='right',fl=dir.endsWith('Left')||dir==='left',fr=dir.endsWith('Right')||dir==='right',sleeves=[];
 for(const [sign,sh] of [[-1,left],[1,right]]){
  if(side&&((dir==='left'&&sign===-1)||(dir==='right'&&sign===1)))continue;
  const near=fl&&sign===1||fr&&sign===-1||!fl&&!fr,size=near?1:.68,reach=s*(mode==='foot'?.33:.27)*size,drop=s*(mode==='foot'?.65:.57)*size;
  let drift=sign*s*(mode==='foot'?.12:.03);if(mode==='mount'&&near&&(fl||fr))drift=(fl?-1:1)*s*.13;
  sleeves.push({sign,points:[[sh[0]-sign*Math.round(s*.08),sh[1]+Math.round(s*.03)],[Math.round(sh[0]+sign*reach),Math.round(sh[1]+s*.12)],[Math.round(sh[0]+sign*reach+drift),Math.round(sh[1]+drop)],[Math.round(sh[0]+drift-sign*s*.09),Math.round(sh[1]+drop+s*.04)]]});
 }
 const view=dir==='left'||dir==='right'?dir:dir.startsWith('up')?'up':'down';
 return {mode,body,dir,frame:f,torso,sleeves,view,span:s};
}
function bounds(q){const xs=q.map(p=>p[0]),ys=q.map(p=>p[1]);return {x:Math.min(...xs),y:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs)+1,height:Math.max(...ys)-Math.min(...ys)+1};}
function polygon(g,q){g.beginPath();g.moveTo(...q[0]);for(const p of q.slice(1))g.lineTo(...p);g.closePath();}
function piece(g,texture,src,q){
 const b=bounds(q);if(b.width<2||b.height<2)return;
 g.save();polygon(g,q);g.clip();g.drawImage(texture,src[0],src[1],src[2],src[3],b.x,b.y,b.width,b.height);g.restore();
}
function draw(g,texture,key,original,w,h){
 const plan=geometry(key);if(!plan||!texture)return false;
 // Known original frontal rider alpha defect: retain previous fallback for these 8 poses until source repair.
 if(plan.mode==='mount'&&plan.dir==='down')return false;
 const row=plan.body==='female'?36:0,col={down:0,up:36,right:72,left:108}[plan.view];
 g.save();try{g.imageSmoothingEnabled=false;
 // Separate upper sleeves from central original textile; never remap the entire assembled shirt.
 for(const s of plan.sleeves)piece(g,texture,[col+(s.sign<0?0:26),row+5,10,15],s.points);
 piece(g,texture,[col+7,row+2,22,33],plan.torso);
 // Keep source alpha and visible body boundaries. Remove material beyond the body.
 g.globalCompositeOperation='destination-in';g.drawImage(original,0,0,w,h);g.globalCompositeOperation='source-over';
 }finally{g.restore();}
 return true;
}
const api={geometry,bounds,draw,footDirs,mountDirs};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaShirtPoseV2=api;
})(typeof window==='undefined'?globalThis:window);
