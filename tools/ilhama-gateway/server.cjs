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

function createVorvikWorld(){
 const players=new Map(), mobs=new Map();
 const buildings=[{x:3,y:4,w:5,h:4,name:"Templo"},{x:12,y:4,w:5,h:4,name:"Depósito"},{x:21,y:4,w:5,h:4,name:"Mercador"},{x:3,y:15,w:5,h:4,name:"Treino"},{x:21,y:15,w:5,h:4,name:"Bosses"}];
 const portals=[{x:15,y:2,zone:"city",to:"hunt",name:"Hunt · Bosque"},{x:15,y:20,zone:"hunt",to:"city",name:"Voltar à cidade"}];
 let nextId=1;
 const monsterTypes={Wolf:{lookType:27,hp:25,xp:18,speed:82,armor:5,damage:20,loot:[{name:"Meat",id:3577,chance:55000,max:2},{name:"Wolf Paw",id:5897,chance:980,max:1}]},Slime:{lookType:19,hp:150,xp:160,speed:60,armor:15,damage:110,loot:[]}};
 for(let i=0;i<12;i++){const x=4+(i%4)*7,y=4+Math.floor(i/4)*5;const id="m"+i,name=i===0||i===3?"Slime":"Wolf",d=monsterTypes[name];mobs.set(id,{id,name,lookType:d.lookType,x,y,sx:x,sy:y,hp:d.hp,maxHp:d.hp,dir:2,deadUntil:0,nextHit:0,nextMove:0,lastDamage:0});}
 const distance=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
 const inside=(zone,x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>0&&x<30&&y>0&&y<22&&(zone!=="city"||!buildings.some(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h));
 const adjacent=[[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]];
 function route(p,g,range=0){const zone=p.zone||"hunt";const q=[{x:p.x,y:p.y,first:null}],seen=new Set([p.x+","+p.y]);for(let i=0;i<q.length;i++){const n=q[i];if(distance(n,g)<=range)return n.first;for(const [dx,dy] of adjacent){const x=n.x+dx,y=n.y+dy,k=x+","+y;if(seen.has(k)||!inside(zone,x,y)||(dx&&dy&&(!inside(zone,n.x+dx,n.y)||!inside(zone,n.x,n.y+dy))))continue;seen.add(k);q.push({x,y,first:n.first||{x,y}});}}return null;}
 function step(p,g,range=0){const n=route(p,g,range);if(!n)return false;p.dir=n.y<p.y?0:n.y>p.y?2:n.x>p.x?1:3;p.x=n.x;p.y=n.y;return true;}
 function join(name,vocation){
  if(players.size>=12||typeof name!=="string"||!/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ ]{2,19}$/u.test(name)||!["Knight","Paladin","Druid","Sorcerer"].includes(vocation)||[...players.values()].some(p=>p.name.toLowerCase()===name.toLowerCase()))return null;
  const id="p"+nextId++;const p={id,name,vocation,zone:"city",x:15,y:12,hp:100,maxHp:100,mp:60,maxMp:60,level:1,xp:0,gold:0,dir:2,goal:null,target:null,auto:false,nextMove:0,nextHit:0,nextRegen:0,notice:"Bem-vindo à cidade inicial.",kills:0,hitAt:0,lookType:129,loot:{}};players.set(id,p);return p;
 }
 function enter(p,zone){p.zone=zone;p.x=15;p.y=zone==="city"?12:19;p.goal=null;p.target=null;p.auto=false;p.notice=zone==="city"?"Você retornou à cidade.":"Bosque: toque em uma criatura para atacar.";}
 function command(p,m){
  if(!p||!m||typeof m!=="object")return;
  if(m.type==="move"&&inside(p.zone,m.x,m.y)){p.goal={x:m.x,y:m.y};p.target=null;p.auto=false;}
  else if(m.type==="attack"&&p.zone==="hunt"&&typeof m.id==="string"&&mobs.has(m.id)&&mobs.get(m.id).hp>0){p.target=m.id;p.goal=null;p.auto=false;}
  else if(m.type==="auto"&&p.zone==="hunt"){p.auto=m.on===true;p.goal=null;p.target=null;}
  else if(m.type==="portal"){const q=portals.find(q=>q.zone===p.zone&&distance(p,q)<=2);if(q)enter(p,q.to);else p.notice="Aproxime-se do portal para viajar.";}
  else if(m.type==="stop"){p.target=null;p.goal=null;p.auto=false;}
  else if(m.type==="rest"&&p.zone==="city"){p.hp=p.maxHp;p.mp=p.maxMp;p.notice="Vida e mana restauradas na cidade.";}
 }
 function tick(now){
  for(const m of mobs.values())if(m.hp===0&&now>=m.deadUntil){m.x=m.sx;m.y=m.sy;m.hp=m.maxHp;m.nextHit=now+1000;}
  for(const p of players.values()){
   if(p.zone==="city"&&now>=p.nextRegen){p.hp=Math.min(p.maxHp,p.hp+5);p.mp=Math.min(p.maxMp,p.mp+5);p.nextRegen=now+1000;}
   if(p.auto&&p.zone==="hunt"&&(!p.target||!mobs.get(p.target)?.hp)){const targets=[...mobs.values()].filter(m=>m.hp>0).sort((a,b)=>distance(p,a)-distance(p,b));p.target=targets[0]?.id||null;}
   const m=p.zone==="hunt"&&p.target?mobs.get(p.target):null;
   if(m&&m.hp>0){
    if(distance(p,m)>1&&now>=p.nextMove){step(p,m,1);p.nextMove=now+180;}
    if(distance(p,m)<=1&&now>=p.nextHit){const d=monsterTypes[m.name],damage=Math.max(1,Math.floor(10+Math.random()*17-d.armor/2));m.hp=Math.max(0,m.hp-damage);m.lastDamage=damage;m.hitAt=now;p.hitAt=now;p.nextHit=now+2000;p.notice="Ataque: "+damage;
     if(m.hp===0){m.deadUntil=now+8000;const d=monsterTypes[m.name];p.xp+=d.xp;p.kills++;p.target=null;const loot=[];for(const item of d.loot)if(Math.random()*100000<item.chance){const n=1+Math.floor(Math.random()*item.max);p.loot[item.id]=(p.loot[item.id]||0)+n;loot.push(n+" "+item.name);}p.notice=m.name+" derrotado · +"+d.xp+" XP"+(loot.length?" · "+loot.join(", "):"");if(p.xp>=p.level*100){p.xp-=p.level*100;p.level++;p.maxHp+=10;p.hp=p.maxHp;p.notice="Nível "+p.level+" alcançado!";}}
    }
   }else if(p.goal&&now>=p.nextMove){if(distance(p,p.goal)===0||!step(p,p.goal))p.goal=null;p.nextMove=now+180;}
  }
  for(const m of mobs.values()){
   if(m.hp===0)continue;
   const p=[...players.values()].filter(p=>p.zone==="hunt"&&distance(m,p)<=4).sort((a,b)=>distance(m,a)-distance(m,b))[0];
   if(!p)continue;
   if(distance(p,m)>1&&now>=m.nextMove){step(m,p,1);m.nextMove=now+Math.round(420*82/monsterTypes[m.name].speed);}
   if(distance(p,m)<=1&&now>=m.nextHit){m.nextHit=now+2000;const damage=Math.max(0,Math.floor(Math.random()*(monsterTypes[m.name].damage+1))-8);p.hp=Math.max(0,p.hp-damage);if(p.hp===0){enter(p,"city");p.hp=p.maxHp;p.notice="Você retornou ao templo.";}}
  }
 }
 function snapshot(p){return {type:"state",self:p.id,zone:p.zone,players:[...players.values()].filter(q=>q.zone===p.zone).map(({id,name,vocation,x,y,dir,hp,maxHp,mp,maxMp,level,xp,gold,target,auto,notice,kills,hitAt})=>({id,name,vocation,x,y,dir,hp,maxHp,mp,maxMp,level,xp,gold,target,auto,notice,kills,hitAt})),mobs:p.zone==="hunt"?[...mobs.values()].filter(m=>m.hp>0).map(({id,name,x,y,hp,maxHp,hitAt,lookType,dir,lastDamage})=>({id,name,x,y,hp,maxHp,hitAt,lookType,dir,lastDamage})):[],buildings:p.zone==="city"?buildings:[],portals:portals.filter(q=>q.zone===p.zone)};}
 return {players,mobs,join,command,tick,snapshot,leave:id=>players.delete(id)};
}

