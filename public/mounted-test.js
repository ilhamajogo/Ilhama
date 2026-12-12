/* HQ mount visual test v2. Local asset, three independent 8x4 banks:
 horse, male rider, female rider. Never changes world state or official standing art. */
(function(root){'use strict';
const W=256,H=320,COLS=4,ROWS=24,dirs=['down','downLeft','left','upLeft','up','upRight','right','downRight'];
let owner=null,atlas=null,loading=false,lastDirection='down',lastError='';
const ATLAS_URL='/assets/mounts/ilhama-montaria-hq-v2-teste.png?v=2';
const CACHE_NAME='ilhama-mount-hq-v2';
function updateButton(){const b=document.getElementById('mountTestToggle');if(b){b.textContent=owner?'Desmontar (teste)':'Testar montaria HQ';b.setAttribute('aria-pressed',String(!!owner));}const s=document.getElementById('mountTestStatus');if(s)s.textContent=loading?'Carregando...':atlas?'Pacote HQ carregado.':'Selecione o pacote HQ v2 antes de montar.';}
function ready(){return !!atlas;}
function status(){return loading?'Aguarde o carregamento da prancha.':lastError||'Carregue o pacote HQ v2 no menu Mais antes de montar.';}
function active(id){return !!id&&owner===id;}
function reset(){owner=null;lastDirection='down';updateButton();}
function toggle(id){if(!id||(!atlas&&!active(id)))return false;owner=owner===id?null:id;lastDirection='down';updateButton();return !!owner;}
function warn(message){root.dispatchEvent(new CustomEvent('ilhama-mount-test-error',{detail:message}));}
async function loadAtlas(file,persist=true){if(!file||loading)throw Error('Selecione o pacote HQ v2.');loading=true;lastError='';updateButton();let im=null;try{if(file.size>20*1024*1024)throw Error('Arquivo maior que 20 MB.');im=await createImageBitmap(file);if(im.width!==W*COLS||im.height!==H*ROWS)throw Error('Pacote incorreto: use o PNG HQ v2 de 1024 × 7680 pixels.');if(atlas)atlas.close();atlas=im;im=null;if(persist&&'caches' in root){try{const cache=await caches.open(CACHE_NAME);await cache.put(ATLAS_URL,new Response(file,{headers:{'Content-Type':'image/png'}}));}catch(e){console.warn('Cache opcional da montaria indisponível',e);}}return true;}catch(e){lastError=e.message||'Não foi possível carregar a prancha.';throw e;}finally{if(im)im.close();loading=false;updateButton();}}
function draw(g,player,local,dir,diagonal,walking,now,x,y,h){if(!active(local?.id)||player.id!==local.id||!atlas)return false;
 try{let direction=dirs.includes(diagonal)?diagonal:dirs.includes(dir)?dir:null;if(walking&&direction)lastDirection=direction;else if(!dirs.includes(lastDirection))lastDirection=direction||'down';const idx=dirs.indexOf(walking?lastDirection:(direction&&dirs.includes(diagonal)?direction:lastDirection));const row=idx<0?0:idx,frame=walking?1+Math.floor(now/160)%3:0,body=(local.appearance||player.appearance)?.body==='female'?16:8;
 const scale=h*1.30/232,left=x-W*scale/2,top=y-296*scale;
 g.save();try{g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';for(const bank of [0,body])g.drawImage(atlas,frame*W,(bank+row)*H,W,H,left,top,W*scale,H*scale);}finally{g.restore();}return true;
 }catch(e){reset();lastError='Erro visual da montaria: '+(e?.message||'falha desconhecida');warn(lastError);return false;}}
async function autoLoad(){try{const response=await fetch(ATLAS_URL,{cache:'no-cache'});if(response.ok&&response.headers.get('Content-Type')?.includes('image/png')&&!atlas&&!loading){await loadAtlas(await response.blob());return;}}catch(e){console.info('Atlas no servidor ainda indisponível',e);}try{if('caches' in root&&!atlas&&!loading){const cache=await caches.open(CACHE_NAME),cached=await cache.match(ATLAS_URL);if(cached&&!atlas&&!loading)await loadAtlas(await cached.blob(),false);}}catch(e){console.info('Sem atlas local válido',e);}updateButton();}
root.IlhamaMountedTest={active,toggle,reset,loadAtlas,draw,updateButton,ready,status};
void autoLoad();
})(window);
