/* Ambient port conversations, independent of saved map data. */
(function(root){'use strict';
const phrases={
 npc_fisher:{
 near:['Hoje o mar está para peixe, hahaha!','Uma boa pescaria exige paciência.','Bom dia, viajante! Veio tentar a sorte?','Este cantinho do cais nunca me decepciona.','O segredo é ouvir o mar.','Chegue mais! A maré está boa hoje.'],
 wait:['Shhh... acho que tem um peixe por aqui.','Só mais um pouquinho de paciência...','Vamos ver o que o mar traz desta vez.','A linha está se mexendo!','O mar guarda suas surpresas.'],
 catch:['Huhull, peguei mais um peixe!','Hoje o mar está para peixe, hahaha!','Olha só o tamanho desse!','Mais um para o jantar!','Essa foi por pouco, hahaha!','Fisguei! Esse não escapou.','Assim o cesto vai encher rapidinho!','Boa! Vamos tentar mais uma vez.','Que beleza de pescaria!','O jantar de hoje está garantido!']},
 npc_boatman:{near:['Aventureiro(a), foi um prazer te trazer com segurança até aqui... Boa jornada!']},
 npc_dockworker:{near:['O porto não para nunca!','Chegou na hora certa, aventureiro!','Hoje temos muita rede para recolher.','Essa pescaria rendeu, hein?','Bom trabalho começa cedo!'],net:['Ufa, essa rede está pesada!','Mais um puxão e terminamos!','Olha quanto peixe veio nessa rede!','Vamos lá, mais um pouco de força!','Essa carga vai direto para o mercado.','Hahaha, hoje o porto está cheio de peixe!']},
 npc_sailor:{near:['O mar está calmo hoje.','Bons ventos, viajante!','Já conferi todas as cordas do navio.','O horizonte sempre guarda uma surpresa.','A maré está mudando.']},
 npc_carpenter:{near:['Este navio ainda tem muitas viagens pela frente.','Madeira boa faz um barco resistente.','Uma tábua de cada vez, sem pressa.','Preciso terminar esse reparo antes da maré subir.','Todo bom navio começa com um bom carpinteiro!']},
 npc_guard:{near:['Bem-vindo à Grande Ilhama.','Siga pelo caminho para chegar à vila.','Tudo tranquilo por aqui.','Tenha uma boa viagem!','O porto está movimentado hoje.']},
 npc_traveler:{near:['Que lugar bonito!','Ainda tenho muito para explorar.','Será que a vila fica longe daqui?','Há tanta coisa nova para conhecer!','Finalmente cheguei à Grande Ilhama.']}
};
const ENTER=4,EXIT=5,DURATION=3300,COOLDOWN=7500;
function create(){
 const states=new Map();let active=null,lastGlobal=-Infinity;
 function reset(){states.clear();active=null;lastGlobal=-Infinity;}
 function tick(now,player,actors,fishCycle){
  if(!player){reset();return [];}
  const live=new Set(),candidates=[];
  for(const a of actors){const lines=phrases[a.id];if(!lines)continue;
   const key=a.speechKey??a.id+':'+a.x+':'+a.y;live.add(key);
   let s=states.get(key);if(!s){s={near:false,last:-Infinity,phase:'rest',nearIndex:0,catchIndex:0,waitIndex:0,netIndex:0,pending:null,waitCount:0};states.set(key,s);}
   const distance=Math.hypot(a.x-player.x,a.y-player.y),near=distance<=(s.near?EXIT:ENTER),entered=near&&!s.near;
   const phase=a.id==='npc_fisher'?fishCycle(a).phase:a.id==='npc_dockworker'&&a.phase==='work'&&a.workElapsed>=1200?'net':'rest',caught=phase==='catch'&&s.phase!=='catch',waiting=phase==='wait'&&s.phase!=='wait',net=phase==='net'&&s.phase!=='net';s.phase=phase;s.near=near;
   if(!near){s.pending=null;if(active?.key===key)active=null;continue;}
   if(caught)s.pending={type:'catch',until:now+1800};
   else if(entered&&!s.pending)s.pending={type:'near',until:a.id==='npc_boatman'?Infinity:now+3000};
   else if(net&&!s.pending)s.pending={type:'net',until:now+2500};
   else if(waiting&&++s.waitCount%3===0&&!s.pending)s.pending={type:'wait',until:now+1300};
   if(s.pending&&s.pending.until<now)s.pending=null;
   if(s.pending&&(a.id==='npc_boatman'||now-s.last>=COOLDOWN||s.pending.type==='catch'&&now-s.last>=DURATION||entered))candidates.push({a,key,s,lines,distance,type:s.pending.type});
  }
  for(const key of states.keys())if(!live.has(key))states.delete(key);
  if(active&&(now>=active.until||!live.has(active.key)))active=null;
  if(!active&&candidates.length&&(now-lastGlobal>=DURATION||candidates.some(c=>c.a.id==='npc_boatman'))){candidates.sort((a,b)=>(b.a.id==='npc_boatman')-(a.a.id==='npc_boatman')||(b.type==='catch')-(a.type==='catch')||a.distance-b.distance);
   const c=candidates[0],list=c.lines[c.type],index=c.type+'Index';c.s.last=now;c.s.pending=null;lastGlobal=now;
   const line=list[c.s[index]++%list.length],boat=c.a.id==='npc_boatman';active={key:c.key,text:boat?line.replace('Aventureiro(a)',player.body==='female'?'Aventureira':player.body==='male'?'Aventureiro':'Aventureiro(a)'):line,until:now+(boat?6000:DURATION)};}
  if(!active)return [];
  const actor=actors.find(a=>(a.speechKey??a.id+':'+a.x+':'+a.y)===active.key);
  return actor?[{actor,text:active.text}]:[];
 }
 return {tick,reset};
}
function draw(g,x,y,text,viewportWidth,viewportHeight){
 if(x<0||x>viewportWidth||y<0||y>viewportHeight)return;
 g.save();g.font='bold 12px system-ui, sans-serif';g.textAlign='center';g.textBaseline='middle';
 const max=Math.max(60,Math.min(178,viewportWidth-24)),lines=[];let line='';
 for(const word of text.split(' ')){const next=line?line+' '+word:word;if(line&&g.measureText(next).width>max-18){lines.push(line);line=word;}else line=next;}if(line)lines.push(line);
 const w=Math.min(max,Math.max(...lines.map(t=>g.measureText(t).width))+18),h=lines.length*15+12,margin=5,r=7;
 const left=Math.max(margin,Math.min(viewportWidth-w-margin,x-w/2)),top=Math.max(margin,Math.min(viewportHeight-h-12,y-h-10)),bottom=top+h,tail=Math.max(left+r+5,Math.min(left+w-r-5,x));
 g.beginPath();g.moveTo(left+r,top);g.lineTo(left+w-r,top);g.quadraticCurveTo(left+w,top,left+w,top+r);g.lineTo(left+w,bottom-r);g.quadraticCurveTo(left+w,bottom,left+w-r,bottom);g.lineTo(tail+5,bottom);g.lineTo(tail,bottom+6);g.lineTo(tail-5,bottom);g.lineTo(left+r,bottom);g.quadraticCurveTo(left,bottom,left,bottom-r);g.lineTo(left,top+r);g.quadraticCurveTo(left,top,left+r,top);g.closePath();
 g.shadowColor='#17231b66';g.shadowBlur=3;g.shadowOffsetY=2;g.fillStyle='#f8efda';g.fill();g.shadowBlur=0;g.shadowOffsetY=0;g.strokeStyle='#695843';g.lineWidth=1;g.stroke();g.fillStyle='#332c23';lines.forEach((s,i)=>g.fillText(s,left+w/2,top+13+i*15));g.restore();
}
const api={phrases,create,draw};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaNpcSpeech=api;
})(typeof window==='undefined'?globalThis:window);
