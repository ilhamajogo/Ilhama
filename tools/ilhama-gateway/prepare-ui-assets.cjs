"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const {PNG}=require("pngjs");
const repo=path.resolve(__dirname,"../..");
const sheets={
  icons:{name:"file_00000000d33c920e817b7936e24b77eb.png",width:1983,height:793,git:"4200851f1dbf65e075ceca95e0bf41d4d2b0ce43"},
  kit:{name:"file_00000000ecac920e92eef8b9e265eed3.png",width:1199,height:1312,git:"669aa627d25c468bee016ff112e0d376eeb1eb06"}
};
// Reviewed rectangles [left,top,right,bottom] from the user's exact uploaded sheets.
const crops={
 inventory:["icons",0,420,199,613],hunt:["icons",201,422,370,612],
 store:["kit",338,550,447,609],more:["kit",489,561,577,603],
 character:["icons",202,12,425,216],prey:["icons",425,0,620,216],
 friends:["icons",1777,429,1983,602],guild:["icons",1095,0,1294,216],
 wiki:["icons",1295,19,1529,218],ranking:["icons",1530,24,1714,207],
 party:["icons",626,0,868,214],options:["icons",1800,12,1983,206],
 skills:["icons",211,230,368,419],quests:["icons",1374,430,1615,615],
 gold:["icons",557,650,651,746],coins:["icons",651,645,740,747],
 stamina:["icons",840,643,899,747],close:["icons",1570,648,1676,753],
 logout:["icons",1774,652,1878,753]
};
function cropIcon(src,rect,size=96){
  const [left,top,right,bottom]=rect;
  if(left<0||top<0||right>src.width||bottom>src.height||left>=right||top>=bottom)throw Error("Invalid crop");
  const width=right-left,height=bottom-top,scale=Math.min((size-6)/width,(size-6)/height);
  const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
  const out=new PNG({width:size,height:size});out.data.fill(0);
  const x0=Math.floor((size-w)/2),y0=Math.floor((size-h)/2);
  // Resample with premultiplied alpha, preserving transparent edges.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const xa=left+x*width/w,xb=left+(x+1)*width/w,ya=top+y*height/h,yb=top+(y+1)*height/h;
    let total=0,alpha=0,rr=0,gg=0,bb=0;
    for(let sy=Math.floor(ya);sy<Math.ceil(yb);sy++)for(let sx=Math.floor(xa);sx<Math.ceil(xb);sx++){
      if(sx<left||sx>=right||sy<top||sy>=bottom)continue;
      const weight=Math.max(0,Math.min(xb,sx+1)-Math.max(xa,sx))*Math.max(0,Math.min(yb,sy+1)-Math.max(ya,sy));
      const i=(sy*src.width+sx)*4,a=src.data[i+3]/255;
      total+=weight;alpha+=weight*a;rr+=src.data[i]*weight*a;gg+=src.data[i+1]*weight*a;bb+=src.data[i+2]*weight*a;
    }
    const i=((y+y0)*size+x+x0)*4;
    if(alpha>0){out.data[i]=Math.round(rr/alpha);out.data[i+1]=Math.round(gg/alpha);out.data[i+2]=Math.round(bb/alpha);}
    out.data[i+3]=total?Math.round(alpha/total*255):0;
  }
  return out;
}
function prepare(root=path.join(__dirname,"client-dist")){
  const decoded={};
  for(const [key,meta] of Object.entries(sheets)){
    const bytes=fs.readFileSync(path.join(repo,meta.name));
    const git=crypto.createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
    if(git!==meta.git)throw Error("Uploaded UI sprite sheet changed: "+meta.name);
    const png=PNG.sync.read(bytes);
    if(png.width!==meta.width||png.height!==meta.height)throw Error("Unexpected sprite dimensions");
    decoded[key]=png;
  }
  const out=path.join(root,"ilhama-ui");fs.mkdirSync(out,{recursive:true});
  const files=[];
  for(const [name,[key,...rect]] of Object.entries(crops)){
    const bytes=PNG.sync.write(cropIcon(decoded[key],rect));
    const filename=name+".png";
    fs.writeFileSync(path.join(out,filename),bytes);
    files.push({name:filename,bytes:bytes.length,sha256:crypto.createHash("sha256").update(bytes).digest("hex")});
  }
  fs.writeFileSync(path.join(root,"ilhama-ui-manifest.json"),JSON.stringify({version:1,files}));
  console.log("Prepared "+files.length+" Ilhama UI icons from uploaded sprite sheets.");
  return files;
}
if(require.main===module)prepare();
module.exports={prepare,cropIcon,crops,sheets};
