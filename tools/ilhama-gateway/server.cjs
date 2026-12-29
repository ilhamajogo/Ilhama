"use strict";
const http = require("node:http");
const net = require("node:net");
const crypto = require("node:crypto");
const browserFiles = require("./browser-files.cjs");
const { WebSocketServer, WebSocket } = require("ws");

const gameHost = process.env.GAME_HOST || "ilhama-game-7hwa";
const loginHost = process.env.LOGIN_HOST || "ilhama-login-7hwa";
const gamePort = 7172, loginPort = 8088;
const token = process.env.GATEWAY_TOKEN || "";
const publicOrigin = process.env.PUBLIC_ORIGIN || "https://ilhama-gateway-test.onrender.com";
const publicUrl = new URL(publicOrigin);
const vpsMode=process.env.ILHAMA_VPS_MODE==="1";
const publicMode=vpsMode&&process.env.VORVIK_PUBLIC_ACCOUNTS==="1";
// The private VPS must never silently register players in the Render database.
const accountSite = vpsMode ? null : "https://ilhama-site-7hwa.onrender.com";
const cookieName = "__Host-ilhama-test";
const maxClients = 12;
let accessAttempts = 0;
setInterval(()=>{accessAttempts=0;},60000).unref();
let clients = 0;
const wsServer = new WebSocketServer({noServer:true,maxPayload:65536,perMessageDeflate:false});
function equal(a,b) {
  const x=Buffer.from(a),y=Buffer.from(b);
  return x.length===y.length && crypto.timingSafeEqual(x,y);
}
function sessionValue() {
  return crypto.createHmac("sha256",token).update("ilhama-browser-test-v1").digest("hex");
}
function authorized(req) {
  if(publicMode) return !req.headers.origin||req.headers.origin===publicOrigin;
  if (token.length < 32) return false;
  if (equal(req.headers.authorization || "", "Bearer "+token)) return true;
  if (req.headers.origin && req.headers.origin !== publicOrigin) return false;
  const cookie=(req.headers.cookie || "").split(";").map(s=>s.trim()).find(s=>s.startsWith(cookieName+"="));
  return !!cookie && equal(cookie.slice(cookieName.length+1),sessionValue());
}
function rewriteWorlds(body) {
  try {
    const data=JSON.parse(body);
    if(Array.isArray(data?.playdata?.worlds)) {
      for(const world of data.playdata.worlds) {
        for(const key of ["externaladdress","externaladdressprotected","externaladdressunprotected"]) world[key]=publicUrl.hostname;
        for(const key of ["externalport","externalportprotected","externalportunprotected"]) world[key]=Number(publicUrl.port||443);
      }
      return JSON.stringify(data);
    }
  } catch {}
  return body;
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
// Check the HTTP login route without authenticating any account.
function probeLoginHttp(){
  return new Promise(resolve=>{
    const body=JSON.stringify({type:"cacheinfo"});
    let finished=false;
    const finish=ok=>{if(!finished){finished=true;resolve(ok);}};
    const req=http.request({host:loginHost,port:loginPort,path:"/login",method:"POST",headers:{"Content-Type":"application/json","Content-Length":Buffer.byteLength(body)},timeout:4000},res=>{
      let bytes=0;
      const chunks=[];
      res.on("data",c=>{bytes+=c.length;if(bytes>65536){finish(false);res.destroy();}else chunks.push(c);});
      res.on("error",()=>finish(false));
      res.on("end",()=>{
        try{
          const payload=JSON.parse(Buffer.concat(chunks).toString("utf8"));
          // Older login-server releases return a structured 501 for cacheinfo.
          // This proves HTTP route reachability, not successful authentication.
          const object=payload!==null&&typeof payload==="object"&&!Array.isArray(payload);
          const unsupported=object&&res.statusCode===501&&payload.status==="not implemented";
          finish(object&&(res.statusCode===200||unsupported));
        }catch{finish(false);}
      });
    });
    req.on("timeout",()=>{finish(false);req.destroy();});
    req.on("error",()=>finish(false));
    req.end(body);
  });
}
let loginHttpReady=false;
let readiness={game:false,login:false};
let checking=false;
async function refresh(){
  if(checking)return;
  checking=true;
  try {
    const [game,login,httpLogin]=await Promise.all([probe(gameHost,gamePort),probe(loginHost,loginPort),probeLoginHttp()]);
    if(httpLogin!==loginHttpReady)console.log("login HTTP route readiness",httpLogin);
    loginHttpReady=httpLogin;
    const next={game,login};
    if(JSON.stringify(next)!==JSON.stringify(readiness)) console.log("upstream readiness",JSON.stringify(next));
    readiness=next;
  } finally {checking=false;}
}
refresh();
setInterval(refresh,30000).unref();
const server=http.createServer((req,res)=>{
  const pagePath = req.url.split("?")[0];
  if(publicMode&&req.method==="GET"&&pagePath==="/access"){res.writeHead(303,{Location:"/account"});return res.end();}
  if(req.method==="GET" && ["/register","/register/","/account/create","/createaccount"].includes(pagePath)) {
    if(!accountSite)return json(res,503,{error:"local_registration_not_ready"});
    res.writeHead(302,{Location:accountSite+"/index.php/account/create","Cache-Control":"no-store"});return res.end();
  }
  if(req.method==="GET" && ["/access/","/status/"].includes(pagePath)) {
    res.writeHead(302,{Location:pagePath.slice(0,-1),"Cache-Control":"no-store"});return res.end();
  }
  if(req.method==="GET" && ["/","/access","/status","/diagnostics","/readyz","/healthz"].includes(pagePath)) req.url=pagePath;
  if(req.method==="GET" && pagePath==="/") {
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'","X-Content-Type-Options":"nosniff"});
    const ready=readiness.game&&readiness.login&&loginHttpReady;
    return res.end("<!doctype html><html lang=\"pt-BR\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>VorviK Online</title><style>*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;min-height:100vh;min-height:100dvh;background:radial-gradient(ellipse at 50% 0%,#30445c 0%,#111e2e 40%,#080e17 80%);color:#eae2d0;font:15px system-ui,sans-serif}body:before{content:\"\";position:fixed;inset:0;pointer-events:none;background:repeating-linear-gradient(120deg,transparent 0 59px,#d9bb7910 60px,transparent 61px);opacity:.3}a{color:#d8bf84}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #efcf88;outline-offset:3px}.shell{position:relative;width:min(100%,510px);margin:auto;padding:26px 18px 38px}.brand{text-align:center;margin:6px 0 25px}.crest{display:block;width:76px;height:86px;margin:0 auto 8px;filter:drop-shadow(0 7px 14px #0008)}.brand strong{display:block;font:bold clamp(42px,12vw,66px) Georgia,serif;letter-spacing:.08em;line-height:1;color:#f0d598;text-shadow:0 3px #7d5b2c}.eyebrow{font-size:10px;letter-spacing:.35em;color:#b6a37a;text-transform:uppercase}.rule{height:1px;background:linear-gradient(90deg,transparent,#af8f50,transparent);margin:20px 0}.panel{position:relative;border:1px solid #9c824d;background:linear-gradient(150deg,#1d2b3b,#101a28 70%);padding:24px 20px;box-shadow:0 16px 55px #0006,inset 0 0 0 3px #0c1622;border-radius:8px}.panel:before,.panel:after{content:\"\";position:absolute;width:13px;height:13px;border:2px solid #d1ac65;pointer-events:none}.panel:before{top:4px;left:4px;border-right:0;border-bottom:0}.panel:after{bottom:4px;right:4px;border-left:0;border-top:0}h1,h2{font-family:Georgia,serif;color:#f1d89e;line-height:1.2}h1{font-size:26px;margin:0 0 12px}h2{font-size:20px;margin:20px 0 12px}p{line-height:1.55;color:#b9c7d5}small,.muted{color:#9eb0c3;font-size:12px;line-height:1.55}.btn,button{display:block;text-align:center;text-decoration:none;width:100%;border:1px solid #aa9055;border-radius:5px;padding:14px 12px;margin:12px 0;background:linear-gradient(#263d55,#18293b);color:#f2e5c7;font:700 15px system-ui;cursor:pointer;min-height:48px}.btn.primary,button.primary{background:linear-gradient(#e1c181,#ae8847);color:#141d28;box-shadow:inset 0 1px #f3dfb5}.btn.secondary,button.secondary{background:transparent;color:#d2c4a6;border-color:#4a5866}.links{text-align:center;margin-top:18px;font-size:13px}.links a{text-decoration:none}.status{display:flex;align-items:center;justify-content:center;gap:8px;margin:15px auto;color:#afc5b4;font-size:12px}.dot{width:8px;height:8px;border-radius:50%;background:#70b68e}.dot.off{background:#aa9471}.status.off{color:#cbbd9d}.features{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:22px}.feature{padding:12px 5px;text-align:center;border-top:1px solid #526071;color:#b9c7d5;font-size:11px}.feature b{display:block;color:#d9bf85;font:16px Georgia;margin-bottom:5px}.foot{text-align:center;margin:24px 0 0;color:#8494a7;font-size:11px}label{display:block;color:#d7cfba;font-size:13px;margin:16px 0 8px}input,select{display:block;width:100%;font:16px system-ui;color:#f4efdf;background:#0b1521;border:1px solid #53647b;border-radius:5px;padding:13px;margin:7px 0;min-height:48px}article.character{display:flex;gap:13px;align-items:center;padding:14px 10px;border:1px solid #415469;border-radius:5px;background:#0e1c2b;margin:10px 0}.medal{display:grid;place-items:center;width:44px;height:48px;flex:none;border:1px solid #9f8551;border-radius:5px;background:linear-gradient(#344d66,#172536);color:#e1c488;font:bold 22px Georgia}.character strong{display:block;font-size:16px;color:#f1e4c5}.character small{display:block;margin-top:4px}.charlevel{margin-left:auto;text-align:center;color:#dbbe83;font:bold 22px Georgia;white-space:nowrap}.charlevel small{font:10px system-ui;text-transform:uppercase;letter-spacing:1px}.empty{border:1px dashed #526175;padding:18px;text-align:center;border-radius:5px}.sectionhead{display:flex;align-items:center;justify-content:space-between;gap:10px}.sectionhead h1{margin:0}.sectionhead small{white-space:nowrap}@media(min-width:700px){.shell{padding-top:40px}.panel{padding:28px}}</style></head><body><main class=\"shell\"><header class=\"brand\"><svg class=\"crest\" viewBox=\"0 0 80 90\" aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M40 4 72 17 69 54Q65 74 40 86 15 74 11 54L8 17Z\" fill=\"#111c2d\" stroke=\"#d4b16c\" stroke-width=\"2\"/><path d=\"M40 12 64 22 61 52Q58 67 40 78 22 67 19 52L16 22Z\" fill=\"#273c53\" stroke=\"#8e7546\"/><path d=\"M23 28h13v3h-4l9 27 9-27h-5v-3h12v3h-4L40 69 26 31h-3Z\" fill=\"#e6ca8d\"/><path d=\"M40 18 43 23 40 27 37 23Z\" fill=\"#8fc5eb\"/></svg><strong>VorviK</strong><span class=\"eyebrow\">Online · MMORPG</span></header><div class=\"panel\"><div class=\"eyebrow\">Bem-vindo ao mundo de VorviK</div><div class=\"rule\"></div><h1>Sua jornada começa aqui.</h1><p>Escolha sua vocação, explore o mundo e desenvolva seu personagem em um MMORPG em tempo real.</p><a class=\"btn primary\" href=\"__LOGIN__\">Entrar</a><a class=\"btn\" href=\"/register\">Criar conta gratuita</a><div class=\"status__STATUS_CLASS__\"><span class=\"dot__STATUS_CLASS__\"></span>__STATUS__</div></div><div class=\"features\"><div class=\"feature\"><b>Explore</b>Mundo aberto</div><div class=\"feature\"><b>Evolua</b>Personagens</div><div class=\"feature\"><b>Combata</b>Tempo real</div></div><footer class=\"foot\">VorviK Online · Nova interface R1<br><a href=\"/status\">Estado dos servidores</a></footer></main></body></html>".replace("__LOGIN__",publicMode?"/account":"/play").replaceAll("__STATUS_CLASS__",ready?"":" off").replace("__STATUS__",ready?"Servidores conectados":"Conexão em verificação"));
  }
  if(req.method==="GET" && req.url==="/healthz") return json(res,200,{gateway:true});
  if(req.method==="GET" && req.url==="/diagnostics") return json(res,200,{gateway:true,gameTcp:readiness.game,loginTcp:readiness.login,loginHttp:loginHttpReady,clientInstalled:!!browserFiles.entry(),graphicsInstalled:browserFiles.graphicsReady(),protectedAccessConfigured:token.length>=32,publicAccounts:publicMode,gameplayVerified:false});
  if(req.method==="GET" && req.url==="/readyz") return json(res,readiness.game&&readiness.login?200:503,{gateway:true,...readiness,protectedAccessConfigured:token.length>=32});
  if(req.method==="GET" && ["/","/access","/status"].includes(req.url) && (token.length<32 || req.url==="/status")) {
    const state = value => value ? "Conectado" : "Indisponível";
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'","X-Content-Type-Options":"nosniff"});
    return res.end(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="30"><title>VorviK | Teste web</title><style>body{background:#171a16;color:#eee9da;font:16px system-ui;margin:0;padding:24px;min-height:85vh;display:grid;place-items:center}main{width:min(100%,460px);box-sizing:border-box;background:#232820;border:1px solid #867650;border-radius:14px;padding:25px}h1{font: bold 40px Georgia;color:#e1c28a;letter-spacing:4px}p{line-height:1.6}dt{color:#b8b9ae;margin-top:14px}dd{margin:4px 0;color:#e5c98f}a{color:#e5c98f}</style><main><small>AMBIENTE DE TESTE WEB</small><h1>VorviK</h1><p>O acesso ao jogo permanece protegido durante a preparação do cliente.</p><dl><dt>Servidor Canary</dt><dd>${state(readiness.game)}</dd><dt>Servidor de login</dt><dd>${state(readiness.login)}</dd><dt>Rota HTTP de login</dt><dd>${state(loginHttpReady)}</dd><dt>Recursos gráficos 15.25</dt><dd>${browserFiles.graphicsReady()?"Instalados":"Pacote pendente"}</dd><dt>Cliente WebAssembly</dt><dd>${browserFiles.entry()?"Instalado — jogabilidade não validada":"Ainda não instalado"}</dd><dt>Acesso ao jogo</dt><dd>${token.length>=32?"Teste privado":"Chave ainda não configurada"}</dd></dl>${browserFiles.previewAvailable()?'<p><a href="/preview">Abrir cliente de teste (sem login e sem gráficos do mundo)</a></p>':""}<p><a href="/register">Criar conta de jogo</a> · <a href="/access">Acessar jogo</a></p><p><a href="/diagnostics">Diagnóstico de conexão</a></p></main></html>`);
  }
  if(req.method==="GET" && req.url==="/access") {
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; form-action 'self'; frame-ancestors 'none'","X-Content-Type-Options":"nosniff"});
    return res.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>VorviK — teste privado</title><h1>VorviK — teste privado</h1><p>Primeiro acesso? <a href="/register">Crie sua conta de jogo</a>.</p><form method="post" action="/access"><label>Chave de teste <input name="key" type="password" required autocomplete="off"></label><button>Autorizar navegador</button></form></html>');
  }
  if(req.method==="POST" && req.url==="/access") {
    if(req.headers.origin!==publicOrigin || token.length<32 || ++accessAttempts>20) return json(res,403,{error:"access_denied"});
    let size=0;const parts=[];
    req.on("data",c=>{size+=c.length;if(size>2048){json(res,413,{error:"payload_too_large"});req.destroy();}else parts.push(c);});
    req.on("error",()=>res.destroy());
    req.on("end",()=>{
      if(size>2048)return;
      if(!equal(new URLSearchParams(Buffer.concat(parts).toString()).get("key")||"",token))return json(res,403,{error:"access_denied"});
      res.writeHead(303,{"Set-Cookie":cookieName+"="+sessionValue()+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=86400","Location":"/play","Cache-Control":"no-store"});
      res.end();
    });
    return;
  }
  if(browserFiles.serve(req,res,authorized))return;
  if(req.method==="GET") {
    res.writeHead(404,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; frame-ancestors 'none'"});
    return res.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VorviK</title><h1>Página não encontrada</h1><p><a href="/access">Acessar jogo</a> · <a href="/register">Criar conta</a> · <a href="/status">Status</a></p></html>');
  }
  if(req.method!=="POST" || req.url!=="/login") return json(res,404,{error:"not_found"});
  if(!authorized(req))return json(res,403,{error:"access_denied"});
  const chunks=[];let size=0;
  req.on("data",chunk=>{size+=chunk.length;if(size>32768){json(res,413,{error:"payload_too_large"});req.destroy();}else chunks.push(chunk);});
  req.on("error",()=>res.destroy());
  req.on("end",()=>{
    if(size>32768)return;
    const body=Buffer.concat(chunks);
    const upstream=http.request({host:loginHost,port:loginPort,path:"/login",method:"POST",headers:{"Content-Type":"application/json","Content-Length":body.length},timeout:10000},reply=>{
      const parts=[];let size=0;
      reply.on("error",()=>res.destroy());
      reply.on("data",c=>{size+=c.length;if(size>2097152){reply.destroy();res.destroy();}else parts.push(c);});
      reply.on("end",()=>{
        const output=rewriteWorlds(Buffer.concat(parts).toString("utf8"));
        res.writeHead(reply.statusCode||502,{"Content-Type":reply.headers["content-type"]||"application/json","Cache-Control":"no-store"});
        res.end(output);
      });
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
  if(!["/game","/"].includes(req.url) || (publicMode&&req.headers.origin!==publicOrigin) || !authorized(req) || clients>=maxClients){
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
