/* Ilhama — renderizador costeiro, arte procedural original. */
window.IlhamaCoast = (function createCoast(){
  'use strict';
  const N=40,S=32,DIR=[[0,-1],[1,0],[0,1],[-1,0]];
  let terrain=null,layer=null,coast=[],boat=null,trees=[];
  const rnd=(x,y,s=0)=>{let n=Math.imul(x+7919,374761393)^Math.imul(y+113,668265263)^Math.imul(s+5,1274126177);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;};
  const at=(x,y)=>x<0||y<0||x>=N||y>=N?'water':terrain[y*N+x];
  const rect=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.floor(x),Math.floor(y),w,h);};
  const pixel=(g,x,y,c)=>rect(g,x,y,1,1,c);
  const palettes={
    water:['#245c70','#286779','#2d7182','#347b88'],
    shallow:['#387f86','#408e8e','#4a9994','#52a39a'],
    sand:['#c5a675','#d3b681','#d8bc88','#e0c795'],
    forest:['#3e592f','#4f6c38','#608044','#75934d'],
    rock:['#73796f','#7c8277','#858b80','#8d9285']
  };
  function surface(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  function sides(x,y,water){return DIR.map(([dx,dy])=>water?at(x+dx,y+dy)!=='water':at(x+dx,y+dy)==='water');}
  function edge(g,ox,oy,side,i,depth,w,h,color){
    if(side===0)rect(g,ox+i,oy+depth,w,h,color);
    if(side===1)rect(g,ox+S-depth-h,oy+i,h,w,color);
    if(side===2)rect(g,ox+i,oy+S-depth-h,w,h,color);
    if(side===3)rect(g,ox+depth,oy+i,h,w,color);
  }
  function init(tiles){
    if(tiles===terrain&&layer)return;
    terrain=tiles;trees=[];coast=Array.from({length:N*N},()=>[]);
    layer=surface(N*S,N*S);const g=layer.getContext('2d');g.imageSmoothingEnabled=false;
    const atlas={};
    for(const [name,p] of Object.entries(palettes)){
      atlas[name]=[];
      for(let k=0;k<12;k++){
        const tile=surface(S,S),a=tile.getContext('2d');
        rect(a,0,0,S,S,p[1]);
        for(let j=0;j<S;j+=4)for(let i=0;i<S;i+=4){
          const r=rnd(i+k*17,j,k+31);
          rect(a,i,j,4,4,p[r>.83?2:r<.2?0:1]);
          if(r>.58)pixel(a,i+1,j+1,p[3]);
          if(r<.19)pixel(a,i+3,j+2,p[0]);
        }
        if(name==='sand')for(let i=0;i<13;i++){
          const x=2+Math.floor(rnd(k,i,11)*28),y=2+Math.floor(rnd(i,k,12)*28);
          rect(a,x,y,i%4===0?2:1,1,i%3===0?'#eddbac':'#b79766');
        }
        if(name==='forest')for(let i=0;i<21;i++){
          const x=2+Math.floor(rnd(k,i,23)*27),y=3+Math.floor(rnd(i,k,24)*26);
          rect(a,x,y,1,3,'#354e2d');pixel(a,x+1,y,'#93af61');pixel(a,x-1,y+1,'#77964e');if(i%4===0){pixel(a,x+2,y-1,'#b1bf72');pixel(a,x-1,y+2,'#698547');}
        }
        if(name==='rock')for(let i=0;i<4;i++){
          const x=3+Math.floor(rnd(k,i,35)*23),y=3+Math.floor(rnd(i,k,36)*23);
          rect(a,x,y,4,3,'#626a63');rect(a,x,y,3,1,'#a5aa98');pixel(a,x+3,y+1,'#878d82');
        }
        atlas[name].push(tile);
      }
    }
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const type=at(x,y),ox=x*S,oy=y*S,ss=sides(x,y,type==='water');
      let near=ss.some(Boolean);
      if(type==='water'&&!near)near=[[-1,-1],[1,-1],[1,1],[-1,1]].some(([dx,dy])=>at(x+dx,y+dy)!=='water');
      const kind=type==='water'&&near?'shallow':type;
      const variants=atlas[kind]||atlas.forest;
      g.drawImage(variants[Math.floor(rnd(x,y,45)*variants.length)],ox,oy);
      if(type==='water'||type==='sand')for(let d=0;d<4;d++)if(ss[d]){
        if(type==='water'){
          coast[y*N+x].push(d);
          for(let i=0;i<S;i+=2){
            const thick=5+Math.floor(3*rnd(x*32+i,y,d+91));
            edge(g,ox,oy,d,i,0,2,thick,'#69a99f');
            edge(g,ox,oy,d,i,0,2,2,'#98c6b1');
          }
        }else{
          for(let i=0;i<S;i+=2){
            const thick=4+Math.floor(4*rnd(x*32+i,y,d+61));
            edge(g,ox,oy,d,i,0,2,thick,'#b19b73');
            edge(g,ox,oy,d,i,0,2,2,'#9b9678');
          }
        }
      }
      if(type==='sand'&&!near&&rnd(x,y,33)>.88){
        const a=ox+6+Math.floor(rnd(x,y,34)*17),b=oy+8+Math.floor(rnd(x,y,35)*17);
        rect(g,a,b+2,5,2,'#b19b71');rect(g,a+1,b,3,3,'#f0dfbf');pixel(g,a+2,b+1,'#bca281');
      }
      if(type==='forest'){
        for(let d=0;d<4;d++){const [dx,dy]=DIR[d];if(at(x+dx,y+dy)==='sand')for(let i=0;i<S;i+=2){const n=2+Math.floor(rnd(x*S+i,y,d+81)*7);edge(g,ox,oy,d,i,0,2,n,'#8b8852');edge(g,ox,oy,d,i,0,2,Math.max(1,n-3),'#b29c66');}}
        if(rnd(x,y,52)>.82)trees.push({x,y,v:Math.floor(rnd(x,y,53)*3)});
        if(rnd(x,y,74)>.83){for(let i=0;i<8;i++){const a=ox+8+Math.floor(rnd(x+i,y,75)*17),b=oy+9+Math.floor(rnd(x,y+i,76)*15);rect(g,a,b,2,2,i%3===0?'#bdaf76':'#839c4f');}}
      }else if(type==='sand'){
        for(let d=0;d<4;d++){const [dx,dy]=DIR[d];if(at(x+dx,y+dy)==='forest')for(let i=0;i<S;i+=2){const n=Math.floor(rnd(x*S+i,y,d+82)*5);if(n>0){edge(g,ox,oy,d,i,0,2,n,'#a39b60');if(n>2)edge(g,ox,oy,d,i,0,1,n-1,'#758d4c');}}}
      }
    }
    boat=surface(S,S);const b=boat.getContext('2d');
    rect(b,3,23,26,4,'#a38b64');rect(b,5,20,23,4,'#65513b');
    const hull=[6,4,3,3,4,5,7,9,12,16,18,20];
    for(let j=0;j<hull.length;j++){let left=hull[j],width=29-left-(j>7?j-7:0);if(width>0)rect(b,left,12+j,width,1,j>8?'#59412e':'#865b38');}
    rect(b,6,12,21,2,'#bc9058');rect(b,4,15,22,2,'#ad7c4b');rect(b,7,19,15,1,'#d2a66a');
    for(let i=8;i<24;i+=4)rect(b,i,14,1,5,'#5d432c');
    rect(b,14,5,2,12,'#6d4b30');rect(b,15,5,1,10,'#b98c57');
    rect(b,16,7,9,2,'#c7b99b');rect(b,16,9,7,2,'#e4d6b3');rect(b,16,11,4,2,'#aa9d80');
    rect(b,9,23,8,1,'#9d7348');rect(b,22,26,5,1,'#926b43');
  }
  function draw(g,tiles,camera,view,cell,now){
    init(tiles);g.imageSmoothingEnabled=false;
    g.drawImage(layer,camera.x*S,camera.y*S,view*S,view*S,0,0,view*cell,view*cell);
    const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    const phase=reduced?0:now/1000;
    g.save();g.scale(cell/S,cell/S);
    for(let j=0;j<view;j++)for(let i=0;i<view;i++){
      const x=camera.x+i,y=camera.y+j;if(at(x,y)!=='water')continue;
      const ox=i*S,oy=j*S,ed=coast[y*N+x]||[];
      for(let k=0;k<3;k++){
        const seed=rnd(x,y,100+k),a=phase*.9+seed*6.28;
        const px=ox+2+Math.floor(rnd(x,y,120+k)*17),py=oy+3+Math.floor(rnd(x,y,140+k)*23+Math.sin(a)*2);
        const len=3+Math.floor(rnd(x,y,160+k)*7),v=(Math.sin(a*1.3)+1)/2;
        if(v>.18){rect(g,px,py,Math.min(len,ox+S-px),1,ed.length?'#82b7ad':'#4c8d9a');if(v>.63)rect(g,px+1,py-1,Math.min(3,len-1),1,ed.length?'#b8d5bd':'#70a6b0');}
      }
      for(const d of ed)for(let k=0;k<S;k+=2){
        const wave=Math.sin(phase*2.5+(x*32+y*32+k)*.11),dep=1+Math.floor((wave+1)*1.5);
        if(rnd(x*32+k,y,d+200)>.18)edge(g,ox,oy,d,k,dep,2,1,'#d1e6cc');
        if(wave>.4&&rnd(x*32+k,y,d+203)>.5)edge(g,ox,oy,d,k,dep+2,1,1,'#8bc4b1');
      }
    }
    g.restore();
  }
  function drawBoat(g,x,y,cell){if(boat)g.drawImage(boat,x,y,cell,cell);}
  return {draw,drawBoat,trees:()=>trees};
})();
