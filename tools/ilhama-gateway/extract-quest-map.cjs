"use strict";
// Offline, read-only OTBM region extractor for VorviK.
// Format reference: src/io/iomap.cpp, src/io/filestream.hpp in the Canary source.
// Does not execute item/quest actions, grant rewards, or infer walkability.
// Node markers and node/attribute IDs follow the OTBM format.
const START=0xfe, END=0xff, ESC=0xfd;
const ROOM={id:"annihilator",z:13,minX:33207,maxX:33235,minY:31648,maxY:31669,
 required:[{x:33219,y:31657,z:13},{x:33221,y:31657,z:13},{x:33223,y:31659,z:13},{x:33224,y:31659,z:13},{x:33220,y:31661,z:13},{x:33222,y:31661,z:13},{x:33222,y:31659,z:13},{x:33221,y:31659,z:13},{x:33220,y:31659,z:13},{x:33219,y:31659,z:13}]};
const ENTRY={id:"annihilator-entry",z:13,minX:33207,maxX:33235,minY:31664,maxY:31685,required:[{x:33225,y:31671,z:13},{x:33224,y:31671,z:13},{x:33223,y:31671,z:13},{x:33222,y:31671,z:13}]};
const u16=(b,i)=>b[i]+256*b[i+1];
const u32=(b,i)=>(b[i]+256*b[i+1]+65536*b[i+2]+16777216*b[i+3])>>>0;
function intersects(a,r){return a.z===r.z&&a.x<=r.maxX&&a.x+255>=r.minX&&a.y<=r.maxY&&a.y+255>=r.minY;}
function contains(r,p){return r.z===p.z&&p.x>=r.minX&&p.x<=r.maxX&&p.y>=r.minY&&p.y<=r.maxY;}
function extract(bytes,regions=[ROOM,ENTRY]){
 const iter=bytes[Symbol.iterator]();const next=()=>iter.next();
 const magic=[];for(let i=0;i<4;i++){const q=next();if(q.done)throw Error("Truncated header");magic.push(q.value);}
 if(!(magic.every(x=>x===0)||magic.join(",")==="79,84,66,77"))throw Error("Not an OTBM file");
 const stack=[],out=regions.map(r=>({id:r.id,bounds:{minX:r.minX,maxX:r.maxX,minY:r.minY,maxY:r.maxY,z:r.z},tiles:[]}));
 let roots=0,header=null,area=null,seenMap=false;
 function begin(parent){if(!parent&&++roots!==1)throw Error("Multiple root nodes");if(stack.length>64)throw Error("Invalid node depth");const n={type:null,props:[],parent,area:parent?.area||null,tile:parent?.tile||null,children:[],collect:false,prepared:false};stack.push(n);}
 function prepare(n){if(n.prepared)return;n.prepared=true;const b=n.props;
  if(!n.parent){if(![0,1].includes(n.type)||b.length<16)throw Error("Invalid root properties");header={version:u32(b,0),width:u16(b,4),height:u16(b,6),itemsMajor:u32(b,8),itemsMinor:u32(b,12)};if(header.version>5||header.itemsMajor<3)throw Error("Map version unsupported");}
  if(n.type===2&&n.parent&&!n.parent.parent)seenMap=true;
  if(n.type===4&&n.parent?.type===2){if(b.length!==5)throw Error("Invalid tile area");n.area={x:u16(b,0),y:u16(b,2),z:b[4]};n.area.wanted=regions.some(r=>intersects(n.area,r));}
  if((n.type===5||n.type===14)&&n.parent?.type===4){if(b.length<2)throw Error("Invalid tile");const a=n.parent.area;if(!a)throw Error("Missing area");const p={x:a.x+b[0],y:a.y+b[1],z:a.z};if(!regions.some(r=>contains(r,p)))return;let i=2,houseId=null,flags=null,inlineItems=[];if(n.type===14){if(b.length<6)throw Error("Invalid house");houseId=u32(b,i);i+=4;}
   const rawTileAttributes=b.slice(i);while(i<b.length){const attr=b[i++];if(attr===3&&i+4<=b.length){flags=u32(b,i);i+=4;}else if(attr===9&&i+2<=b.length){inlineItems.push(u16(b,i));i+=2;}else break;}
   n.tile={...p,houseId,flags,inlineItems,rawTileAttributes,items:[],attributesFullyDecoded:i===b.length};n.collect=true;}
  if(n.type===6&&n.parent?.tile&&n.parent.collect){if(b.length<2)throw Error("Invalid item");n.collect=true;n.item={id:u16(b,0),rawAttributes:b.slice(2),children:[]};}
 }
 function add(v){const n=stack[stack.length-1];if(!n)throw Error("Byte outside node");if(n.type===null){n.type=v;return;}if(n.prepared)throw Error("Properties after children");
  // Keep only structural coordinates outside requested regions. Item data is retained only inside them.
  const keep=!n.parent?16:n.type===2?0:n.type===4?5:((n.type===5||n.type===14)&&n.parent?.type===4)?(n.parent.area?.wanted?4096:2):n.type===6&&n.parent?.collect?65536:0;
  if(n.props.length<keep)n.props.push(v);else if((n.type===5||n.type===14)&&n.parent?.area?.wanted||n.type===6&&n.parent?.collect)throw Error("Oversized node");
 }
 for(let q=next();!q.done;q=next()){const v=q.value;if(v===ESC){const e=next();if(e.done)throw Error("Truncated escape");add(e.value);}else if(v===START){const parent=stack[stack.length-1];if(parent)prepare(parent);begin(parent);}else if(v===END){const n=stack.pop();if(!n||n.type===null)throw Error("Unexpected node end");prepare(n);if(n.item){if(n.parent.item)n.parent.item.children.push(n.item);else n.parent.tile.items.push(n.item);}if(n.tile&&n.collect&&(n.type===5||n.type===14)){for(let i=0;i<regions.length;i++)if(contains(regions[i],n.tile))out[i].tiles.push(n.tile);}}else add(v);}
 if(stack.length||roots!==1||!header||!seenMap)throw Error("Incomplete map");
 for(let i=0;i<regions.length;i++){const r=regions[i],section=out[i],keys=new Set();for(const t of section.tiles){const k=t.x+","+t.y+","+t.z;if(keys.has(k))throw Error("Duplicate tile "+k);keys.add(k);}section.missingRequired=r.required.filter(p=>!keys.has(p.x+","+p.y+","+p.z));section.complete=section.tiles.length>0&&!section.missingRequired.length;section.tiles.sort((a,b)=>a.y-b.y||a.x-b.x);}
 return {schemaVersion:1,format:"OTBM",header,regions:out,collisionValidated:false,questPlayable:false};
}
function* fileBytes(fs,file,hash){const fd=fs.openSync(file,"r"),buf=Buffer.allocUnsafe(1024*1024);try{let n;while((n=fs.readSync(fd,buf,0,buf.length,null))>0){const chunk=buf.subarray(0,n);hash.update(chunk);yield* chunk;}}finally{fs.closeSync(fd);}}
function selfTest(){
 const enc=a=>a.flatMap(v=>v>=ESC?[ESC,v]:[v]),node=(type,props=[],children=[])=>[START,...enc([type,...props]),...children.flat(),END];
 const area=node(4,[0xb0,0x81,0xa0,0x7b,13],[node(5,[0,0,3,1,0,0,0,9,0xfd,0x01],[node(6,[0x02,0x02,0xff],[node(6,[0x03,0x02,0xfe])])]),node(5,[1,0,9,0x05,0x01])]);
 const data=Uint8Array.from([79,84,66,77,...node(0,[3,0,0,0,0xff,0xff,0xff,0xff,3,0,0,0,0,0,0,0],[node(2,[],[area])])]);
 const r={id:"fixture",z:13,minX:33200,maxX:33200,minY:31648,maxY:31648,required:[{x:33200,y:31648,z:13}]};
 const out=extract(data,[r]);const t=out.regions[0].tiles[0];if(!out.regions[0].complete||out.regions[0].tiles.length!==1||t.inlineItems[0]!==509||t.flags!==1||t.items[0].rawAttributes[0]!==255||t.items[0].children[0].rawAttributes[0]!==254)throw Error("Fixture failed");let failed=false;try{extract(data.slice(0,-1),[r]);}catch{failed=true;}if(!failed)throw Error("Truncation accepted");return "OTBM fixture passed";
}
if(typeof module!=="undefined")module.exports={extract,selfTest,ROOM,ENTRY};
if(typeof require!=="undefined"&&require.main===module){const fs=require("node:fs"),crypto=require("node:crypto");if(process.argv[2]==="--self-test"){console.log(selfTest());}else{const input=process.argv[2],output=process.argv[3];if(!input||!output)throw Error("Usage: node extract-quest-map.cjs INPUT.otbm OUTPUT.json");const hash=crypto.createHash("sha256"),result=extract(fileBytes(fs,input,hash));result.sourceSha256=hash.digest("hex");if(result.regions.some(r=>!r.complete))throw Error("Required quest positions missing; no output written");fs.writeFileSync(output,JSON.stringify(result,null,2),{flag:"wx"});console.log(result.regions.map(r=>r.id+": "+r.tiles.length+" tiles").join("\n"));}}
