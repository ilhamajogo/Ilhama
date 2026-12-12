/* HQ mount test: 96 native-resolution PNG frames, loaded from server.
   Separate horse and rider banks. Visual-only test, no server-state changes. */
(function(root){'use strict';
const W=256,H=320,COLS=4,ROWS=24,dirs=['down','downLeft','left','upLeft','up','upRight','right','downRight'],banks=['horse','male','female'];
const BASE='/assets/mounts/hq-v2/';
const ATLAS_URL='/assets/mounts/ilhama-montaria-hq-v2-teste.png?v=2';
const CACHE_NAME='ilhama-mount-hq-v2';
let owner=null,atlas=null,frames=null,loading=false,loaded=0,lastDirection='down',lastError='';
function ready(){return !!(frames||atlas);}
function status(){return loading?'Carregando sprites HQ: '+loaded+'/96.':lastError||'Montaria HQ indisponível. Atualize a página.';}
function updateButton(){const b=document.getElementById('mountTestToggle');if(b){b.textContent=owner?'Desmontar (teste)':'Testar montaria HQ';b.setAttribute('aria-pressed',String(!!owner));}const s=document.getElementById('mountTestStatus');if(s)s.textContent=loading?status():ready()?'Sprites HQ prontas.':status();}
function active(id){return !!id&&owner===id;}
function reset(){owner=null;lastDirection='down';updateButton();}
function toggle(id){if(!id||(!ready()&&!active(id)))return false;owner=owner===id?null:id;lastDirection='down';updateButton();return !!owner;}
function warn(message){root.dispatchEvent(new CustomEvent('ilhama-mount-test-error',{detail:message}));}
async function decodeAtlas(file,persist){let im=null;try{if(file.size>20*1024*1024)throw Error('Arquivo maior que 20 MB.');im=await createImageBitmap(file);if(im.width!==W*COLS||im.height!==H*ROWS)throw Error('Pacote incorreto: use o PNG HQ v2 de 1024 × 7680 pixels.');if(atlas)atlas.close();atlas=im;im=null;if(persist&&'caches' in root){try{const cache=await caches.open(CACHE_NAME);await cache.put(ATLAS_URL,new Response(file,{headers:{'Content-Type':'image/png'}}));}catch(e){console.warn('Cache opcional da montaria indisponível',e);}}return true;}finally{if(im)im.close();}}
async function loadAtlas(file,persist=true){if(!file||loading)throw Error('Aguarde o carregamento das sprites.');loading=true;lastError='';updateButton();try{return await decodeAtlas(file,persist);}catch(e){lastError=e.message||'Não foi possível carregar a prancha.';throw e;}finally{loading=false;updateButton();}}
async function individual(){const result=new Array(96),jobs=[];for(const bank of banks)for(const dir of dirs)for(let f=0;f<4;f++)jobs.push(BASE+bank+'/'+dir+'-'+f+'.png?v=2');let cursor=0,failed=null;async function worker(){while(!failed&&cursor<jobs.length){const i=cursor++;try{const response=await fetch(jobs[i]);if(!response.ok)throw Error('Sprite ausente: '+jobs[i]);const im=await createImageBitmap(await response.blob());if(im.width!==W||im.height!==H){im.close();throw Error('Dimensões inválidas: '+jobs[i]);}result[i]=im;loaded++;updateButton();}catch(e){failed=e;}}}
await Promise.all(Array.from({length:8},worker));if(failed||loaded!==96){for(const im of result)if(im)im.close();throw failed||Error('Sprites incompletas.');}frames=result;}
function draw(g,player,local,dir,diagonal,walking,now,x,y,h){if(!active(local?.id)||player.id!==local.id||!ready())return false;
try{const direction=dirs.includes(diagonal)?diagonal:dirs.includes(dir)?dir:null;if(walking&&direction)lastDirection=direction;else if(!dirs.includes(lastDirection))lastDirection=direction||'down';const idx=dirs.indexOf(walking?lastDirection:(direction&&dirs.includes(diagonal)?direction:lastDirection));const row=idx<0?0:idx,frame=walking?1+Math.floor(now/160)%3:0,body=(local.appearance||player.appearance)?.body==='female'?16:8;
const scale=h*1.30/232,left=x-W*scale/2,top=y-296*scale;g.save();try{g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';for(const bank of [0,body]){if(frames)g.drawImage(frames[(bank+row)*4+frame],left,top,W*scale,H*scale);else g.drawImage(atlas,frame*W,(bank+row)*H,W,H,left,top,W*scale,H*scale);}}finally{g.restore();}return true;
}catch(e){reset();lastError='Erro visual da montaria: '+(e?.message||'falha desconhecida');warn(lastError);return false;}}
async function autoLoad(){if(loading||ready())return;loading=true;loaded=0;lastError='';updateButton();try{try{await individual();return;}catch(e){console.warn('Falha nas sprites individuais',e);}
try{const response=await fetch(ATLAS_URL,{cache:'no-cache'});if(response.ok&&response.headers.get('Content-Type')?.includes('image/png')){await decodeAtlas(await response.blob(),true);return;}}catch(e){console.info('Atlas alternativo indisponível',e);}
try{if('caches' in root){const cache=await caches.open(CACHE_NAME),cached=await cache.match(ATLAS_URL);if(cached){await decodeAtlas(await cached.blob(),false);return;}}}catch(e){console.info('Sem atlas local válido',e);}lastError='Não foi possível carregar as sprites HQ. Atualize a página.';}finally{loading=false;updateButton();}}
root.IlhamaMountedTest={active,toggle,reset,loadAtlas,draw,updateButton,ready,status};
void autoLoad();
})(window);
