'use strict';
// Character simulation only. Disconnected characters keep presence but do not lose hunger.
const TICK_MS=15000;
const thresholds=[{at:0,message:'Seu personagem está sem alimento e perdendo vida.'},{at:10,message:'Fome crítica do personagem. Procure alimento.'},{at:25,message:'Seu personagem está com fome. Procure frutas ou prepare uma refeição.'}];
function tick(p){if(!p?.socket||p.hp<=0)return {changed:false,respawn:false,notice:null};const before=p.hunger;p.hunger=Math.max(0,p.hunger-1);if(p.hunger===0)p.hp=Math.max(0,p.hp-5);const warning=thresholds.find(t=>before>t.at&&p.hunger<=t.at);return {changed:true,respawn:p.hp===0,notice:warning?.message||null};}
module.exports={TICK_MS,tick};