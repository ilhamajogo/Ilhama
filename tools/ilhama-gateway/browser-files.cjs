"use strict";
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(process.env.CLIENT_DIR||path.join(__dirname,"client-dist"));
const mime={".html":"text/html; charset=utf-8",".js":"application/javascript",".mjs":"application/javascript",".wasm":"application/wasm",".data":"application/octet-stream",".json":"application/json",".css":"text/css",".png":"image/png",".ico":"image/x-icon",".map":"application/json",".txt":"text/plain; charset=utf-8"};
function entry(){
  for(const name of ["otclient.html","index.html"]){
    if(fs.existsSync(path.join(root,name)))return name;
  }
  return null;
}
function graphicsReady(){
  try{return !!entry()&&JSON.parse(fs.readFileSync(path.join(root,"ilhama-assets-manifest.json"),"utf8")).ready===true;}catch{return false;}
}
function previewAvailable(){
  try{
    return !!entry() && JSON.parse(fs.readFileSync(path.join(root,"ilhama-assets-manifest.json"),"utf8")).ready===false;
  }catch{return false;}
}
function isolation(res){
  res.setHeader("Cross-Origin-Opener-Policy","same-origin");
  res.setHeader("Cross-Origin-Embedder-Policy","require-corp");
  res.setHeader("Cross-Origin-Resource-Policy","same-origin");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Cache-Control","private, no-store");
}
function serve(req,res,authorized){
  if(!["GET","HEAD"].includes(req.method))return false;
  const url=new URL(req.url,"http://localhost");
  const preview=url.pathname==="/preview"||url.pathname==="/preview/"||url.pathname.startsWith("/preview/");
  if(!preview&&url.pathname!=="/play"&&!url.pathname.startsWith("/client/"))return false;
  isolation(res);
  if(preview&&!previewAvailable()){res.writeHead(404);res.end();return true;}
  if(!preview&&!authorized(req)){
    res.writeHead(303,{Location:"/access"});res.end();return true;
  }
  if(url.pathname==="/play"||url.pathname==="/preview"||url.pathname==="/preview/"){
    const name=entry();
    if(name){res.writeHead(302,{Location:(preview?"/preview/":"/client/")+name});res.end();}
    else{res.writeHead(503,{"Content-Type":"text/html; charset=utf-8"});res.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>VorviK</title><h1>VorviK — ambiente de teste</h1><p>Cliente WebAssembly ainda não publicado.</p><p><a href="/readyz">Estado dos serviços</a></p></html>');}
    return true;
  }
  let rel;
  try{rel=decodeURIComponent(url.pathname.slice((preview?"/preview/":"/client/").length));}catch{res.writeHead(400);res.end();return true;}
  const ext=path.extname(rel).toLowerCase();
  const isAsset=/^assets-1525\/[A-Za-z0-9_.-]+$/.test(rel);
  if((preview&&(isAsset||rel.includes("/"))) || (!mime[ext] && !isAsset) || rel.includes("\\") || rel.split("/").some(x=>!x||x==="."||x==="..")||rel.includes("\0")){
    res.writeHead(404);res.end();return true;
  }
  const filename=path.resolve(root,rel);
  try{
    const actualRoot=fs.realpathSync(root);
    const actual=fs.realpathSync(filename);
    if(!actual.startsWith(actualRoot+path.sep))throw Error("outside bundle");
    const stat=fs.statSync(actual);
    if(!stat.isFile())throw Error("not a file");
    res.writeHead(200,{"Content-Type":isAsset?"application/octet-stream":mime[ext],"Content-Length":stat.size});
    if(req.method==="HEAD"){res.end();return true;}
    const stream=fs.createReadStream(actual);
    stream.on("error",()=>res.destroy());
    res.on("close",()=>stream.destroy());
    stream.pipe(res);
  }catch{res.writeHead(404);res.end();}
  return true;
}
module.exports={serve,entry,previewAvailable,graphicsReady};
