// Read only known runtime entries from a local user-selected archive. No upload.
export async function readRuntime(file){
 if(file.size>40*1024*1024)throw Error('Selecione VorviK_Global.zip (23 MB).');
 const bytes=new Uint8Array(await file.arrayBuffer()),v=new DataView(bytes.buffer),u16=p=>v.getUint16(p,true),u32=p=>v.getUint32(p,true);
 let e=bytes.length-22;while(e>=Math.max(0,bytes.length-65557)&&u32(e)!==0x06054b50)e--;if(e<Math.max(0,bytes.length-65557))throw Error('ZIP inválido');
 const n=u16(e+10),wanted=new Set(['world.sqlite','items.json','monsters.json','report.json']),entries=new Map(),decoder=new TextDecoder();let p=u32(e+16);
 for(let i=0;i<n;i++){
 if(u32(p)!==0x02014b50)throw Error('Diretório ZIP inválido');const method=u16(p+10),cs=u32(p+20),us=u32(p+24),nl=u16(p+28),el=u16(p+30),cl=u16(p+32),offset=u32(p+42),name=decoder.decode(bytes.subarray(p+46,p+46+nl));p+=46+nl+el+cl;
 const key=name.split('/').pop();if(!wanted.has(key)||!name.includes('/runtime/'))continue;
 if(us>100000000||u32(offset)!==0x04034b50)throw Error('Entrada inválida');
 const start=offset+30+u16(offset+26)+u16(offset+28);if(start+cs>bytes.length)throw Error('Entrada truncada');
 const b=bytes.subarray(start,start+cs);let out;
 if(method===0)out=b.slice();else if(method===8){const reader=new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();const target=new Uint8Array(us);let pos=0;while(true){const {done,value}=await reader.read();if(done)break;if(pos+value.length>us){await reader.cancel();throw Error('Tamanho ZIP inválido');}target.set(value,pos);pos+=value.length;}if(pos!==us)throw Error('Entrada incompleta');out=target;}else throw Error('Compressão não suportada');
 if(out.length!==us)throw Error('Tamanho inválido');entries.set(key,out);
 }
 for(const key of wanted)if(!entries.has(key))throw Error('Arquivo ausente: '+key);
 const parse=k=>JSON.parse(decoder.decode(entries.get(k)));
 return {database:entries.get('world.sqlite'),items:parse('items.json'),monsters:parse('monsters.json'),report:parse('report.json')};
}
