import net from 'node:net';

const MAX_RESPONSE = 64 * 1024;
// TFS XML status protocol: length, protocol id, XML command, literal info.
export const statusPacket = () => Buffer.from([6, 0, 255, 255, 105, 110, 102, 111]);

export function parseStatus(xml) {
  if (typeof xml !== 'string' || !/^\s*(?:<\?xml[^>]*\?>\s*)?<tsqp\b[^>]*>[\s\S]*<\/tsqp>\s*$/i.test(xml) || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('Invalid TFS status');
  const attrs = tag => {
    const body = xml.match(new RegExp(`<${tag}\\b([^>]*)>`,'i'))?.[1];
    if (!body) throw new Error('Missing status section');
    return Object.fromEntries([...body.matchAll(/([a-z][\w-]*)\s*=\s*(["'])(.*?)\2/gi)].map(m=>[m[1].toLowerCase(),m[3]]));
  };
  const s=attrs('serverinfo'), p=attrs('players');
  const number=(v)=>{ if (!/^\d{1,12}$/.test(v??'')) throw new Error('Invalid status number'); return Number(v); };
  if (s.client !== '8.60') throw new Error('Unexpected protocol version');
  return {state:'online',engine:'TFS',protocol:s.client,players:number(p.online),capacity:number(p.max),uptime:number(s.uptime)};
}

export function queryStatus({host,port=7171,timeout=3000}) {
  return new Promise((resolve,reject)=>{
    const socket=net.createConnection({host,port});
    let settled=false,size=0; const chunks=[];
    const timer=setTimeout(()=>finish(new Error('TFS timeout')),timeout);
    function finish(error,value) {if(settled)return;settled=true;clearTimeout(timer);socket.destroy();error?reject(error):resolve(value);}
    socket.on('connect',()=>socket.write(statusPacket()));
    socket.on('data',chunk=>{size+=chunk.length;if(size>MAX_RESPONSE){finish(new Error('Response too large'));return;}chunks.push(chunk);});
    socket.on('end',()=>{try{finish(null,parseStatus(Buffer.concat(chunks).toString('utf8')));}catch(error){finish(error);}});
    socket.on('error',finish);
    socket.on('close',()=>finish(new Error('Connection closed')));
  });
}

export function makeStatusProvider({host,port=7171,ttl=10000,query=queryStatus}={}) {
  let cached=null,expires=0,pending=null;
  return async()=>{
    if(!host)return {state:'unconfigured'};
    if(cached&&Date.now()<expires)return cached;
    if(!pending)pending=Promise.resolve().then(()=>query({host,port})).catch(()=>({state:'offline'})).then(value=>{cached=value;expires=Date.now()+ttl;return value;}).finally(()=>{pending=null;});
    return pending;
  };
}
