// Reader for the verified OpenTibia community pack (10.41, U32 sprite IDs).
// Independent visual IDs: never use these as server item IDs.
export function parseDat(bytes,count=7691){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let p=0;
 const u8=()=>{const n=v.getUint8(p);p++;return n},u16=()=>{const n=v.getUint16(p,true);p+=2;return n},u32=()=>{const n=v.getUint32(p,true);p+=4;return n};
 const signature=u32(),max=[u16(),u16(),u16(),u16()],groups=['item','outfit','effect','missile'],defs=new Map();
 if(signature!==0x5383504e||max.some(n=>n>10000))throw Error('DAT incompatible');
 for(let cat=0;cat<4;cat++)for(let id=cat===0?100:1;id<=max[cat];id++){
  let attrs=[],displace=[0,0],a,steps=0;
  while((a=u8())!==255){
   if(++steps>64||(a>38&&a!==254))throw Error('DAT attribute');
   attrs.push(a);a=a>16?a-1:a===16?253:a;
   if(a===24)displace=[u16(),u16()];
   else if(a===21){u16();u16();}
   else if(a===33){u16();u16();u16();const len=u16();p+=len;u16();u16();}
   else if([0,8,9,25,28,29,32,34].includes(a))u16();
  }
  const w=u8(),h=u8();if(w>1||h>1)u8();
  const layers=u8(),px=u8(),py=u8(),pz=u8(),phases=u8(),total=w*h*layers*px*py*pz*phases;
  if(!total||total>4096||w>16||h>16)throw Error('DAT frame');
  const sprites=Array.from({length:total},u32);
  if(sprites.some(n=>n>count))throw Error('DAT sprite index');
  defs.set(groups[cat]+':'+id,{id,category:groups[cat],w,h,layers,px,py,pz,phases,sprites,attrs,displace});
 }
 if(p!==v.byteLength)throw Error('DAT trailing bytes');
 return {max,defs};
}
export function spriteReader(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),count=v.getUint32(4,true);
 if(v.getUint32(0,true)!==0x53835077||count!==7691||8+count*4>v.byteLength)throw Error('SPR incompatible');
 function rgba(id){
  const out=new Uint8ClampedArray(4096);if(!id)return out;
  if(!Number.isInteger(id)||id<1||id>count)throw Error('SPR index');
  let q=v.getUint32(8+(id-1)*4,true);if(!q)return out;
  if(q<8+count*4||q+5>v.byteLength)throw Error('SPR offset');
  const end=q+5+v.getUint16(q+3,true);q+=5;let pix=0;
  if(end>v.byteLength)throw Error('SPR bounds');
  while(q<end){
   if(q+4>end)throw Error('SPR run');
   pix+=v.getUint16(q,true);const n=v.getUint16(q+2,true);q+=4;
   if(pix+n>1024||q+n*3>end)throw Error('SPR pixels');
   for(let i=0;i<n;i++,pix++){out[pix*4]=v.getUint8(q++);out[pix*4+1]=v.getUint8(q++);out[pix*4+2]=v.getUint8(q++);out[pix*4+3]=255;}
  }
  return out;
 }
 return {count,rgba};
}
export function spriteIndex(d,x,y,layer,dir=0,phase=0,patternY=0,patternZ=0){
 return ((((((phase%d.phases*d.pz+patternZ%d.pz)*d.py+patternY%d.py)*d.px+dir%d.px)*d.layers+layer)*d.h+y)*d.w+x);
}
export const visualIds=Object.freeze({outfits:{knight:17,paladin:18,sorcerer:10,druid:26},monsters:{floresta:25,cavernas:12,ruinas:22},items:{leaf:1384,stone:1633,potion:2130,fireblade:1677},ground:{ilhama:[101,102,103,104],floresta:[106,107,108,109],cavernas:[139,143,144],ruinas:[134,139,154]},road:{ilhama:155,floresta:135,cavernas:154,ruinas:174},decor:{tree:[1506,1507,1509,1531],grass:[1446,1451,1477],rock:[1622,1634,1635],crystal:[1298,1299],pillar:[1131]}});
