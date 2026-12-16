'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../public/mount-visual');
test('only south redraws the current original horse head with a balanced clipped canvas',()=>{
 for(let row=0;row<8;row++)for(let frame=0;frame<4;frame++){
  const calls=[],horse={frame},g={save(){calls.push('save')},restore(){calls.push('restore')},translate(x,y){calls.push(['translate',x,y])},scale(x,y){calls.push(['scale',x,y])},beginPath(){calls.push('path')},moveTo(x,y){calls.push(['move',x,y])},lineTo(x,y){calls.push(['line',x,y])},closePath(){calls.push('close')},clip(){calls.push('clip')},drawImage(...a){calls.push(['image',...a])}};
  assert.equal(M.drawHorseForeground(g,horse,row,20,30,.5),row===0);
  if(row!==0){assert.deepEqual(calls,[]);continue;}
  assert.equal(calls[0],'save');assert.equal(calls.at(-1),'restore');assert.ok(calls.indexOf('clip')<calls.findIndex(c=>Array.isArray(c)&&c[0]==='image'));
  assert.deepEqual(calls.find(c=>Array.isArray(c)&&c[0]==='image'),['image',horse,0,0,256,320]);assert.deepEqual(calls[1],['translate',20,30]);assert.deepEqual(calls[2],['scale',.5,.5]);
  for(const c of calls.filter(c=>Array.isArray(c)&&['move','line'].includes(c[0])))assert.ok(c[1]>=100&&c[1]<=158&&c[2]>=89&&c[2]<=191);
 }
});
test('foreground is composited after both rider body and hair on the shared renderer',()=>{
 const s=fs.readFileSync(path.join(__dirname,'../public/mount-visual.js'),'utf8');
 const base=s.indexOf('g.drawImage(horse,left,top,W*scale,H*scale)'),body=s.indexOf('g.drawImage(layers?.body||rider.image'),helmet=s.indexOf('root.IlhamaHelmetVisual.draw(g,helmet'),hair=s.indexOf('g.drawImage(layers.hair'),front=s.indexOf('drawHorseForeground(g,horse,row,left,top,scale);');
 assert.ok(base>=0&&base<body&&body<helmet&&helmet<hair&&hair<front);assert.ok(s.includes("?.body==='female'?16:8"));assert.ok(s.includes('riderIndex=0'));assert.ok(s.includes('else if(!root.IlhamaHelmetVisual?.equipped'));
});
