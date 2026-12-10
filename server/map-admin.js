'use strict';
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const ADMIN_PATH='/Editmapadmin',COOKIE='__Host-ilhama-map-admin',LOGIN_COOKIE='__Host-ilhama-map-login';
const digest=s=>crypto.createHash('sha256').update(String(s)).digest();
function install(app,express,options={}){
 const password=process.env.MAP_ADMIN_PASSWORD,username=process.env.MAP_ADMIN_USER||'Admin';
 const expected=password?digest(password):null,sessions=new Map(),attempts=new Map();
 const lifetime=8*60*60*1000,windowMs=15*60*1000;
 const noStore=res=>res.set({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'same-origin'});
 const sessionKey=req=>{const token=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);return token&&/^[a-f0-9]{64}$/.test(token)?digest(token).toString('hex'):null;};
 const authenticated=req=>{const k=sessionKey(req),expires=k&&sessions.get(k);if(!expires)return false;if(expires<Date.now()){sessions.delete(k);return false;}return true;};
 const sameOrigin=req=>{if(req.get('sec-fetch-site')==='cross-site')return false;const origin=req.get('origin');return !origin||origin==='https://'+req.get('host')||(!process.env.RENDER&&origin==='http://'+req.get('host'));};
 const loginCookieOptions={httpOnly:true,secure:true,sameSite:'strict',path:'/'};
 function validLogin(req){const origin=req.get('origin'),site=req.get('sec-fetch-site');if(site==='cross-site'||(origin&&origin!=='null'&&!sameOrigin(req)))return false;const nonce=req.body?.csrf,stored=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(LOGIN_COOKIE+'='))?.slice(LOGIN_COOKIE.length+1);return typeof nonce==='string'&&typeof stored==='string'&&/^[a-f0-9]{64}$/.test(nonce)&&/^[a-f0-9]{64}$/.test(stored)&&crypto.timingSafeEqual(digest(nonce),digest(stored));}
 function loginPage(res,error='',status=200){noStore(res);const nonce=crypto.randomBytes(32).toString('hex');res.cookie(LOGIN_COOKIE,nonce,{...loginCookieOptions,maxAge:10*60*1000});res.status(status).set('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'").type('html').send(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ilhama · Administração</title><style>*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#14241e;color:#f3e3bb;font:16px system-ui}main{width:min(92vw,390px);padding:28px;background:#22372c;border:1px solid #9d8658;border-radius:14px}h1{font-size:24px;margin:0 0 6px}p{color:#d4c8aa}label{display:block;margin-top:18px}input,button{width:100%;padding:12px;margin-top:6px;border:1px solid #9d8658;border-radius:7px;font:inherit}input{background:#15271f;color:#fff}button{background:#d3aa60;color:#21271d;font-weight:700;margin-top:22px}small{color:#f1a7a0}a{color:#e3c58a}</style><main><h1>ILHAMA</h1><p>Editor de mapas · acesso administrativo</p><form method="post" action="/Editmapadmin/login"><input type="hidden" name="csrf" value="${nonce}"><label for="user">ID</label><input id="user" name="user" autocomplete="username" required maxlength="100"><label for="password">Senha</label><input id="password" name="password" type="password" autocomplete="current-password" required maxlength="256"><button>Entrar no editor</button></form><small role="alert">${error}</small><p><a href="/grande-ilhama.html">Voltar ao porto</a></p></main></html>`);}
 app.get(['/Editmapadmin','/editor-porto'],(req,res)=>{noStore(res);if(req.path.toLowerCase()==='/editor-porto')return res.redirect(302,ADMIN_PATH);if(!expected)return loginPage(res,'Acesso administrativo ainda não configurado.',503);if(!authenticated(req))return loginPage(res);const html=fs.readFileSync(path.join(__dirname,'../public/grande-ilhama.html'),'utf8');res.type('html').send(html.replace('<body>','<body data-editor-admin="true">'));});
 app.post('/Editmapadmin/login',express.urlencoded({extended:false,limit:'2kb'}),(req,res)=>{noStore(res);if(!expected)return loginPage(res,'Acesso administrativo ainda não configurado.',503);if(!validLogin(req))return loginPage(res,'Sessão do formulário expirada ou cookies bloqueados. Tente novamente nesta página.',403);
 const now=Date.now();for(const [k,a] of attempts)if(a.until<now)attempts.delete(k);for(const [k,t] of sessions)if(t<now)sessions.delete(k);
 const ip=req.ip||'unknown';if(!attempts.has(ip)&&attempts.size>=2048)return loginPage(res,'Muitas tentativas. Tente novamente mais tarde.',429);
 const a=attempts.get(ip)||{count:0,until:now+windowMs};if(a.count>=5)return loginPage(res,'Muitas tentativas. Tente novamente mais tarde.',429);
 const user=typeof req.body?.user==='string'?req.body.user:'',pass=typeof req.body?.password==='string'?req.body.password:'';
 const ok=crypto.timingSafeEqual(digest(user),digest(username))&&crypto.timingSafeEqual(digest(pass),expected);
 if(!ok){a.count++;attempts.set(ip,a);return loginPage(res,'ID ou senha incorretos.',401);}attempts.delete(ip);
 res.clearCookie(LOGIN_COOKIE,loginCookieOptions);const old=sessionKey(req);if(old)sessions.delete(old);if(sessions.size>=128)sessions.delete(sessions.keys().next().value);
 const token=crypto.randomBytes(32).toString('hex');sessions.set(digest(token).toString('hex'),now+lifetime);res.cookie(COOKIE,token,{httpOnly:true,secure:true,sameSite:'strict',path:'/',maxAge:lifetime});res.redirect(303,ADMIN_PATH);});
 app.post('/Editmapadmin/logout',(req,res)=>{if(!sameOrigin(req))return res.sendStatus(403);const key=sessionKey(req);if(key)sessions.delete(key);noStore(res);res.clearCookie(COOKIE,{httpOnly:true,secure:true,sameSite:'strict',path:'/'});res.redirect(303,ADMIN_PATH);});
 app.get('/grande-ilhama.html',(_,res)=>{noStore(res);res.sendFile(path.join(__dirname,'../public/grande-ilhama.html'));});
 const db=options.db,base=require('../public/grande-map'),editor=require('../public/grande-editor');
 const table='ilhama_map_revisions',sector='06/23';let publishing=false;
 async function latest(){const {data,error}=await db.from(table).select('revision,snapshot,published_at').eq('sector',sector).order('revision',{ascending:false}).limit(1).maybeSingle();if(error)throw Error(error.message);return data||{revision:0,snapshot:null,published_at:null};}
 app.get('/api/maps/porto',async(req,res)=>{noStore(res);try{res.json(await latest());}catch(e){console.error('Map read:',e.message);res.status(503).json({error:'Mapa oficial temporariamente indisponível.'});}});
 app.post('/Editmapadmin/publish',(req,res,next)=>{noStore(res);if(!authenticated(req))return res.status(401).json({error:'Entre novamente na administração.'});if(!sameOrigin(req)||!req.is('application/json'))return res.status(403).json({error:'Solicitação inválida.'});next();},express.json({limit:'500kb'}),async(req,res)=>{
 if(publishing)return res.status(409).json({error:'Outra publicação em andamento.'});
 let snapshot;try{const model=editor.create(base);model.replace(req.body?.snapshot);const issues=model.checkMap();if(issues.length)throw Error(issues[0]);snapshot=model.snapshot();if(!Number.isSafeInteger(req.body?.revision)||req.body.revision<0)throw Error('Versão inválida.');}catch(e){return res.status(400).json({error:e.message});}
 publishing=true;try{const current=await latest();if(Number(current.revision)!==req.body.revision)return res.status(409).json({error:'O mapa oficial mudou. Exporte seu rascunho e reabra o editor antes de publicar.'});
 if(!current.revision){const {error}=await db.from(table).insert({sector,snapshot:editor.create(base).snapshot()});if(error)throw Error(error.message);}
 const {data,error}=await db.from(table).insert({sector,snapshot}).select('revision,published_at').single();if(error)throw Error(error.message);res.json({ok:true,revision:Number(data.revision),published_at:data.published_at});}catch(e){console.error('Map publish:',e.message);res.status(503).json({error:'Não foi possível publicar. Seu rascunho permanece salvo.'});}finally{publishing=false;}
 });
 return {authenticated};
}
module.exports={install};
