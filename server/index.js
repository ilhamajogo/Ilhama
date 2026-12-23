import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {makeStatusProvider} from './tfs-status.js';

const host=process.env.TFS_STATUS_HOST?.trim();
const port=Number(process.env.TFS_STATUS_PORT||7171);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid TFS_STATUS_PORT');
const status=makeStatusProvider({host,port});
const files=new Map([['/',['index.html','text/html; charset=utf-8']],['/style.css',['style.css','text/css; charset=utf-8']],['/app.js',['app.js','text/javascript; charset=utf-8']],['/vorvik-logo.png',['vorvik-logo.png','image/png']]]);
function json(res,code,body){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(body));}
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  res.setHeader('Referrer-Policy','no-referrer');
  try{
    const path=new URL(req.url,'http://localhost').pathname;
    if(req.method!=='GET'){res.setHeader('Allow','GET');return json(res,405,{error:'method_not_allowed'});}
    if(path==='/health')return json(res,200,{ok:true,version:'0.1.0'});
    if(path==='/api/engine/status')return json(res,200,await status());
    const f=files.get(path);if(!f)return json(res,404,{error:'not_found'});
    const data=await readFile(new URL(f[0]==='vorvik-logo.png'?'../90d31c60-fe96-11f1-b874-7b151f5ce02b.png':'../public/'+f[0],import.meta.url));
    res.writeHead(200,{'Content-Type':f[1],'Cache-Control':'no-cache'});res.end(data);
  }catch{if(!res.headersSent)json(res,500,{error:'internal_error'});else res.end();}
});
server.requestTimeout=10000;server.headersTimeout=5000;
server.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('VorviK Web 0.1.0'));
