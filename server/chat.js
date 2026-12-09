'use strict';
const CHANNELS=new Set(['global','local']),MAX=180,LOCAL_RANGE=8;
function validate(data){if(!data||!CHANNELS.has(data.channel)||typeof data.text!=='string'||data.text.length>MAX)return {error:'Mensagem ou canal inválido.'};
const text=data.text.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g,' ').trim();if(!text||text.length>MAX)return {error:'Mensagem inválida.'};
if(/https?:|www\.|\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b|(?:\d[\s().+-]*){8,}|(?:discord\.gg|t\.me|wa\.me)|\b(?:whatsapp|telegram|instagram|snapchat|discord)\b|(?:^|\s)@[\w.]+/i.test(text))return {error:'Não envie links, contatos ou dados pessoais.'};
return {channel:data.channel,text};}
function recipients(players,sender,channel){return [...players].filter(p=>p.socket&&(channel==='global'||Math.abs(p.x-sender.x)+Math.abs(p.y-sender.y)<=LOCAL_RANGE));}
function senderLevel(p){return Number.isSafeInteger(p?.level)&&p.level>0?p.level:1;}
module.exports={validate,recipients,senderLevel,MAX,LOCAL_RANGE};