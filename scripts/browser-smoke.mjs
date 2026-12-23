import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir=new URL('../dist-preview/',import.meta.url);
const types={html:'text/html',js:'application/javascript',css:'text/css',png:'image/png',svg:'image/svg+xml',json:'application/json'};
const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname;
 const file=path==='/'?'index.html':path.slice(1);
 if(file.includes('..'))throw Error('bad path');
 const body=await readFile(new URL(file,dir));res.setHeader('Content-Type',types[file.split('.').pop()]||'text/plain');res.end(body);
}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,deviceScaleFactor:2,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.getByText('Sprites OpenTibia ativas',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Paladin Precisão e alcance'}).click();
 await page.locator('#enter').click();
 await page.getByText('Paladin · Nível 8').waitFor();
 assert.equal(await page.locator('#game').isVisible(),true);
 await page.locator('#zoom-in').click();await page.locator('#zoom-out').click();
 await page.getByRole('button',{name:'Iniciar',exact:true}).first().click();
 await page.waitForFunction(()=>document.querySelector('#bars').textContent.includes('20 XP'),{},{timeout:25000});
 await page.locator('[data-tab=bag]').click();assert.equal(await page.locator('.bag-slot').count(),20);
 await page.getByRole('button',{name:'Despachar itens'}).click();
 await page.waitForFunction(()=>document.querySelector('#gold').textContent==='53 GP');
 await page.locator('[data-tab=stats]').click();await page.getByText('Analisador de Hunt').waitFor();
 await page.locator('[data-tab=visual]').click();await page.getByText('Catálogo visual').waitFor();
 await page.locator('[data-tab=hunt]').click();await page.getByRole('button',{name:'Encerrar hunt e retornar'}).click();
 await page.getByText('Área segura').waitFor();
 await page.locator('#reset').click();assert.equal(await page.locator('#game').isVisible(),false);
 assert.deepEqual(errors,[]);
 console.log('Browser smoke: assets, vocation, map, hunt, XP, inventory, dispatch, analyzer, visual catalog, return and reset OK.');
}finally{await browser?.close();server.close();}
