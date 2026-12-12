/* HQ mount test: 96 native-resolution PNG frames, loaded from server.
   Separate horse and rider banks. Visual-only test, no server-state changes. */
(function(root){'use strict';
const W=256,H=320,COLS=4,ROWS=24,dirs=['down','downLeft','left','upLeft','up','upRight','right','downRight'],banks=['horse','male','female'];
const BASE='/assets/mounts/hq-v2/';
const ATLAS_URL='/assets/mounts/ilhama-montaria-hq-v2-teste.png?v=2';
const CACHE_NAME='ilhama-mount-hq-v2';
/* Refinamento v3: preserve source PNGs, apply per-frame alpha contours.
   Coordinates are normalized to each rider's actual alpha bounds. */
const contours={
 male:{downLeft:[[.60,.40],[.65,.46],[.73,.50],[.86,.56],[1,.55]],upRight:[[.64,.28],[.69,.48],[.81,.49],[1,.49]],downRight:[[.59,.92],[.63,.63],[.70,.59],[.83,.61],[1,.70]]},
 female:{downLeft:[[.59,.29],[.64,.45],[.73,.49],[.85,.54],[1,.54]],upRight:[[.64,.30],[.68,.50],[.78,.52],[1,.52]],downRight:[[.58,.92],[.62,.67],[.68,.57],[.79,.57],[.86,.62],[1,.72]]}
};
const corrected=new Map();let lastNameY=null;
function clamp01(v){return Math.max(0,Math.min(1,v));}
function canvasFrame(){const c=document.createElement('canvas');c.width=W;c.height=H;return c;}
function riderFrame(bank,row,frame){
 const k=(bank+row)*4+frame;if(corrected.has(k))return corrected.get(k);
 const c=canvasFrame(),ctx=c.getContext('2d',{willReadFrequently:true});
 if(frames)ctx.drawImage(frames[k],0,0);else ctx.drawImage(atlas,frame*W,(bank+row)*H,W,H,0,0,W,H);
 const im=ctx.getImageData(0,0,W,H),a=im.data;let x0=W,y0=H,x1=0,y1=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(a[(y*W+x)*4+3]){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+1);y1=Math.max(y1,y+1);}
 if(x1<=x0||y1<=y0)throw Error('Quadro do cavaleiro vazio.');
 const w=x1-x0,h=y1-y0,dir=dirs[row],curve=contours[bank===16?'female':'male'][dir];
 let changed=false;
 if(curve){for(let y=y0;y<y1;y++){const t=(y-y0+.5)/h;if(t<curve[0][0])continue;let j=1;while(j<curve.length-1&&t>curve[j][0])j++;const [t0,b0]=curve[j-1],[t1,b1]=curve[j],b=b0+(b1-b0)*clamp01((t-t0)/(t1-t0));for(let x=x0;x<x1;x++){const i=(y*W+x)*4+3;const d=(x-x0+.5-b*w)*(dir==='downRight'?-1:1);a[i]=Math.round(a[i]*clamp01(d+.5));}}ctx.putImageData(im,0,0);changed=true;}
 if(dir==='up'){const out=ctx.createImageData(W,H),mid=Math.floor((x0+x1)/2);for(let y=0;y<H-3;y++){const shift=Math.round(4*clamp01(((y-y0)/h-.62)/.24));for(let x=0;x<W;x++){const dx=x+(x<mid?-shift:shift);if(dx<0||dx>=W)continue;const src=(y*W+x)*4,dst=((y+3)*W+dx)*4;out.data.set(a.subarray(src,src+4),dst);}}ctx.putImageData(out,0,0);y0+=3;changed=true;}
 const result={image:changed||!frames?c:frames[k],top:y0};corrected.set(k,result);return result;
}
function nameY(fallback){return Number.isFinite(lastNameY)?Math.min(fallback,lastNameY):fallback;}

let owner=null,atlas=null,frames=null,loading=false,loaded=0,lastDirection='down',lastError='';
function ready(){return !!(frames||atlas);}
function status(){return loading?'Carregando sprites HQ: '+loaded+'/96.':lastError||'Montaria HQ indisponível. Atualize a página.';}
function updateButton(){const b=document.getElementById('mountTestToggle');if(b){b.textContent=owner?'Desmontar (teste)':'Testar montaria HQ';b.setAttribute('aria-pressed',String(!!owner));}const s=document.getElementById('mountTestStatus');if(s)s.textContent=loading?status():ready()?'Sprites HQ prontas.':status();}
function active(id){return !!id&&owner===id;}
function reset(){owner=null;lastDirection='down';lastNameY=null;updateButton();}
function toggle(id){if(!id||(!ready()&&!active(id)))return false;owner=owner===id?null:id;lastDirection='down';lastNameY=null;updateButton();return !!owner;}
function warn(message){root.dispatchEvent(new CustomEvent('ilhama-mount-test-error',{detail:message}));}
async function decodeAtlas(file,persist){let im=null;try{if(file.size>20*1024*1024)throw Error('Arquivo maior que 20 MB.');im=await createImageBitmap(file);if(im.width!==W*COLS||im.height!==H*ROWS)throw Error('Pacote incorreto: use o PNG HQ v2 de 1024 × 7680 pixels.');if(atlas)atlas.close();corrected.clear();atlas=im;im=null;if(persist&&'caches' in root){try{const cache=await caches.open(CACHE_NAME);await cache.put(ATLAS_URL,new Response(file,{headers:{'Content-Type':'image/png'}}));}catch(e){console.warn('Cache opcional da montaria indisponível',e);}}return true;}finally{if(im)im.close();}}
async function loadAtlas(file,persist=true){if(!file||loading)throw Error('Aguarde o carregamento das sprites.');loading=true;lastError='';updateButton();try{return await decodeAtlas(file,persist);}catch(e){lastError=e.message||'Não foi possível carregar a prancha.';throw e;}finally{loading=false;updateButton();}}
async function individual(){const result=new Array(96),jobs=[];for(const bank of banks)for(const dir of dirs)for(let f=0;f<4;f++)jobs.push(BASE+bank+'/'+dir+'-'+f+'.png?v=2');let cursor=0,failed=null;async function worker(){while(!failed&&cursor<jobs.length){const i=cursor++;try{const response=await fetch(jobs[i]);if(!response.ok)throw Error('Sprite ausente: '+jobs[i]);const im=await createImageBitmap(await response.blob());if(im.width!==W||im.height!==H){im.close();throw Error('Dimensões inválidas: '+jobs[i]);}result[i]=im;loaded++;updateButton();}catch(e){failed=e;}}}
await Promise.all(Array.from({length:8},worker));if(failed||loaded!==96){for(const im of result)if(im)im.close();throw failed||Error('Sprites incompletas.');}frames=result;corrected.clear();}
function draw(g,player,local,dir,diagonal,walking,now,x,y,h){if(!active(local?.id)||player.id!==local.id||!ready())return false;
try{const direction=dirs.includes(diagonal)?diagonal:dirs.includes(dir)?dir:null;if(walking&&direction)lastDirection=direction;else if(!dirs.includes(lastDirection))lastDirection=direction||'down';const idx=dirs.indexOf(walking?lastDirection:(direction&&dirs.includes(diagonal)?direction:lastDirection));const row=idx<0?0:idx,frame=walking?1+Math.floor(now/160)%3:0,body=(local.appearance||player.appearance)?.body==='female'?16:8;
const scale=h*1.30/232,left=x-W*scale/2,top=y-296*scale;g.save();try{g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';if(frames)g.drawImage(frames[row*4+frame],left,top,W*scale,H*scale);else g.drawImage(atlas,frame*W,row*H,W,H,left,top,W*scale,H*scale);const rider=riderFrame(body,row,frame);g.drawImage(rider.image,left,top,W*scale,H*scale);lastNameY=top+rider.top*scale-6;}finally{g.restore();}return true;
}catch(e){reset();lastError='Erro visual da montaria: '+(e?.message||'falha desconhecida');warn(lastError);return false;}}
async function autoLoad(){if(loading||ready())return;loading=true;loaded=0;lastError='';updateButton();try{try{await individual();return;}catch(e){console.warn('Falha nas sprites individuais',e);}
try{const response=await fetch(ATLAS_URL,{cache:'no-cache'});if(response.ok&&response.headers.get('Content-Type')?.includes('image/png')){await decodeAtlas(await response.blob(),true);return;}}catch(e){console.info('Atlas alternativo indisponível',e);}
try{if('caches' in root){const cache=await caches.open(CACHE_NAME),cached=await cache.match(ATLAS_URL);if(cached){await decodeAtlas(await cached.blob(),false);return;}}}catch(e){console.info('Sem atlas local válido',e);}lastError='Não foi possível carregar as sprites HQ. Atualize a página.';}finally{loading=false;updateButton();}}
root.IlhamaMountedTest={active,toggle,reset,loadAtlas,draw,updateButton,ready,status,nameY};
void autoLoad();
})(window);
