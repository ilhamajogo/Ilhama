'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const file=path.resolve(__dirname,'../global-web/index.html'),sessions=new Map(),messages=[],limits=new Map();let seq=0;
function json(res,code,data){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))}
function guest(req){const t=(req.headers.authorization||'').replace(/^Bearer /,'');const s=sessions.get(t);if(!s||Date.now()-s.last>1800000){sessions.delete(t);return null}s.last=Date.now();return s}
function readBody(req){return new Promise((resolve,reject)=>{let b='';req.on('data',chunk=>{b+=chunk;if(b.length>2048){reject(Error('too large'));req.destroy()}});req.on('end',()=>{try{resolve(JSON.parse(b||'{}'))}catch(e){reject(e)}});req.on('error',reject)})}

/* User-supplied split archive: only the validated spell sheet is served.
 * No APK execution, no extraction to disk, no caller-controlled paths. */
const unzipRaw=require('node:util').promisify(require('node:zlib').inflateRaw);
const ASSET_PART_BYTES=24859123,ASSET_ZIP_HASH='1670cbcefaa6ec8ad8c9bf52c423c8a07ae56f0f477423f95f251b9adc1f4677',SPELL_PNG_HASH='1b648d30278633f85c9a5a15814965ab030dd6ed187bd63d2dee1b0be34daa0d';
let spellSheetPromise=null;
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');
async function zipMember(buf,wanted,maxBytes){
 if(!Buffer.isBuffer(buf)||buf.length<22)throw Error('ZIP invalid');
 let end=-1;for(let i=buf.length-22;i>=Math.max(0,buf.length-65557);i--){if(buf.readUInt32LE(i)===0x06054b50&&i+22+buf.readUInt16LE(i+20)===buf.length){end=i;break}}
 if(end<0||buf.readUInt16LE(end+4)||buf.readUInt16LE(end+6))throw Error('ZIP unsupported');
 const n=buf.readUInt16LE(end+10),size=buf.readUInt32LE(end+12),off=buf.readUInt32LE(end+16);
 if(!n||n===65535||off+size>end||size>16*1024*1024)throw Error('ZIP directory invalid');
 let p=off,found=null;
 for(let i=0;i<n;i++){
  if(p+46>off+size||buf.readUInt32LE(p)!==0x02014b50)throw Error('ZIP directory truncated');
  const flags=buf.readUInt16LE(p+8),method=buf.readUInt16LE(p+10),packed=buf.readUInt32LE(p+20),length=buf.readUInt32LE(p+24),nl=buf.readUInt16LE(p+28),xl=buf.readUInt16LE(p+30),cl=buf.readUInt16LE(p+32),at=buf.readUInt32LE(p+42),next=p+46+nl+xl+cl;
  if(next>off+size)throw Error('ZIP entry truncated');
  if(buf.toString('utf8',p+46,p+46+nl)===wanted){
   if(found||flags&1||!length||length>maxBytes||packed>maxBytes||at+30>off||buf.readUInt32LE(at)!==0x04034b50)throw Error('ZIP entry invalid');
   const begin=at+30+buf.readUInt16LE(at+26)+buf.readUInt16LE(at+28);
   if(begin+packed>off||![0,8].includes(method))throw Error('ZIP member invalid');
   found={begin,packed,length,method};
  }
  p=next;
 }
 if(!found)throw Error('ZIP member missing');
 const bytes=buf.subarray(found.begin,found.begin+found.packed);
 const result=found.method===0?bytes:await unzipRaw(bytes,{maxOutputLength:found.length});
 if(result.length!==found.length)throw Error('ZIP member length mismatch');
 return result;
}

