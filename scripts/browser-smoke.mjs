import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir=new URL('../dist-preview/',import.meta.url);
const types={html:'text/html',js:'application/javascript',css:'text/css',png:'image/png',svg:'image/svg+xml',json:'application/json'};
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname;const file=path==='/'?'index.html':path.slice(1);if(file.includes('..'))throw Error('bad path');const body=await readFile(new URL(file,dir));res.setHeader('Content-Type',types[file.split('.').pop()]||'application/octet-stream');res.end(body);}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,deviceScaleFactor:2,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:'+server.address().port);await page.getByText('DAT + SPR · 7691 sprites',{exact:true}).waitFor({timeout:60000});
 const previews=await page.locator('.vocation-sprite').evaluateAll(cs=>cs.map(c=>Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data).some((v,i)=>i%4===3&&v>0)));
 assert.deepEqual(previews,[true,true,true,true]);
 await page.getByRole('button',{name:'Paladin Precisão e alcance'}).click();await page.locator('#enter').click();await page.getByText('Paladin · Nível 8').waitFor();
 assert.equal(await page.locator('.masthead').isVisible(),false);assert.equal(await page.locator('#drawer').isVisible(),false);
 await page.waitForTimeout(500);const rect=await page.locator('#map').boundingBox();assert.ok(rect.height>400&&rect.width>=390);
 await page.locator('#zoom-in').click();await page.locator('#zoom-out').click();await page.locator('#mini-toggle').click();assert.equal(await page.locator('#minimap').isVisible(),true);
 await page.locator('[data-tab=hunt]').click();assert.equal(await page.locator('canvas.hunt-icon').count(),3);await page.getByRole('button',{name:'Iniciar',exact:true}).first().click();
 await page.waitForFunction(()=>document.querySelector('#bars').textContent.includes('20 XP'),{},{timeout:25000});
 await page.locator('[data-tab=bag]').click();assert.equal(await page.locator('.bag-slot').count(),20);await page.getByRole('button',{name:'Despachar itens'}).click();await page.waitForFunction(()=>document.querySelector('#gold').textContent==='53 GP');
 await page.locator('#close-panel').click();await page.locator('#quick-stats').click();await page.getByText('Analisador de Hunt').waitFor();await page.locator('#close-panel').click();await page.locator('[data-tab=more]').click();await page.getByRole('button',{name:'Catálogo técnico'}).click();await page.getByText('Catálogo DAT / SPR').waitFor();
 await page.locator('#close-panel').click();await page.locator('#quick-stop').click();await page.getByText('Área segura').waitFor();await page.locator('[data-tab=more]').click();await page.getByRole('button',{name:'Reiniciar prévia'}).click();assert.equal(await page.locator('#game').isVisible(),false);assert.deepEqual(errors,[]);
 console.log('DAT/SPR, fullscreen mobile map, hunt, XP, inventory, analyzer, asset browser, return and reset OK.');
}finally{await browser?.close();server.close();}
