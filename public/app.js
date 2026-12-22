const $=id=>document.getElementById(id);
async function refresh(){
  $('refresh').disabled=true;$('engine').textContent='Consultando a engine…';$('protocol').textContent='—';$('players').textContent='—';
  try{const res=await fetch('/api/engine/status',{cache:'no-store'});if(!res.ok)throw new Error();const s=await res.json();
    $('engine').textContent=({online:'Engine conectada',offline:'Engine indisponível',unconfigured:'Engine ainda não configurada'})[s.state]||'Estado desconhecido';
    if(s.state==='online'){$('protocol').textContent=s.protocol;$('players').textContent=s.players+' / '+s.capacity;}
  }catch{$('engine').textContent='Não foi possível consultar o servidor web.';}finally{$('refresh').disabled=false;}
}
$('refresh').onclick=refresh;refresh();
