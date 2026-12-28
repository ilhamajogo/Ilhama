"use strict";
const http = require("node:http");
const net = require("node:net");
const crypto = require("node:crypto");
const { WebSocketServer, WebSocket } = require("ws");

const gameHost = process.env.GAME_HOST || "ilhama-game-7hwa";
const loginHost = process.env.LOGIN_HOST || "ilhama-login-7hwa";
const gamePort = 7172, loginPort = 8088;
const token = process.env.GATEWAY_TOKEN || "";
const maxClients = 12;
let clients = 0;
const wsServer = new WebSocketServer({noServer:true,maxPayload:65536,perMessageDeflate:false});
function authorized(req) {
  if (token.length < 32) return false;
  const supplied = Buffer.from(req.headers.authorization || "");
  const expected = Buffer.from("Bearer " + token);
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied,expected);
}
function json(res,status,data) {
  res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
  res.end(JSON.stringify(data));
}
function probe(host,port) {
  return new Promise(resolve=>{
    const socket = net.createConnection({host,port});
    let done=false;
    function finish(ok){if(done)return;done=true;socket.destroy();resolve(ok);}
    socket.setTimeout(2500);
    socket.once("connect",()=>finish(true));
    socket.once("timeout",()=>finish(false));
    socket.once("error",()=>finish(false));
  });
}
let readiness={game:false,login:false};
let checking=false;
async function refresh(){
  if(checking)return;
  checking=true;
  try {
    const [game,login]=await Promise.all([probe(gameHost,gamePort),probe(loginHost,loginPort)]);
    const next={game,login};
    if(JSON.stringify(next)!==JSON.stringify(readiness)) console.log("upstream readiness",JSON.stringify(next));
    readiness=next;
  } finally {checking=false;}
}
refresh();
setInterval(refresh,30000).unref();
const server=http.createServer((req,res)=>{
  if(req.method==="GET" && req.url==="/healthz") return json(res,200,{gateway:true});
  if(req.method==="GET" && req.url==="/readyz") return json(res,readiness.game&&readiness.login?200:503,{gateway:true,...readiness,protectedAccessConfigured:token.length>=32});
  if(req.method!=="POST" || req.url!=="/login") return json(res,404,{error:"not_found"});
  if(!authorized(req))return json(res,403,{error:"access_denied"});
  const chunks=[];let size=0;
  req.on("data",chunk=>{size+=chunk.length;if(size>32768){json(res,413,{error:"payload_too_large"});req.destroy();}else chunks.push(chunk);});
  req.on("error",()=>res.destroy());
  req.on("end",()=>{
    if(size>32768)return;
    const body=Buffer.concat(chunks);
    const upstream=http.request({host:loginHost,port:loginPort,path:"/login",method:"POST",headers:{"Content-Type":"application/json","Content-Length":body.length},timeout:10000},reply=>{
      res.writeHead(reply.statusCode||502,{"Content-Type":reply.headers["content-type"]||"application/json","Cache-Control":"no-store"});
      reply.on("error",()=>res.destroy());reply.pipe(res);
    });
    upstream.on("timeout",()=>upstream.destroy());
    upstream.on("error",()=>{if(!res.headersSent)json(res,502,{error:"login_unavailable"});else res.destroy();});
    res.on("close",()=>upstream.destroy());
    upstream.end(body);
  });
});
server.requestTimeout=15000;
server.headersTimeout=10000;
server.on("upgrade",(req,socket,head)=>{
  socket.on("error",()=>socket.destroy());
  if(req.url!=="/game" || !authorized(req) || clients>=maxClients){
    socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");return;
  }
  wsServer.handleUpgrade(req,socket,head,ws=>{
    clients++;
    const tcp=net.createConnection({host:gameHost,port:gamePort});
    tcp.setNoDelay(true);
    tcp.setTimeout(90000);
    let ended=false,alive=true;
    const heartbeat=setInterval(()=>{if(!alive){finish();return;}alive=false;ws.ping();},25000);
    function finish(){if(ended)return;ended=true;clients--;clearInterval(heartbeat);tcp.destroy();ws.terminate();}
    tcp.on("error",finish);tcp.on("close",finish);tcp.on("timeout",finish);
    ws.on("error",finish);ws.on("close",finish);ws.on("pong",()=>{alive=true;});
    ws.on("message",(data,binary)=>{
      if(!binary || tcp.destroyed || tcp.writableLength>262144){finish();return;}
      tcp.write(data);
    });
    tcp.on("data",data=>{
      if(ws.readyState!==WebSocket.OPEN || ws.bufferedAmount>262144){finish();return;}
      ws.send(data,{binary:true},err=>{if(err)finish();});
    });
  });
});
server.listen(Number(process.env.PORT||10000),"0.0.0.0",()=>console.log("Ilhama test gateway started"));