const vorvikHtml="<!doctype html><html lang=\"pt-BR\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>VorviK Online · Alpha 03</title><style>*{box-sizing:border-box}html,body{margin:0;height:100%;color:#e9e1cf;background:#101722;font:14px system-ui,sans-serif}button,input,select{font:inherit}button{cursor:pointer;color:#f2e1b7;background:linear-gradient(#30455d,#182638);border:1px solid #92794e;border-radius:5px;padding:10px;touch-action:manipulation}button.primary{background:linear-gradient(#dfbf7e,#a57e3d);color:#151c26;font-weight:700}button:disabled{opacity:.5;cursor:default}[hidden]{display:none!important}#welcome{min-height:100%;display:grid;place-items:center;padding:20px;background:radial-gradient(ellipse at top,#34495e,#101722 65%)}.card{width:min(100%,410px);padding:25px;border:1px solid #ad8d55;background:#182534;box-shadow:0 10px 35px #0008;border-radius:8px}h1{font:bold clamp(38px,13vw,58px) Georgia;color:#efd29a;text-align:center;letter-spacing:3px;margin:0}h2{font:20px Georgia;color:#e7ce98;margin:14px 0}p{line-height:1.5;color:#aebfd0}label{display:block;margin:12px 0;color:#c8d1da}input,select{display:block;width:100%;padding:12px;background:#0d1621;color:#eee;border:1px solid #677486;border-radius:5px;margin-top:5px}#welcome button{width:100%;margin-top:10px}#game{height:100%;height:100dvh;display:flex;flex-direction:column;overflow:hidden}header{flex:none;background:linear-gradient(#283b50,#172332);border-bottom:1px solid #aa905b;padding:7px 10px}.topline{display:flex;align-items:center;gap:8px}.seal{display:grid;place-items:center;width:35px;height:35px;background:#31475d;border:1px solid #a99260;border-radius:5px;color:#ebcf93;font:bold 23px Georgia}.name{font-weight:700}.sub{display:block;color:#b9c7d3;font-size:11px}.money{margin-left:auto;text-align:right;color:#ebc981}.bars{display:flex;gap:5px;margin-top:5px}.bar{position:relative;flex:1;overflow:hidden;height:15px;border:1px solid #68798c;border-radius:3px;background:#101923;text-align:center}.fill{position:absolute;inset:0 auto 0 0;width:0;background:#963e3f}.mana .fill{background:#386aa2}.xp .fill{background:#8f783b}.bar b{position:relative;font-size:10px;line-height:13px;text-shadow:0 1px #000}.xp{height:6px;margin-top:4px}#scene{flex:1;min-height:0;position:relative;background:#18241f;overflow:hidden}canvas{display:block;width:100%;height:100%;image-rendering:pixelated;touch-action:none}#zone{position:absolute;top:8px;left:8px;padding:5px 8px;background:#14222edc;border:1px solid #8e7953;border-radius:4px;pointer-events:none;font-size:12px}#notice{position:absolute;left:8px;right:8px;bottom:8px;text-align:center;font-size:11px;color:#fff;background:#101923b8;padding:5px;pointer-events:none}footer{flex:none;background:#142230;border-top:1px solid #9d8355;padding:6px;display:grid;grid-template-columns:repeat(4,1fr);gap:5px}footer button{font-size:11px;padding:9px 2px;min-height:45px}#menu{position:absolute;bottom:12px;right:8px;left:8px;margin:auto;max-width:360px;background:#172635f5;border:1px solid #a68a53;padding:14px;border-radius:6px}#menu button{width:100%;margin-top:5px}#conn{color:#e1bb74;font-size:12px;text-align:center;min-height:16px}</style></head><body><section id=\"welcome\"><form class=\"card\" id=\"join\"><h1>VorviK</h1><p style=\"text-align:center;color:#d8bd82;letter-spacing:3px\">ONLINE · ALPHA 03</p><h2>Comece sua aventura</h2><p>Primeiro teste do mundo independente. Personagem temporário, sem cadastro ou progresso salvo.</p><label>Nome do personagem<input id=\"nick\" maxlength=\"20\" minlength=\"3\" required autocomplete=\"off\" placeholder=\"Seu personagem\"></label><label>Vocação<select id=\"voc\"><option>Knight</option><option>Paladin</option><option>Druid</option><option>Sorcerer</option></select></label><button class=\"primary\" id=\"go\">Entrar no mundo</button><p id=\"conn\" role=\"status\"></p></form></section><section id=\"game\" hidden><header><div class=\"topline\"><span class=\"seal\">V</span><div><span class=\"name\" id=\"name\"></span><span class=\"sub\" id=\"lv\"></span></div><div class=\"money\" id=\"gold\"></div></div><div class=\"bars\"><div class=\"bar\"><span class=\"fill\" id=\"hpfill\"></span><b id=\"hp\"></b></div><div class=\"bar mana\"><span class=\"fill\" id=\"mpfill\"></span><b id=\"mp\"></b></div></div><div class=\"bar xp\"><span class=\"fill\" id=\"xpfill\"></span></div></header><div id=\"scene\"><canvas id=\"map\"></canvas><span id=\"zone\"></span><span id=\"art-status\" style=\"position:absolute;right:8px;top:9px;font-size:10px;background:#162331d9;padding:4px;color:#d5c9a7;pointer-events:none\">Carregando sprites</span><span id=\"notice\"></span><section id=\"menu\" hidden><h2 id=\"menutitle\"></h2><p id=\"menutext\"></p><button id=\"travel\">Usar portal próximo</button><button id=\"rest\">Descansar na cidade</button><button id=\"closemenu\">Fechar</button></section></div><footer><button id=\"hunt\">Caçar</button><button id=\"auto\">Auto: OFF</button><button id=\"stop\">Parar</button><button id=\"more\">Mais</button></footer></section><script src=\"/vorvik-alpha.js\"></script></body></html>";
const vorvikClient="\n\"use strict\";\nconst $=id=>document.getElementById(id),canvas=$(\"map\"),ctx=canvas.getContext(\"2d\");let socket,state=null,me=null,camera={x:0,y:0,t:32},closed=false;\n\nconst visualPositions=new Map();\nfunction visual(actor){const now=performance.now();let v=visualPositions.get(actor.id);if(!v||v.zone!==state.zone||Math.abs(v.tx-actor.x)>2||Math.abs(v.ty-actor.y)>2){v={x:actor.x,y:actor.y,tx:actor.x,ty:actor.y,fromX:actor.x,fromY:actor.y,start:now,zone:state.zone};visualPositions.set(actor.id,v);}\n if(v.tx!==actor.x||v.ty!==actor.y){v.fromX=v.x;v.fromY=v.y;v.tx=actor.x;v.ty=actor.y;v.start=now;}\n const ratio=Math.min(1,(now-v.start)/(actor.mob?400:170));v.x=v.fromX+(v.tx-v.fromX)*ratio;v.y=v.fromY+(v.ty-v.fromY)*ratio;return {x:v.x,y:v.y,moving:Math.abs(v.x-v.tx)+Math.abs(v.y-v.ty)>.01};}\n\n\nlet artCatalog=null;const artSheets=new Map(),artPending=new Set();\nasync function loadArt(){try{const r=await fetch(\"/vorvik-art/catalog\");if(!r.ok)throw Error();artCatalog=await r.json();$(\"art-status\").textContent=\"Sprites 15.25: carregando\";}catch{$(\"art-status\").textContent=\"Gráficos provisórios\";}}\nloadArt();\nfunction sheetFor(key){if(artSheets.has(key))return artSheets.get(key);if(artPending.has(key))return null;artPending.add(key);fetch(\"/vorvik-art/sheet/\"+key).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()}).then(buf=>{if(buf.byteLength!==384*384*4)throw Error();const c=document.createElement(\"canvas\");c.width=c.height=384;c.getContext(\"2d\").putImageData(new ImageData(new Uint8ClampedArray(buf),384,384),0,0);artSheets.set(key,c);$(\"art-status\").textContent=\"Sprites 15.25 · parcial\";}).catch(()=>{$(\"art-status\").textContent=\"Sprites parciais / provisórios\";});return null;}\nfunction drawActorArt(actor,x,y,t,moving){\n const id=actor.lookType||(actor.mob?(actor.name===\"Wolf\"?27:19):129),groups=artCatalog?.looks?.[id];\n if(!groups?.length)return false;const group=groups.find(g=>g.kind===(moving?1:0))||groups[0],phase=moving?Math.floor(performance.now()/130)%group.frames.length:Math.floor(performance.now()/320)%group.frames.length;\n const sid=group.frames[phase][actor.dir??2],r=artCatalog.sprites[sid];if(!r)return false;const sheet=sheetFor(r.sheet);if(!sheet)return false;\n ctx.drawImage(sheet,r.x,r.y,r.w,r.h,Math.round(x+t-r.w*t/32),Math.round(y+t-r.h*t/32),r.w*t/32,r.h*t/32);return true;\n}\n\nconst send=m=>{if(socket?.readyState===1)socket.send(JSON.stringify(m));};\n$(\"join\").addEventListener(\"submit\",e=>{e.preventDefault();$(\"go\").disabled=true;$(\"conn\").textContent=\"Conectando ao novo mundo…\";closed=false;socket=new WebSocket((location.protocol===\"https:\"?\"wss://\":\"ws://\")+location.host+\"/vorvik-world\");socket.onopen=()=>send({type:\"join\",name:$(\"nick\").value.trim(),vocation:$(\"voc\").value});socket.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.type===\"error\"){$(\"conn\").textContent=m.message;$(\"go\").disabled=false;socket.close();return}if(m.type===\"state\"){state=m;me=m.players.find(p=>p.id===m.self);if(!me)return;$(\"welcome\").hidden=true;$(\"game\").hidden=false;update();}};socket.onclose=()=>{$(\"go\").disabled=false;$(\"welcome\").hidden=false;$(\"game\").hidden=true;state=null;me=null;visualPositions.clear();if(!closed)$(\"conn\").textContent=\"Conexão encerrada. Entre novamente para testar.\";};socket.onerror=()=>{$(\"conn\").textContent=\"Servidor indisponível.\";};});\nfunction update(){$(\"name\").textContent=me.name;$(\"lv\").textContent=me.vocation+\" · Nível \"+me.level;$(\"gold\").textContent=\"Ouro \"+me.gold;$(\"hp\").textContent=\"HP \"+me.hp+\"/\"+me.maxHp;$(\"mp\").textContent=\"MP \"+me.mp+\"/\"+me.maxMp;$(\"hpfill\").style.width=100*me.hp/me.maxHp+\"%\";$(\"mpfill\").style.width=100*me.mp/me.maxMp+\"%\";$(\"xpfill\").style.width=100*me.xp/(me.level*100)+\"%\";$(\"zone\").textContent=(state.zone===\"city\"?\"Cidade inicial\":\"Bosque · Hunt\")+\" · \"+state.players.length+\" online\";$(\"notice\").textContent=me.notice;$(\"auto\").textContent=\"Auto: \"+(me.auto?\"ON\":\"OFF\");$(\"auto\").disabled=state.zone!==\"hunt\";$(\"rest\").disabled=state.zone!==\"city\";}\nfunction rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));}\nfunction label(s,x,y,t,c=\"#f5e8bb\"){ctx.font=\"bold \"+Math.max(9,t*.28)+\"px system-ui\";ctx.textAlign=\"center\";ctx.strokeStyle=\"#121915\";ctx.lineWidth=3;ctx.strokeText(s,x,y);ctx.fillStyle=c;ctx.fillText(s,x,y);}\nfunction render(){requestAnimationFrame(render);if(!state||!me||$(\"game\").hidden)return;const w=canvas.clientWidth,h=canvas.clientHeight;if(w<1||h<1)return;if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}ctx.imageSmoothingEnabled=false;const t=Math.max(25,Math.min(40,Math.floor(w/10)));const mv=visual(me);const ox=Math.round(w/2-(mv.x+.5)*t),oy=Math.round(h/2-(mv.y+.5)*t);camera={x:ox,y:oy,t};rect(0,0,w,h,\"#1c2923\");\n for(let y=0;y<23;y++)for(let x=0;x<31;x++){const xx=ox+x*t,yy=oy+y*t;if(xx+t<0||yy+t<0||xx>w||yy>h)continue;const n=(x*91+y*37)%9;const road=state.zone===\"city\"&&(Math.abs(x-15)<=1||Math.abs(y-11)<=1);rect(xx,yy,t,t,road?[\"#8f8774\",\"#99917d\",\"#807968\"][n%3]:[\"#4b653e\",\"#536f42\",\"#587447\"][n%3]);if(road){rect(xx,yy+t-1,t,1,\"#6b6758\");rect(xx+(y%2?t/2:0),yy,1,t,\"#706b5a\")}else{rect(xx+t*.18,yy+t*.7,2,3,\"#304c2b\");rect(xx+t*.65,yy+t*.3,2,2,\"#769055\");if((x===0||x===30||y===0||y===22)||(state.zone===\"hunt\"&&n===0&&x!==15)){rect(xx+t*.22,yy+t*.08,t*.56,t*.75,\"#304b32\");rect(xx+t*.11,yy+t*.05,t*.78,t*.48,\"#3d5c35\");}}}\n for(const b of state.buildings){const x=ox+b.x*t,y=oy+b.y*t,bw=b.w*t,bh=b.h*t;rect(x,y+t*.8,bw,bh-t*.8,\"#91826a\");rect(x+2,y+t*.9,bw-4,t*.6,\"#776750\");rect(x,y,bw,t,\"#4b414c\");for(let j=0;j<b.w;j++)rect(x+j*t,y+t*.15,t-1,t*.63,j%2?\"#6b5660\":\"#5d4a55\");rect(x+bw*.43,y+bh-t,t*.65,t,\"#3c3029\");label(b.name,x+bw/2,y+bh+t*.3,t);}\n for(const p of state.portals){const x=ox+p.x*t,y=oy+p.y*t;rect(x+3,y+3,t-6,t-6,\"#344e69\");ctx.strokeStyle=\"#e1c37d\";ctx.lineWidth=2;ctx.strokeRect(x+4,y+4,t-8,t-8);label(p.name,x+t/2,y-3,t);}\n const actors=[...state.mobs.map(m=>({...m,mob:true})),...state.players].sort((a,b)=>a.y-b.y);\n for(const a of actors){const v=visual(a),x=ox+v.x*t,y=oy+v.y*t,s=t/16;ctx.fillStyle=\"#0005\";ctx.beginPath();ctx.ellipse(x+t/2,y+t*.83,t*.3,t*.12,0,0,Math.PI*2);ctx.fill();if(drawActorArt(a,x,y,t,v.moving)){}else if(a.mob){if(a.name===\"Wolf\"){rect(x+3*s,y+6*s,10*s,6*s,\"#8c8580\");rect(x+10*s,y+3*s,5*s,6*s,\"#a49a90\");rect(x+11*s,y+2*s,2*s,3*s,\"#514b48\");rect(x+3*s,y+12*s,2*s,2*s,\"#47413c\");rect(x+10*s,y+12*s,2*s,2*s,\"#47413c\");}else{rect(x+3*s,y+6*s,10*s,7*s,\"#6b984c\");rect(x+5*s,y+4*s,6*s,2*s,\"#8fbc5e\");rect(x+5*s,y+8*s,s,s,\"#263f28\");rect(x+10*s,y+8*s,s,s,\"#263f28\");}}else{rect(x+5*s,y+2*s,6*s,5*s,\"#d7ad7e\");rect(x+4*s,y+1*s,8*s,3*s,\"#8e9aab\");rect(x+4*s,y+7*s,8*s,5*s,a.id===me.id?\"#507a9b\":\"#956b9c\");rect(x+2*s,y+7*s,2*s,5*s,\"#ad967a\");rect(x+12*s,y+7*s,2*s,5*s,\"#ad967a\");rect(x+5*s,y+12*s,3*s,3*s,\"#4a4641\");rect(x+9*s,y+12*s,3*s,3*s,\"#4a4641\");}if(a.id===me.target){ctx.strokeStyle=\"#dabe6f\";ctx.lineWidth=2;ctx.strokeRect(x+2,y+2,t-4,t-4)}if(a.hitAt&&Date.now()-a.hitAt<260){rect(x+t*.2,y+t*.2,t*.6,t*.6,\"#f3ca6b66\");if(a.mob)label(String(a.lastDamage??0),x+t/2,y-t*.4,t,\"#ffad7c\");}label(a.name,x+t/2,y-4,t,a.id===me.id?\"#bce497\":\"#f2dfbd\");rect(x+3,y+t-3,t-6,3,\"#292d26\");rect(x+3,y+t-3,(t-6)*a.hp/a.maxHp,3,a.mob?\"#ce5d4e\":\"#66b875\");}\n}\nrequestAnimationFrame(render);\ncanvas.addEventListener(\"pointerdown\",e=>{if(!me)return;const r=canvas.getBoundingClientRect(),x=Math.floor((e.clientX-r.left-camera.x)/camera.t),y=Math.floor((e.clientY-r.top-camera.y)/camera.t);const m=state.mobs.find(m=>m.x===x&&m.y===y);if(m)send({type:\"attack\",id:m.id});else send({type:\"move\",x,y});});\ndocument.addEventListener(\"keydown\",e=>{if(!me||![\"ArrowUp\",\"ArrowDown\",\"ArrowLeft\",\"ArrowRight\"].includes(e.key))return;e.preventDefault();const [dx,dy]=({ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]})[e.key];send({type:\"move\",x:me.x+dx,y:me.y+dy});});\n$(\"hunt\").onclick=()=>{if(!me)return;const p=state.portals[0];if(Math.max(Math.abs(p.x-me.x),Math.abs(p.y-me.y))<=2)send({type:\"portal\"});else{send({type:\"move\",x:p.x,y:p.y});$(\"notice\").textContent=\"Caminhando ao portal. Toque em Caçar novamente ao chegar.\";}};\n$(\"auto\").onclick=()=>send({type:\"auto\",on:!me.auto});$(\"stop\").onclick=()=>send({type:\"stop\"});$(\"more\").onclick=()=>{$(\"menu\").hidden=false;$(\"menutitle\").textContent=\"VorviK · Alpha 03\";$(\"menutext\").textContent=\"Cidade e hunt de teste. Depósito, treino e bosses são locais previstos; ainda não têm funções.\"};$(\"closemenu\").onclick=()=>{$(\"menu\").hidden=true};$(\"travel\").onclick=()=>send({type:\"portal\"});$(\"rest\").onclick=()=>send({type:\"rest\"});\n";


