/* Visual palette with actual scene sprites and compact editor tabs. */
(function(root){'use strict';
const $=id=>document.getElementById(id),nature=new Set(['tree_medium','tree_large','palm','fern','bush','flowers','boulder','shell','starfish']),buildings=new Set(['port_reception','port_shelter','port_beacon']);
const categories=['Pisos','Natureza','Enfeites','Cercas','Construções','Navios','Ferramentas'];
function category(t){if(t.startsWith('terrain:')||t==='dock')return 'Pisos';if(!t.startsWith('object:'))return 'Ferramentas';const id=t.slice(7);return nature.has(id)?'Natureza':buildings.has(id)?'Construções':id==='departure_ship'||id.startsWith('port_merchant')?'Navios':/^port_(fence|link_rope|rope_corner)/.test(id)?'Cercas':'Enfeites';}
const terrainIds={forest:'grass_base',dirt:'dirt_rustic',sand:'sand_tropical',water:'deep_sea',rock:'rock_ground'},colors={forest:'#577448',dirt:'#a68a61',sand:'#d9b87a',water:'#246278',rock:'#82827b',cobble:'#aa9980'};
let active='Pisos',ready=false,slots=[];
function thumbnail(cv,t){const g=cv.getContext('2d');g.clearRect(0,0,80,64);g.imageSmoothingEnabled=false;const HD=root.IlhamaHD,A=root.IlhamaPortArt;
 if(t==='dock'){A.deck(g,7,8,66,.72,{x:0,y:0},{});return;}
 if(t.startsWith('terrain:')){const id=t.slice(8);g.fillStyle=colors[id];g.fillRect(7,8,66,48);if(id==='cobble')A.stone(g,7,8,66,.72,{x:0,y:0});else HD.sprite(g,terrainIds[id],7,8,66,.72,1,.72);return;}
 if(t.startsWith('object:')){const id=t.slice(7),o={id,...root.IlhamaMapEditor.catalog[id]};if(!o.w)return;const c=Math.min(58/o.h,72/o.w,65),x=40-c/2,y=59-c*.75;
 const im=id==='port_merchant_south'?root.IlhamaMerchantSouth:id==='port_merchant_03'?root.IlhamaMerchant03:id==='port_merchant_02'?root.IlhamaMerchant02:null;
 if(im?.complete&&im.naturalWidth){g.drawImage(im,40-c*o.w/2,59-c*o.h,c*o.w,c*o.h);return;}
 if(A.detailed?.(g,o,x,y,c,.75,0,true)||A.prop?.(g,id,x,y,c,.75,0,true)||HD.sprite(g,id,x,y,c,.75,o.w,o.h))return;}
 g.fillStyle='#d7c49b';g.font='24px sans-serif';g.textAlign='center';g.fillText(t==='select-object'?'↔':t==='erase-object'?'×':t==='hide-fence'?'−':'+',40,40);}
function choose(t){$('editorTool').value=t;$('editorTool').dispatchEvent(new Event('change'));sync();if(t==='select-object')show('object');}
function drawSlots(){const host=$('editorSlots');host.replaceChildren();const search=$('editorSearch').value.trim().toLocaleLowerCase('pt-BR');for(const o of slots.filter(o=>(search||o.category===active)&&(!search||o.label.toLocaleLowerCase('pt-BR').includes(search)))){const b=document.createElement('button');b.type='button';b.className='editorSlot';b.dataset.tool=o.value;b.title=o.label;const cv=document.createElement('canvas');cv.width=80;cv.height=64;const label=document.createElement('span');label.textContent=o.label;b.append(cv,label);b.onclick=()=>choose(o.value);host.append(b);if(ready)thumbnail(cv,o.value);}if(!host.children.length){const el=document.createElement('small');el.textContent='Nenhum item encontrado.';host.append(el);}sync();}
function setCategory(c){active=c;$('editorSearch').value='';for(const b of $('editorCategories').children)b.setAttribute('aria-pressed',String(b.dataset.category===c));drawSlots();}
function show(m){for(const key of ['library','object','files']){$('editorView_'+key).hidden=key!==m;$('editorTab_'+key).setAttribute('aria-pressed',String(key===m));}$('editorCollapse').textContent='Recolher';$('editorPanel').classList.remove('compact');}
function sync(o){const t=$('editorTool').value;for(const b of $('editorSlots').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.tool===t));$('editorActiveTool').textContent=slots.find(v=>v.value===t)?.label||'Selecionar';if(o!==undefined){$('editorObjectEmpty').hidden=!!o;$('editorObjectDetails').hidden=!o;if(o&&ready)thumbnail($('editorSelectedImage'),'object:'+o.id);}}
function init(){slots=[...$('editorTool').options].map(o=>({value:o.value,label:o.textContent,category:category(o.value)}));for(const c of categories){const b=document.createElement('button');b.type='button';b.dataset.category=c;b.textContent=c;b.onclick=()=>setCategory(c);$('editorCategories').append(b);}for(const key of ['library','object','files'])$('editorTab_'+key).onclick=()=>{if(key==='object'){$('editorTool').value='select-object';$('editorTool').dispatchEvent(new Event('change'));}show(key);};$('editorSearch').oninput=drawSlots;$('editorCollapse').onclick=()=>{const compact=$('editorPanel').classList.toggle('compact');$('editorCollapse').textContent=compact?'Expandir':'Recolher';};$('editorQuickSelect').onclick=()=>choose('select-object');setCategory(active);show('library');}
function loaded(){ready=true;drawSlots();setTimeout(drawSlots,800);}
root.IlhamaEditorUI={init,sync,show,loaded};
})(window);
