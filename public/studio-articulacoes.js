'use strict';
(function(){
 const $=id=>document.getElementById(id),view=$('view'),ref=$('reference'),orig=$('original'),off=[90,24],W=89,H=396;
 const source={shoulder:[38,120],elbow:[34,177],wrist:[42,228]},initial={shoulder:[52,130],elbow:[81,146],wrist:[102,137]};
 let target=JSON.parse(JSON.stringify(initial)),images={},ready=false,rest=false;
 const v=(a,b)=>[b[0]-a[0],b[1]-a[1]],len=a=>Math.hypot(...a),angle=a=>Math.atan2(a[1],a[0]),rad=a=>a*Math.PI/180,deg=a=>a*180/Math.PI,add=(a,b)=>[a[0]+b[0],a[1]+b[1]],step=(a,l,t)=>[a[0]+l*Math.cos(t),a[1]+l*Math.sin(t)];
 const upperVec=v(source.shoulder,source.elbow),lowerVec=v(source.elbow,source.wrist);
 function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
 function load(url){return new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>no(Error('Imagem indisponível: '+url));i.src=url})}
 const upperRows=[[100,34,34],[105,19,43],[110,18,50],[115,17,52],[120,17,54],[125,17,56],[130,16,55],[135,16,55],[140,17,54],[145,17,53],[150,18,52],[155,19,50],[160,20,49],[165,20,48],[170,21,47],[175,21,47],[180,22,47],[185,22,46],[187,23,45]];
 const lowerRows=[[169,21,48],[174,21,47],[179,21,47],[184,22,46],[189,22,46],[194,23,47],[199,23,48],[204,24,49],[209,26,51],[214,28,53],[219,29,54],[224,29,56],[229,29,57],[234,28,56],[239,27,56],[244,26,53],[249,28,49],[254,42,42]];
 function range(rows,y){if(y<rows[0][0]||y>rows[rows.length-1][0])return null;for(let i=1;i<rows.length;i++){let a=rows[i-1],b=rows[i];if(y<=b[0]){let f=(y-a[0])/(b[0]-a[0]);return [Math.round(a[1]+f*(b[1]-a[1])),Math.round(a[2]+f*(b[2]-a[2]))]}}return null}
 function split(original){const g=original.getContext('2d',{willReadFrequently:true}),src=g.getImageData(0,0,W,H),base=canvas(W,H),upper=canvas(W,H),lower=canvas(W,H),bg=base.getContext('2d'),ug=upper.getContext('2d'),lg=lower.getContext('2d'),bd=bg.createImageData(W,H),ud=ug.createImageData(W,H),ld=lg.createImageData(W,H);bd.data.set(src.data);
 for(let y=0;y<H;y++){let a=range(upperRows,y),b=range(lowerRows,y);for(let x=0;x<W;x++){let p=(y*W+x)*4,ua=a&&x>=a[0]&&x<=a[1],la=b&&x>=b[0]&&x<=b[1];if(ua)ud.data.set(src.data.subarray(p,p+4),p);if(la)ld.data.set(src.data.subarray(p,p+4),p);if(!(ua||la))continue;
 // Estimate the occluded torso using adjacent pixels only; preserve actual silhouette elsewhere.
 let right=Math.max(a?a[1]:0,b?b[1]:0)+1,left=Math.min(a?a[0]:W,b?b[0]:W)-1;
 while(right<W&&src.data[(y*W+right)*4+3]<128)right++;while(left>=0&&src.data[(y*W+left)*4+3]<128)left--;
 if(right<W&&left>=0&&x>=left&&x<=right){let f=(x-left)/(right-left),lp=(y*W+left)*4,rp=(y*W+right)*4;for(let k=0;k<3;k++)bd.data[p+k]=Math.round(src.data[lp+k]*(1-f)+src.data[rp+k]*f);bd.data[p+3]=255;}else{bd.data[p+3]=0}
 }}bg.putImageData(bd,0,0);ug.putImageData(ud,0,0);lg.putImageData(ld,0,0);return {base,upper,lower}}
 function joints(){const a=rad(+$('a1').value),b=rad(+$('a2').value),S=add(source.shoulder,off),E=step(S,len(upperVec),a),P=step(E,len(lowerVec),b);return {S,E,P,a,b}}
 function marks(g,pts){g.save();g.strokeStyle='#ffdc75';g.fillStyle='#ffdc75';g.lineWidth=1.7;g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)g.lineTo(...pts[i]);g.stroke();for(const p of pts){g.beginPath();g.arc(...p,4,0,2*Math.PI);g.fill();g.strokeStyle='#302716';g.stroke();g.strokeStyle='#ffdc75'}g.restore()}
 function part(g,img,p,to,a){g.save();g.translate(...to);g.rotate(a);g.translate(-p[0],-p[1]);g.drawImage(img,0,0);g.restore()}
 function paint(g,show){g.clearRect(0,0,300,440);if(!ready)return;g.imageSmoothingEnabled=false;let {S,E,P,a,b}=joints();if(rest)g.drawImage(images.original,...off);else{g.drawImage(images.base,...off);part(g,images.upper,source.shoulder,S,a-angle(upperVec));part(g,images.lower,source.elbow,E,b-angle(lowerVec))}if(show&&$('points').checked)marks(g,[S,E,P])}
 function render(){if(!ready)return;$('a1v').textContent=$('a1').value+'°';$('a2v').textContent=$('a2').value+'°';paint(view.getContext('2d'),true);let g=ref.getContext('2d');g.clearRect(0,0,256,256);g.drawImage(images.reference,0,0,256,256);if($('points').checked)marks(g,Object.values(target));}
 function set(a,b,r=false){$('a1').value=Math.round(a);$('a2').value=Math.round(b);rest=r;render()}
 function apply(){set(deg(angle(v(target.shoulder,target.elbow))),deg(angle(v(target.elbow,target.wrist))))}
 function pointer(c,e){const r=c.getBoundingClientRect(),s=Math.min(r.width/c.width,r.height/c.height);return [(e.clientX-r.left-(r.width-c.width*s)/2)/s,(e.clientY-r.top-(r.height-c.height*s)/2)/s]}
 function drag(c,get,change){let key=null;c.addEventListener('pointerdown',e=>{if(!ready||!$('points').checked)return;let p=pointer(c,e),pts=get();let k=Object.keys(pts).sort((a,b)=>len(v(p,pts[a]))-len(v(p,pts[b])))[0];if(len(v(p,pts[k]))>30)return;key=k;c.setPointerCapture(e.pointerId);e.preventDefault()});c.addEventListener('pointermove',e=>{if(key!==null)change(key,pointer(c,e))});for(let n of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(n,()=>key=null)}
 drag(ref,()=>target,(k,p)=>{target[k]=p.map(n=>Math.min(255,Math.max(0,Math.round(n))));render()});
 drag(view,()=>{let {E,P}=joints();return {elbow:E,wrist:P}},(k,p)=>{let {S,E}=joints();rest=false;$(k==='elbow'?'a1':'a2').value=Math.round(deg(angle(v(k==='elbow'?S:E,p))));render()});
 function status(s){$('status').textContent=s}
 function data(){let {S,E,P}=joints();return {version:1,direction:'L',session:'pescaria',frame:1,sourceJoints:source,referenceJoints:target,outputJoints:{shoulder:S,elbow:E,wrist:P},angles:[+$('a1').value,+$('a2').value],canvas:[300,440],rest,experimental:true}}
 function dl(b,n){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);status('Arquivo exportado: '+n)}
 function enabled(b){for(let el of document.querySelectorAll('button,input'))el.disabled=!b}
 enabled(false);for(let id of ['a1','a2'])$(id).oninput=()=>{rest=false;render()};$('points').onchange=render;$('apply').onclick=apply;$('rest').onclick=()=>set(deg(angle(upperVec)),deg(angle(lowerVec)),true);
 $('save').onclick=()=>{try{localStorage.setItem('ilhama.studio.articulacoes.v1',JSON.stringify(data()));status('Rascunho salvo neste navegador.')}catch(e){status('Não foi possível salvar neste navegador.')}};
 $('restore').onclick=()=>{try{const d=JSON.parse(localStorage.getItem('ilhama.studio.articulacoes.v1'));if(!d||!Array.isArray(d.angles)||d.angles.length!==2||!d.referenceJoints)throw Error();for(const k of Object.keys(initial)){if(!Array.isArray(d.referenceJoints[k])||d.referenceJoints[k].length!==2||!d.referenceJoints[k].every(Number.isFinite))throw Error()}if(!d.angles.every(Number.isFinite))throw Error();target=d.referenceJoints;set(...d.angles,d.rest===true);status('Rascunho recuperado.')}catch(e){status('Nenhum rascunho válido encontrado.')}};
 $('png').onclick=()=>{let c=canvas(300,440);paint(c.getContext('2d'),false);c.toBlob(b=>{if(b)dl(b,'Ilhama_Feminina_Pescaria_Teste.png')},'image/png')};
 $('json').onclick=()=>dl(new Blob([JSON.stringify(data(),null,2)],{type:'application/json'}),'Ilhama_Articulacoes_L.json');
 Promise.all([load('/assets/humanos-corrigidos/humanoF/parado/L/00.webp'),load('/assets/studio-articulacoes/referencia-pescaria-L-01.png')]).then(([f,m])=>{if(f.naturalWidth!==512||f.naturalHeight!==640||m.naturalWidth!==256||m.naturalHeight!==256)throw Error('Dimensões inesperadas nas referências.');let c=canvas(W,H);c.getContext('2d').drawImage(f,209,167,W,H,0,0,W,H);images={original:c,reference:m,...split(c)};orig.getContext('2d').drawImage(c,...off);ready=true;enabled(true);apply();status('Referências originais carregadas.');}).catch(e=>status(e.message));
})();