/* Independent 15.25 sprite reader. Bounded LZMA1 and protobuf decoding. */
function vorvikUnlzma(input,offset,cap){
 const prop=input[offset];if(prop>=225)throw Error("LZMA properties");
 const lc=prop%9,lp=Math.floor(prop/9)%5,pb=Math.floor(prop/45);
 if(lc+lp>4||pb>4||offset+18>input.length)throw Error("LZMA parameters");
 let pos=offset+13,range=0xffffffff,code=0;
 function byte(){if(pos>=input.length)throw Error("LZMA truncated");return input[pos++];}
 if(byte()!==0)throw Error("LZMA marker");
 for(let i=0;i<4;i++)code=(code*256+byte())>>>0;
 const probs=n=>new Uint16Array(n).fill(1024);
 function bit(p,i){const v=p[i];if(v===undefined)throw Error("LZMA model");const bound=((range>>>11)*v)>>>0;let b;
 if(code<bound){range=bound;p[i]=v+((2048-v)>>>5);b=0;}else{range=(range-bound)>>>0;code=(code-bound)>>>0;p[i]=v-(v>>>5);b=1;}
 if(range<0x1000000){range=(range*256)>>>0;code=(code*256+byte())>>>0;}return b;}
 function tree(p,start,n){let m=1;for(let i=0;i<n;i++)m=m*2+bit(p,start+m);return m-(1<<n);}
 function rev(p,start,n){let m=1,v=0;for(let i=0;i<n;i++){const b=bit(p,start+m);m=m*2+b;v+=b*2**i;}return v;}
 function direct(n){let v=0;for(let i=0;i<n;i++){range=range>>>1;let b=0;if(code>=range){code=(code-range)>>>0;b=1;}v=v*2+b;if(range<0x1000000){range=(range*256)>>>0;code=(code*256+byte())>>>0;}}return v;}
 const match=probs(192),rep=probs(12),g0=probs(12),g1=probs(12),g2=probs(12),short=probs(192),literal=probs(0x300<<(lc+lp)),slots=probs(256),spec=probs(114),align=probs(16);
 const lenModel=()=>({choice:probs(2),low:probs(128),mid:probs(128),high:probs(256)}),len=lenModel(),rlen=lenModel();
 function length(m,ps){return !bit(m.choice,0)?tree(m.low,ps*8,3):!bit(m.choice,1)?8+tree(m.mid,ps*8,3):16+tree(m.high,0,8);}
 const out=new Uint8Array(cap);let at=0,state=0,r0=0,r1=0,r2=0,r3=0;
 function previous(d){if(d>=at)throw Error("LZMA distance");return out[at-d-1];}
 while(at<=cap){const ps=at&((1<<pb)-1);
 if(!bit(match,state*16+ps)){
  if(at===cap)throw Error("LZMA output limit");
  const prev=at?out[at-1]:0,base=0x300*((((at&((1<<lp)-1))<<lc)+(prev>>>(8-lc))));let sym=1;
  if(state>=7){let mb=previous(r0);while(sym<256){const b=(mb>>>7)&1;mb=(mb<<1)&255;const k=bit(literal,base+((1+b)<<8)+sym);sym=sym*2+k;if(k!==b)break;}}
  while(sym<256)sym=sym*2+bit(literal,base+sym);out[at++]=sym-256;state=state<4?0:state<10?state-3:state-6;continue;
 }
 let n;
 if(bit(rep,state)){
  if(!bit(g0,state)){if(!bit(short,state*16+ps)){if(at===cap)throw Error("LZMA output limit");const v=previous(r0);out[at++]=v;state=state<7?9:11;continue;}}
  else{let d;if(!bit(g1,state))d=r1;else{if(!bit(g2,state))d=r2;else{d=r3;r3=r2;}r2=r1;}r1=r0;r0=d;}
  n=length(rlen,ps)+2;state=state<7?8:11;
 }else{
  r3=r2;r2=r1;r1=r0;n=length(len,ps)+2;state=state<7?7:10;
  const sl=tree(slots,Math.min(n-2,3)*64,6);
  if(sl<4)r0=sl;else{const db=(sl>>>1)-1;r0=(2+(sl&1))*2**db;
   if(sl<14)r0+=rev(spec,r0-sl-1,db);else{r0+=direct(db-4)*16+rev(align,0,4);if(r0===0xffffffff)return out.subarray(0,at);}
  }
 }
 if(r0>=at||at+n>cap)throw Error("LZMA copy bounds");
 for(let i=0;i<n;i++){const v=previous(r0);out[at++]=v;}
 }
 throw Error("LZMA missing terminator");
}
function vorvikFields(buf){
 let pos=0;const fields=[];
 function v(){let n=0,m=1;for(let i=0;i<10;i++){if(pos>=buf.length)throw Error("protobuf truncated");const b=buf[pos++];n+=(b&127)*m;if(!(b&128)){if(!Number.isSafeInteger(n))throw Error("protobuf value");return n;}m*=128;}throw Error("protobuf varint");}
 while(pos<buf.length){const tag=v(),id=Math.floor(tag/8),wire=tag%8;if(!id)throw Error("protobuf tag");let value;if(wire===0)value=v();else if(wire===2){const n=v();if(pos+n>buf.length)throw Error("protobuf bounds");value=buf.subarray(pos,pos+n);pos+=n;}else if(wire===1||wire===5){pos+=wire===1?8:4;if(pos>buf.length)throw Error("protobuf fixed");continue;}else throw Error("protobuf wire");fields.push([id,value]);}
 return fields;
}
function vorvikAppearanceCatalog(bytes,selected){
 const result={};
 for(const [type,data] of vorvikFields(bytes)){
  if(type!==2||typeof data==="number")continue;
  const fields=vorvikFields(data),id=fields.find(f=>f[0]===1)?.[1];
  if(!selected.includes(id))continue;
  const groups=[];
  for(const [,group] of fields.filter(f=>f[0]===2)){
   const g=vorvikFields(group),kind=g.find(f=>f[0]===1)?.[1]??0,raw=g.find(f=>f[0]===3)?.[1];if(!raw)continue;
   const f=vorvikFields(raw),num=(i,d)=>f.find(a=>a[0]===i)?.[1]??d,ids=[];
   for(const [,v] of f.filter(a=>a[0]===5)){if(typeof v==="number")ids.push(v);else{let x=0,m=1;for(const b of v){x+=(b&127)*m;if(b&128)m*=128;else{ids.push(x);x=0;m=1;}}if(m!==1)throw Error("Packed sprite ids");}}
   const nx=num(1,1),ny=num(2,1),nz=num(3,1),layers=num(4,1),stride=nx*ny*nz*layers;
   if(!Number.isInteger(stride)||stride<1||ids.length%stride||ids.length>5000)continue;
   const phases=ids.length/stride;if(phases<1||phases>100)continue;
   const frames=[];for(let ph=0;ph<phases;ph++)frames.push(Array.from({length:4},(_,d)=>ids[ph*stride+(d%nx)*layers]));
   groups.push({kind,frames});
  }
  if(groups.length)result[id]=groups;
 }
 return result;
}
function vorvikBitmap(bmp){
 if(bmp.length<54||bmp[0]!==66||bmp[1]!==77)throw Error("Sprite bitmap");
 const dv=new DataView(bmp.buffer,bmp.byteOffset,bmp.byteLength),off=dv.getUint32(10,true),w=dv.getInt32(18,true),h=dv.getInt32(22,true);
 if(w!==384||Math.abs(h)!==384||dv.getUint16(28,true)!==32||off+384*384*4>bmp.length)throw Error("Sprite bitmap bounds");
 const rgba=new Uint8Array(384*384*4);
 for(let y=0;y<384;y++)for(let x=0;x<384;x++){const i=off+((h>0?383-y:y)*384+x)*4,o=(y*384+x)*4;const b=bmp[i],g=bmp[i+1],r=bmp[i+2];rgba[o]=r;rgba[o+1]=g;rgba[o+2]=b;rgba[o+3]=r===255&&g===0&&b===255?0:bmp[i+3];}return rgba;
}
function createVorvikArt(){
 const fs=require("node:fs"),path=require("node:path"),zlib=require("node:zlib");
 const root=path.resolve(process.env.CLIENT_DIR||path.join(__dirname,"client-dist"));
 let meta=null,failedAt=0;const cache=new Map(),badSheets=new Set(),layouts=[[32,32],[32,64],[64,32],[64,64],[32,96],[32,128],[32,192],[32,384],[64,96],[64,128],[64,192],[64,384],[96,32],[96,64],[96,96],[96,128],[96,192],[96,384],[128,32],[128,64],[128,96],[128,128],[128,192],[128,384],[192,32],[192,64],[192,96],[192,128],[192,192],[192,384],[384,32],[384,64],[384,96],[384,128],[384,192],[384,384]];
 function prepare(){
  if(meta)return meta;if(Date.now()-failedAt<30000)throw Error("Assets temporarily unavailable");
  try{
   const manifest=JSON.parse(fs.readFileSync(path.join(root,"ilhama-assets-manifest.json"),"utf8"));
   if(!manifest.ready||manifest.version!==1525||!Array.isArray(manifest.files)||!Array.isArray(manifest.packs))throw Error("Missing assets");
   const files=new Map(manifest.files.map(f=>[f.name,f]));
   function read(name){const f=files.get(name),pack=f&&manifest.packs[f.pack];if(!pack||!/^ilhama-pack-\d{3}\.bin$/.test(pack.name)||!Number.isSafeInteger(f.offset)||!Number.isSafeInteger(f.bytes)||f.offset<0||f.bytes<1||f.bytes>8388608||f.offset+f.bytes>pack.bytes)throw Error("Asset entry");
    const fd=fs.openSync(path.join(root,"assets-1525",pack.name),"r");try{const out=Buffer.alloc(f.bytes);let n=0;while(n<out.length){const k=fs.readSync(fd,out,n,out.length-n,f.offset+n);if(!k)throw Error("Asset truncated");n+=k;}return out;}finally{fs.closeSync(fd);}}
   const catalog=JSON.parse(read("catalog-content.json").toString("utf8")),appearance=catalog.find(f=>f.type==="appearances");
   if(!appearance)throw Error("Appearance catalog missing");
   const looks=vorvikAppearanceCatalog(read(appearance.file),[19,27,128,129,136]);
   const ids=new Set(Object.values(looks).flatMap(g=>g.flatMap(x=>x.frames.flat())));
   const sheets=catalog.filter(f=>f.type==="sprite"&&layouts[f.spritetype]&&Number.isInteger(f.firstspriteid)&&Number.isInteger(f.lastspriteid));
   const sprites={},allowed=new Map();
   for(const id of ids){const f=sheets.find(f=>id>=f.firstspriteid&&id<=f.lastspriteid);if(!f)continue;const [w,h]=layouts[f.spritetype],col=384/w,idx=id-f.firstspriteid;if(idx<0||idx>=col*(384/h))continue;const key=String(f.firstspriteid);allowed.set(key,f.file);sprites[id]={sheet:key,x:(idx%col)*w,y:Math.floor(idx/col)*h,w,h};}
   if(!looks[19]||!looks[27]||!Object.keys(sprites).length)throw Error("Selected appearances unavailable");
   meta={read,allowed,public:{version:1525,looks,sprites}};return meta;
  }catch(e){failedAt=Date.now();throw e;}
 }
 function sheet(key){
  const m=prepare();if(!m.allowed.has(key))return null;if(cache.has(key))return cache.get(key);if(badSheets.has(key))throw Error("Unavailable sheet");
  try{
   const input=m.read(m.allowed.get(key));let pos=0;while(pos<32&&input[pos]===0)pos++;
   if(pos+5>32||input[pos]!==0x70||input[pos+1]!==0x0a||input[pos+2]!==0xfa||input[pos+3]!==0x80||input[pos+4]!==0x24)throw Error("Sprite header");
   pos+=5;while(pos<32&&(input[pos++]&128)){}if(pos!==32)throw Error("Sprite header length");
   const rgba=vorvikBitmap(vorvikUnlzma(input,pos,4*384*384+4096)),packed=zlib.gzipSync(rgba,{level:3});
   if(cache.size>=24)cache.delete(cache.keys().next().value);cache.set(key,packed);return packed;
  }catch(e){badSheets.add(key);throw e;}
 }
 return {catalog:()=>prepare().public,sheet};
}