const SPELL_META_HASH='292c5754a6917ad20e67f16450056acfa8a9491ae973a4542189ceb0b6aff484';
function parseSpellMetadata(source){
 const start=source.indexOf('SpellInfo ='),end=source.indexOf('VocationNames =',start);
 if(start<0||end<=start)throw Error('SpellInfo missing');
 const result=[],seen=new Map();
 for(const line of source.slice(start,end).split('\n')){
  const m=line.match(/^\s*\[(['"])(.*?)\1\]\s*=\s*\{(.*)\},?\s*$/);if(!m)continue;
  const name=m[2],body=m[3],num=k=>{const n=body.match(new RegExp('\\b'+k+'\\s*=\\s*(-?\\d+)'));return n?Number(n[1]):null};
  const type=body.match(/\btype\s*=\s*['"]([^'"]+)['"]/),voc=body.match(/\bvocations\s*=\s*\{([^}]*)\}/);
  if(!type||!voc||!['Instant','Conjure'].includes(type[1]))continue;
  const id=num('id'),index=num('clientId'),level=num('level'),mana=num('mana'),cooldown_ms=num('exhaustion'),magic_level=num('maglevel'),vocation_ids=[...new Set((voc[1].match(/\d+/g)||[]).map(Number))];
  if(!name||name.length>100||([id,level,mana].some(v=>!Number.isSafeInteger(v)||v<0||v>1000000)||!Number.isSafeInteger(cooldown_ms)||cooldown_ms<0||cooldown_ms>86400000)||!vocation_ids.length||vocation_ids.some(v=>v<0||v>10))throw Error('Invalid spell metadata');
  const groupMatch=body.match(/\bgroup\s*=\s*\{([^}]*)\}/),groups=groupMatch?[...groupMatch[1].matchAll(/\[(\d+)\]\s*=\s*(\d+)/g)].map(m=>({id:Number(m[1]),cooldown_ms:Number(m[2])})):[];
  if(!groups.length||groups.some(g=>g.id<1||g.id>11||g.cooldown_ms>86400000))throw Error('Invalid group metadata');
  const flag=k=>{const m=body.match(new RegExp('\\b'+k+'\\s*=\\s*(true|false)'));return m?m[1]==='true':null};
  const wordsMatch=body.match(/\bwords\s*=\s*(['"])(.*?)\1/),words=wordsMatch&&wordsMatch[2].length<=100?wordsMatch[2]:null;
  const row={words,groups,soul:num('soul'),premium:flag('premium'),needs_target:flag('needTarget'),parameter:flag('parameter'),range:num('range'),name,id,icon_index:Number.isInteger(index)&&index>=0&&index<187?index:null,level,mana,cooldown_ms,magic_level,category:'Magias',spell_type:type[1],vocation_ids,source:'OTClient Android / SpellInfo',version:'Android (Canary; versão exata não confirmada)',match:'reference_only'};
  const key=type[1]+'|'+name.toLowerCase(),previous=seen.get(key);
  if(previous===undefined){seen.set(key,result.length);result.push(row)}
  else if(result[previous].icon_index===null&&row.icon_index!==null)result[previous]=row;
 }
 return result;
}

async function loadSpellSheet(){
 const root=path.resolve(__dirname,'..'),parts=['otclient-android-release.zip.001','otclient-android-release.zip.002'].map(x=>path.join(root,x));
 for(const part of parts){const st=await fs.promises.stat(part);if(!st.isFile()||st.size!==ASSET_PART_BYTES)throw Error('Asset part missing or wrong size')}
 let zip=Buffer.concat(await Promise.all(parts.map(part=>fs.promises.readFile(part))));
 if(sha256(zip)!==ASSET_ZIP_HASH)throw Error('Split archive hash mismatch');
 let apk=await zipMember(zip,'app-release.apk',80*1024*1024);zip=null;
 let data=await zipMember(apk,'assets/data.zip',64*1024*1024);apk=null;
 const img=await zipMember(data,'data/images/game/spells/spell-icons-32x32.png',1024*1024);
 let records=null;try{const lua=await zipMember(data,'modules/gamelib/spells.lua',256*1024);if(sha256(lua)!==SPELL_META_HASH)throw Error('Spell metadata hash mismatch');const parsed=parseSpellMetadata(lua.toString('utf8'));if(parsed.length!==186||parsed.filter(x=>x.spell_type==='Instant').length!==140)throw Error('Unexpected spell count');records=parsed}catch(e){console.warn('VorviK spell metadata unavailable:',e.message)}data=null;
 if(img.length!==405408||sha256(img)!==SPELL_PNG_HASH||img.readUInt32BE(16)!==5984||img.readUInt32BE(20)!==32)throw Error('Spell sheet does not match reference');
 return {png:Buffer.from(img),records};
}
async function spellSheet(req,res){
 try{
  if(!spellSheetPromise)spellSheetPromise=loadSpellSheet().catch(e=>{spellSheetPromise=null;throw e});
  const {png}=await spellSheetPromise,etag='"'+SPELL_PNG_HASH+'"',headers={'Content-Type':'image/png','Cache-Control':'public, max-age=86400','ETag':etag,'X-Content-Type-Options':'nosniff'};
  if(req.headers['if-none-match']===etag){res.writeHead(304,headers);return res.end()}
  res.writeHead(200,{...headers,'Content-Length':png.length});return res.end(req.method==='HEAD'?undefined:png);
 }catch(e){console.warn('VorviK spell sheet unavailable:',e.message);return json(res,503,{error:'Folha gráfica indisponível'})}
}

async function spellReference(req,res){
 try{
 if(!spellSheetPromise)spellSheetPromise=loadSpellSheet().catch(e=>{spellSheetPromise=null;throw e});
 const {records}=await spellSheetPromise;if(!records)return json(res,503,{error:'Catálogo indisponível'});
 const body=Buffer.from(JSON.stringify({schema:'vorvik-spells-reference-v2',records})),etag='"'+sha256(body)+'"',headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=3600','ETag':etag,'X-Content-Type-Options':'nosniff'};
 if(req.headers['if-none-match']===etag){res.writeHead(304,headers);return res.end()}
 res.writeHead(200,{...headers,'Content-Length':body.length});return res.end(req.method==='HEAD'?undefined:body);
 }catch(e){console.warn('VorviK spell reference unavailable:',e.message);return json(res,503,{error:'Catálogo indisponível'})}
}
const app=http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');
if(url.pathname==='/api/account/config'&&req.method==='GET'){const url=process.env.VORVIK_SUPABASE_URL,key=process.env.VORVIK_SUPABASE_PUBLISHABLE_KEY;if(!url||!key||!key.startsWith('sb_publishable_'))return json(res,503,{error:'Conta indisponível'});return json(res,200,{url,key})}
if(url.pathname.startsWith('/api/chat')){if(req.method==='POST'&&req.headers.origin){let same=false;try{same=new URL(req.headers.origin).host===req.headers.host}catch{}if(!same)return json(res,403,{error:'Origem inválida.'})}
if(url.pathname==='/api/chat/session'&&req.method==='POST'){const ip=req.socket.remoteAddress||'unknown',now=Date.now(),rate=limits.get(ip)||{count:0,at:now};if(now-rate.at>60000){rate.count=0;rate.at=now}if(rate.count>=30)return json(res,429,{error:'Limite de sessões.'});rate.count++;limits.set(ip,rate);for(const [k,v] of sessions)if(now-v.last>1800000)sessions.delete(k);if(sessions.size>=300)return json(res,503,{error:'Chat de teste cheio.'});const token=crypto.randomBytes(24).toString('hex'),name='Aventureiro '+crypto.randomBytes(3).toString('hex').toUpperCase();sessions.set(token,{name,last:now,sent:0});return json(res,200,{token,name})}
const s=guest(req);if(!s)return json(res,401,{error:'Sessão expirada.'});if(url.pathname==='/api/chat'&&req.method==='GET'){const after=Number(url.searchParams.get('after'))||0;return json(res,200,{messages:messages.filter(m=>m.id>after).slice(-60)})}
if(url.pathname==='/api/chat'&&req.method==='POST'){const now=Date.now();if(now-s.sent<1800)return json(res,429,{error:'Aguarde antes de enviar outra mensagem.'});const body=await readBody(req),text=typeof body.text==='string'?body.text.trim():'';if(!text||text.length>160||/[\u0000-\u001f]/.test(text))return json(res,400,{error:'Mensagem inválida.'});if(/https?:\/\/|www\.|@|(?:\d[\s().+-]*){8,}/i.test(text))return json(res,400,{error:'Não envie links ou dados de contato.'});s.sent=now;messages.push({id:++seq,name:s.name,text});if(messages.length>120)messages.shift();return json(res,200,{ok:true})}return json(res,404,{error:'Não encontrado.'})}
if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);return res.end()}if(url.pathname==='/vorvik-logo.png'){const logo=path.resolve(__dirname,'../90d31c60-fe96-11f1-b874-7b151f5ce02b.png');return fs.stat(logo,(err,st)=>{if(err||!st.isFile()){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':'image/png','Content-Length':st.size,'Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'});if(req.method==='HEAD')res.end();else fs.createReadStream(logo).on('error',()=>res.destroy()).pipe(res)})}if(url.pathname==='/assets/vorvik-coin-v1.png'||url.pathname==='/assets/vorvik-coins-v1.png'){
 const single=url.pathname==='/assets/vorvik-coin-v1.png',name=single?'b0fd5e80-0146-11f2-9711-1329311b8f82.png':'b1088210-0146-11f2-9711-1329311b8f82.png',asset=path.resolve(__dirname,'..',name),expected=single?3710969:4007143;
 const st=await fs.promises.stat(asset).catch(()=>null);if(!st||!st.isFile()||st.size!==expected){res.writeHead(404);return res.end()}
 const etag='"'+(single?'79691efa940f02134ef6054747e414a8f5eb690e':'ae64e95b87c2f42de23763f4c1ef15e04b180459')+'"',headers={'Content-Type':'image/png','Cache-Control':'public, max-age=31536000, immutable','ETag':etag,'X-Content-Type-Options':'nosniff'};
 if(req.headers['if-none-match']===etag){res.writeHead(304,headers);return res.end()}
 res.writeHead(200,{...headers,'Content-Length':st.size});if(req.method==='HEAD')return res.end();return fs.createReadStream(asset).on('error',()=>res.destroy()).pipe(res);
} if(url.pathname==='/assets/vorvik-premium-v1.webp'){
 const asset=path.resolve(__dirname,'..','01483eb0-0150-11f2-9711-1329311b8f82.webp'),st=await fs.promises.stat(asset).catch(()=>null);
 if(!st||!st.isFile()){res.writeHead(404);return res.end()}
 const etag='"73745b15482ccd2d5669b8e580830edf489d1e35"',headers={'Content-Type':'image/webp','Cache-Control':'public, max-age=31536000, immutable','ETag':etag,'X-Content-Type-Options':'nosniff'};
 if(req.headers['if-none-match']===etag){res.writeHead(304,headers);return res.end()}
 res.writeHead(200,{...headers,'Content-Length':st.size});if(req.method==='HEAD')return res.end();return fs.createReadStream(asset).on('error',()=>res.destroy()).pipe(res);
} if(url.pathname==='/assets/spells-32x32.png')return spellSheet(req,res);if(url.pathname==='/assets/spell-reference.json')return spellReference(req,res);if(url.pathname==='/health')return json(res,200,{ok:true,app:'vorvik',stage:6});if(!['/','/vorvik','/vorvik/','/index.html'].includes(url.pathname)){res.writeHead(404);return res.end('Not found')}fs.readFile(file,(err,data)=>{if(err){res.writeHead(500);return res.end('Application unavailable')}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});res.end(req.method==='HEAD'?undefined:data)})}catch(e){if(!res.headersSent&&!res.destroyed)json(res,400,{error:'Requisição inválida.'})}});app.listen(Number(process.env.PORT)||10000,'0.0.0.0',()=>console.log('VorviK menus ready'));
