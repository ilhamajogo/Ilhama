'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),sharp=require('sharp'),A=require('./core'),P=require('./publish'),M=require('./body-mold-core');
const table='ilhama_body_molds',root=path.resolve(__dirname,'../../public'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
async function target(db,key,mode){const {body,session,dir,index}=P.parseKey(key);let bytes;
 if(mode==='preview'){if(body!=='female')throw Error('Prévia apenas feminina');const folder=path.join(__dirname,'generated/size-audit'),id=[session,dir,index].join('/'),report=JSON.parse(fs.readFileSync(path.join(folder,'report.json'),'utf8')),row=report.records.find(r=>r.key===id);if(!row?.preview||!row.after?.exact)throw Error('Prévia sem medidas exatas');bytes=fs.readFileSync(path.join(folder,id.replaceAll('/','_')+'.png'));if(hash(bytes)!==row.previewSha)throw Error('Prévia desatualizada');}
 else if(mode==='active'){const {data,error}=await db.from('ilhama_sprite_overrides').select('frame_key,revision,adjustment,image_base64').eq('frame_key',key).maybeSingle();if(error)throw Error(error.message);if(P.currentOverride(data)){bytes=Buffer.from(data.image_base64,'base64');if(hash(bytes)!==data.revision)throw Error('Versão publicada inválida');}}
 else if(mode!=='original'||body!=='male')throw Error('Fonte inválida');
 if(!bytes)bytes=fs.readFileSync(path.join(root,A.url(body,session,dir,index).split('?')[0].slice(1)));
 const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {sha:hash(bytes),im:{data,width:info.width,height:info.height}};
}
function install(app,express,{db,authenticated,sameOrigin,noStore}){const base='/Editmapadmin/sprites/body-mold';
const guard=(req,res,next)=>{noStore(res);if(!authenticated(req))return res.sendStatus(401);next();};
app.get(base,guard,async(req,res)=>{try{const key=req.query.key,mode=req.query.mode,{body,dir}=P.parseKey(key),t=await target(db,key,mode),d=M.descriptor(t.im);
 const {data:existing,error:e}=await db.from(table).select('mold').eq('frame_key',key).eq('source_sha',t.sha).maybeSingle();if(e)throw Error(e.message);
 const {data:examples,error}=await db.from(table).select('frame_key,source_sha,width,height,mold,descriptor').like('frame_key',body+'/%/'+dir+'/%').order('updated_at',{ascending:false}).limit(100);if(error)throw Error(error.message);
 const {count,error:ce}=await db.from(table).select('frame_key',{count:'exact',head:true});if(ce)throw Error(ce.message);
 res.json({key,sourceSha:t.sha,width:t.im.width,height:t.im.height,approved:existing?.mold||null,suggestion:existing?null:M.suggest(key,d,t.im.width,t.im.height,examples||[]),savedVersions:count||0});
 }catch(e){console.error('Body mold load:',e.message);res.status(400).json({error:'Molde indisponível: '+e.message});}});
app.post(base,guard,(req,res,next)=>{if(!sameOrigin(req)||!req.is('application/json'))return res.sendStatus(403);next();},express.json({limit:'128kb'}),async(req,res)=>{try{const {key,sourceSha,mold}=req.body,{body}=P.parseKey(key);if(!/^[a-f0-9]{64}$/.test(sourceSha||''))throw Error('Versão inválida');const t=await target(db,key,body==='male'?'original':'active');if(t.sha!==sourceSha)return res.status(409).json({error:'A sprite publicada não corresponde ao molde. Salve a prévia no jogo primeiro ou selecione a versão atual.'});const clean=M.validate(mold,t.im.width,t.im.height),row={frame_key:key,source_sha:sourceSha,width:t.im.width,height:t.im.height,mold:clean,descriptor:M.descriptor(t.im),updated_at:new Date().toISOString()};
 const {data,error}=await db.from(table).upsert(row,{onConflict:'frame_key,source_sha'}).select('frame_key,source_sha,mold').single();if(error)throw Error(error.message);if(data?.source_sha!==sourceSha||data?.mold?.approved!==true)throw Error('Gravação não confirmada');res.json({ok:true,key,sourceSha});
 }catch(e){console.error('Body mold save:',e.message);res.status(400).json({error:e.message});}});
}
module.exports={install,target};
