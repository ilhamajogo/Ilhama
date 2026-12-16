/* HQ mount art: 32 original horse frames; 8 fixed approved rider frames per body. */
(function(root){'use strict';
const W=256,H=320,dirs=['down','downLeft','left','upLeft','up','upRight','right','downRight'],banks=['horse','male','female'];
const BASE='/assets/mounts/hq-v2/';
const corrected=new Map();let lastNameY=null;
function riderFrame(bank,row,frame){
 const k=(bank+row)*4+frame;if(corrected.has(k))return corrected.get(k);
 const image=frames[k],c=document.createElement('canvas');c.width=W;c.height=H;
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
 const a=ctx.getImageData(0,0,W,H).data;let top=H;
 for(let y=0;y<H&&top===H;y++)for(let x=0;x<W;x++)if(a[(y*W+x)*4+3]>128){top=y;break}
 if(top===H)throw Error('Quadro do cavaleiro vazio.');
 const result={image,top};corrected.set(k,result);return result;
}
function nameY(fallback){return Number.isFinite(lastNameY)?Math.min(fallback,lastNameY):fallback;}

let owner=null,frames=null,loading=false,loaded=0,lastDirection='down',lastError='';
function ready(){return !!frames;}
function status(){return loading?'Carregando sprites HQ: '+loaded+'/48.':lastError||'Montaria HQ indisponível. Atualize a página.';}
function updateButton(){const b=document.getElementById('mountToggle');if(b){b.textContent=owner?'Desmontar':'Montar cavalo';b.setAttribute('aria-pressed',String(!!owner));}const s=document.getElementById('mountStatus');if(s){s.hidden=ready();s.textContent=status();}}
function active(id){return !!id&&owner===id;}
function reset(){owner=null;lastDirection='down';lastNameY=null;updateButton();}
function toggle(id){if(!id||(!ready()&&!active(id)))return false;owner=owner===id?null:id;lastDirection='down';lastNameY=null;updateButton();return !!owner;}
function warn(message){root.dispatchEvent(new CustomEvent('ilhama-mount-error',{detail:message}));}
async function individual(){await root.IlhamaSpriteOverrides?.ready();const result=new Array(96),jobs=[];for(let bank=0;bank<banks.length;bank++)for(let row=0;row<dirs.length;row++)for(let f=0;f<(bank===0?4:1);f++){const dir=dirs[row];jobs.push({i:(bank*8+row)*4+f,url:bank===0?BASE+'horse/'+dir+'-'+f+'.png?v=2':'/assets/humanos-corrigidos/'+(bank===1?'humanoM':'humanoF')+'/mount/'+dir+'-0.png?v='+(bank===1?'4':'female-mount-03fcb7c45c33-size1')});}let cursor=0,failed=null;async function worker(){while(!failed&&cursor<jobs.length){const job=jobs[cursor++];try{const bank=Math.floor(job.i/32),dir=dirs[Math.floor(job.i/4)%8],url=bank&&root.IlhamaSpriteOverrides?root.IlhamaSpriteOverrides.url(banks[bank],'mount',dir,0,job.url):job.url;const response=await fetch(url);if(!response.ok)throw Error('Sprite ausente: '+job.url);const im=await createImageBitmap(await response.blob());if(im.width!==W||im.height!==H){im.close();throw Error('Dimensões inválidas: '+job.url);}result[job.i]=im;loaded++;updateButton();}catch(e){failed=e;}}}
await Promise.all(Array.from({length:8},worker));if(failed||loaded!==jobs.length){for(const im of result)if(im)im.close();throw failed||Error('Sprites incompletas.');}frames=result;corrected.clear();}
// The four original south horse frames share this head/mane silhouette.
 // Draw only the front head region after the rider; do not cover the rider's legs
 // with the saddle or redraw any original sprite pixels.
 const southHead=[[106,89],[151,89],[151,115],[157,132],[151,151],[146,171],[139,187],[132,191],[122,191],[113,181],[108,159],[101,135],[105,116]];
 function drawHorseForeground(g,horse,row,left,top,scale){
  if(row!==0)return false;
  g.save();try{
   g.translate(left,top);g.scale(scale,scale);
   g.beginPath();g.moveTo(...southHead[0]);for(const p of southHead.slice(1))g.lineTo(...p);g.closePath();g.clip();
   g.drawImage(horse,0,0,W,H);
  }finally{g.restore();}
  return true;
 }
 function draw(g,player,local,dir,diagonal,walking,now,x,y,h){if(!active(local?.id)||player.id!==local.id||!ready())return false;
try{const direction=dirs.includes(diagonal)?diagonal:dirs.includes(dir)?dir:null;if(walking&&direction)lastDirection=direction;else if(!dirs.includes(lastDirection))lastDirection=direction||'down';const idx=dirs.indexOf(walking?lastDirection:(direction&&dirs.includes(diagonal)?direction:lastDirection));const row=idx<0?0:idx,frame=walking?1+Math.floor(now/160)%3:0,body=(local.appearance||player.appearance)?.body==='female'?16:8;
const scale=h*1.30/232,left=x-W*scale/2,top=y-296*scale;g.save();try{g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';const horse=frames[row*4+frame];g.drawImage(horse,left,top,W*scale,H*scale);const riderIndex=0,rider=riderFrame(body,row,riderIndex),look=local.appearance||player.appearance||{},A=root.IlhamaPoseAppearance,layers=A?.compose(rider.image,'mount/'+body+'/'+row+'/'+riderIndex,W,H,look,dirs[row],local.gear||player.gear);const helmet=root.IlhamaHelmetVisual?.image((local.gear||player.gear)?.head,body===16?'female':'male','mount',dirs[row],0);const paintRider=()=>{g.drawImage(layers?.body||rider.image,left,top,W*scale,H*scale);if(helmet)root.IlhamaHelmetVisual.draw(g,helmet,left,top,W*scale,H*scale);else if(!root.IlhamaHelmetVisual?.equipped((local.gear||player.gear)?.head,body===16?'female':'male')&&layers?.hair)g.drawImage(layers.hair,left,top,W*scale,H*scale);return true;};if(root.IlhamaQuiver)root.IlhamaQuiver.compose(g,{ammo:local.ammo,body:body===16?'female':'male',dir:dirs[row],session:'mounted',index:0,im:rider.image,dx:left,dy:top,dw:W*scale,dh:H*scale},paintRider);else paintRider();drawHorseForeground(g,horse,row,left,top,scale);lastNameY=top+(rider.top-(layers?.hair?9:0))*scale-6;}finally{g.restore();}return true;
}catch(e){reset();lastError='Erro visual da montaria: '+(e?.message||'falha desconhecida');warn(lastError);return false;}}
async function refreshRider(body,dir){if(!ready())return;const bank=body==='female'?2:1,row=dirs.indexOf(dir);if(row<0)return;const i=(bank*8+row)*4,original='/assets/humanos-corrigidos/'+(bank===1?'humanoM':'humanoF')+'/mount/'+dir+'-0.png?v='+(bank===1?'4':'female-mount-03fcb7c45c33-size1'),url=root.IlhamaSpriteOverrides.url(body,'mount',dir,0,original),r=await fetch(url);if(!r.ok)throw Error('Cavaleiro atualizado indisponível');const im=await createImageBitmap(await r.blob());if(im.width!==W||im.height!==H){im.close();throw Error('Cavaleiro atualizado inválido');}const old=frames[i];frames[i]=im;corrected.delete(i);old?.close();root.IlhamaPoseAppearance?.invalidate();}
async function autoLoad(){if(loading||ready())return;loading=true;loaded=0;lastError='';updateButton();try{await individual();}catch(e){lastError='Não foi possível carregar a montaria. Atualize a página.';console.warn(lastError,e);}finally{loading=false;updateButton();}}
if(typeof module==='object'&&module.exports){module.exports={drawHorseForeground};return;}
root.IlhamaMount={active,toggle,reset,draw,updateButton,ready,status,nameY,refreshRider};
void autoLoad();
})(typeof window==='undefined'?globalThis:window);
