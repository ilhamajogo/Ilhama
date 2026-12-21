(function(root){'use strict';
function feet(data,w,h){let l=w,r=-1,t=h,b=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(data[(y*w+x)*4+3]<128)continue;l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}if(r<l)throw Error('Corpo vazio');const height=b-t+1,top=Math.max(t,Math.round(b-height*.12));let fl=w,fr=-1;for(let y=top;y<=b;y++)for(let x=l;x<=r;x++){if(data[(y*w+x)*4+3]>=128){fl=Math.min(fl,x);fr=Math.max(fr,x);}}if(fr<fl)throw Error('Pés indisponíveis');return {x:fl,y:b,w:fr-fl+1,height,bodyX:l,bodyWidth:r-l+1,bodyTop:t};}
function placement(data,w,h,source){const f=feet(data,w,h),scale=Math.min((f.w+f.height*.025)/source.width,f.height*.30/source.height);return {cx:f.x+(f.w-1)/2,cy:f.y+Math.max(1,f.height*.006)-source.height*scale/2,scale,angle:0,flip:false,layer:'front',strokes:[]};}
const approved={
 down:{bodyX:136,bodyWidth:173,bodyHeight:400,bootX:160,bootWidth:126},
 downRight:{bodyX:138,bodyWidth:169,bodyHeight:400,bootX:167,bootWidth:126},
 right:{bodyX:177,bodyWidth:96,bodyHeight:399,bootX:184,bootWidth:87},
 upRight:{bodyX:149,bodyWidth:155,bodyHeight:399,bootX:167,bootWidth:115},
 up:{bodyX:136,bodyWidth:173,bodyHeight:401,bootX:164,bootWidth:117},
 upLeft:{bodyX:139,bodyWidth:156,bodyHeight:401,bootX:149,bootWidth:128},
 left:{bodyX:170,bodyWidth:95,bodyHeight:402,bootX:168,bootWidth:88},
 downLeft:{bodyX:138,bodyWidth:165,bodyHeight:402,bootX:152,bootWidth:127}
};
function referencePlacement(data,w,h,source,dir,body){
 const f=feet(data,w,h),r=approved[dir];if(!r||!(source?.width>0&&source?.height>0))return placement(data,w,h,source);
 const heightRatio=f.height/r.bodyHeight,widthRatio=f.bodyWidth/r.bodyWidth;
 // Register to the character, never to the dimensions of the imported sheet.
 // On female frames use foot width rather than torso width to adapt the male reference.
 const ratio=body==='female'?Math.min(heightRatio, f.w/(r.bootWidth*.98)):heightRatio;
 const scale=r.bootWidth*ratio/source.width;
 const referenceCenter=f.bodyX+(r.bootX+r.bootWidth/2-r.bodyX)*widthRatio;
 const footCenter=f.x+(f.w-1)/2;
 const cx=footCenter,stretchX=Math.min(1.35,Math.max(1,(f.w+Math.max(2,f.height*.012))/(source.width*scale)));
 return {cx,cy:f.y+.5-source.height*scale/2,scale,stretchX,angle:0,flip:false,layer:'front',strokes:[]};
}
const api={feet,placement,referencePlacement,approved};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaBootsFit=api;
})(typeof window==='undefined'?globalThis:window);