const vorvikArt=createVorvikArt();
const vorvik=createVorvikWorld();
const vorvikWs=new WebSocketServer({noServer:true,maxPayload:2048,perMessageDeflate:false});
const vorvikConnections=new Set();
const vorvikTick=setInterval(()=>{vorvik.tick(Date.now());for(const c of vorvikConnections){if(c.p&&c.ws.readyState===WebSocket.OPEN){if(c.ws.bufferedAmount>65536){c.ws.terminate();continue;}c.ws.send(JSON.stringify(vorvik.snapshot(c.p)));}}},100);vorvikTick.unref();
function vorvikUpgrade(req,socket,head){
 if(!publicMode||req.headers.origin!==publicOrigin||vorvikConnections.size>=12){socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");return;}
 vorvikWs.handleUpgrade(req,socket,head,ws=>{
  const c={ws,p:null,count:0,window:Date.now(),alive:true};vorvikConnections.add(c);
  const timeout=setTimeout(()=>{if(!c.p)ws.terminate()},15000);
  const ping=setInterval(()=>{if(!c.alive){ws.terminate();return;}c.alive=false;ws.ping()},25000);
  ws.on("pong",()=>c.alive=true);
  ws.on("message",(raw,binary)=>{if(binary){ws.terminate();return;}const now=Date.now();if(now-c.window>=1000){c.window=now;c.count=0;}if(++c.count>24){ws.terminate();return;}let m;try{m=JSON.parse(raw.toString())}catch{return;}if(!m||typeof m!=="object")return;if(!c.p){if(m.type!=="join")return;c.p=vorvik.join(m.name,m.vocation);if(!c.p){ws.send(JSON.stringify({type:"error",message:"Nome inválido, em uso ou servidor cheio."}));return;}clearTimeout(timeout);}else vorvik.command(c.p,m);});
  ws.on("error",()=>ws.terminate());ws.on("close",()=>{clearInterval(ping);clearTimeout(timeout);vorvikConnections.delete(c);if(c.p)vorvik.leave(c.p.id);});
 });
}

const server=http.createServer((req,res)=>{
  const pagePath = req.url.split("?")[0];
  if(publicMode&&req.method==="GET"&&pagePath==="/vorvik-art/catalog"){try{return json(res,200,vorvikArt.catalog());}catch{return json(res,503,{error:"art_unavailable"});}}
  if(publicMode&&req.method==="GET"&&/^\/vorvik-art\/sheet\/\d{1,10}$/.test(pagePath)){try{const data=vorvikArt.sheet(pagePath.split("/").pop());if(!data)return json(res,404,{error:"unknown_sheet"});res.writeHead(200,{"Content-Type":"application/octet-stream","Content-Encoding":"gzip","Cache-Control":"public,max-age=3600","X-Content-Type-Options":"nosniff"});return res.end(data);}catch{return json(res,503,{error:"sheet_unavailable"});}}

  if(publicMode&&req.method==="GET"&&["/","/world"].includes(pagePath)){
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self' "+publicOrigin.replace(/^https:/,"wss:")+"; frame-ancestors 'none'; base-uri 'none'; form-action 'none'","X-Content-Type-Options":"nosniff"});
    return res.end(vorvikHtml);
  }
  if(publicMode&&req.method==="GET"&&pagePath==="/vorvik-alpha.js"){
    res.writeHead(200,{"Content-Type":"application/javascript; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});return res.end(vorvikClient);
  }
  if(publicMode&&["GET","HEAD"].includes(req.method)&&["/play","/play/","/world/","/client","/client/","/client/otclient.html","/client/index.html","/otclient.html"].includes(pagePath)){res.writeHead(302,{Location:"/world","Cache-Control":"no-store"});return res.end();}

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
  if(req.url==="/vorvik-world")return vorvikUpgrade(req,socket,head);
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
