export const walkable=(w,x,y,z)=>{const ids=w.tile(x,y,z);return !!ids?.length&&ids.some(id=>w.item(id)?.[1])&&!ids.some(id=>!w.item(id)||w.item(id)[2]);};
export function sampleWorld(d){
 const [ox,oy,z]=d.origin,[sx,sy]=d.start;
 return {towns:[[8,d.town,ox+sx,oy+sy,z]],title:'Trecho original 49 × 49',item:id=>d.items[id],tile(x,y,f){if(f!==z)return null;return d.palette[d.rows[y-oy]?.[x-ox]]??null},spawns(x,y,f,r){return f!==z?[]:d.spawns.map(([xx,yy,n,m])=>[ox+xx,oy+yy,m]).filter(([xx,yy])=>Math.abs(xx-x)<=r&&Math.abs(yy-y)<=r)}};
}
export function databaseWorld(db,items,monsters,report){
 const cache=new Map(),itemCache=new Map();
 function query(sql,args){return db.exec(sql,args)[0]?.values||[];}
 function item(id){if(itemCache.has(id))return itemCache.get(id);const m=items[id],v=m?[m.name,Number(!!m.ground),Number(!!m.blocked),m.visual||0,Number(!!m.matched)]:null;itemCache.set(id,v);return v;}
 function chunk(cx,cy,z){const key=[cx,cy,z].join(':');if(cache.has(key))return cache.get(key);
 const tiles=new Map(),row=query('SELECT data FROM chunks WHERE cx=? AND cy=? AND z=?',[cx,cy,z])[0],b=row?.[0];if(b){const v=new DataView(b.buffer,b.byteOffset,b.byteLength);let p=0;while(p<b.length){const x=b[p],y=b[p+1],n=b[p+2];p+=4;if(p+n*2>b.length)throw Error('Setor inválido');const ids=[];for(let i=0;i<n;i++,p+=2)ids.push(v.getUint16(p,true));tiles.set(x+y*32,ids);}}
 const sp=query('SELECT x,y,name FROM spawns WHERE cx=? AND cy=? AND z=?',[cx,cy,z]).map(([x,y,n])=>[x,y,monsters[n]]).filter(a=>a[2]);
 const v={tiles,sp};if(cache.size>=96)cache.delete(cache.keys().next().value);cache.set(key,v);return v;
 }
 return {towns:report.towns,title:'Mapa global carregado localmente',item,tile(x,y,z){if(x<0||y<0)return null;return chunk(Math.floor(x/32),Math.floor(y/32),z).tiles.get(x%32+(y%32)*32)},spawns(x,y,z,r){const list=[];for(let cy=Math.floor((y-r)/32);cy<=Math.floor((y+r)/32);cy++)for(let cx=Math.floor((x-r)/32);cx<=Math.floor((x+r)/32);cx++)for(const s of chunk(cx,cy,z).sp)if(Math.abs(s[0]-x)<=r&&Math.abs(s[1]-y)<=r)list.push(s);return list},close:()=>db.close()};
}
export function spawnPoint(w,t){const [,name,x,y,z]=t;for(let r=0;r<=6;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)if(walkable(w,x+dx,y+dy,z))return [x+dx,y+dy,z];throw Error('Entrada bloqueada: '+name);}
