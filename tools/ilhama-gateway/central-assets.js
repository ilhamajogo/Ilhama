"use strict";
document.addEventListener("DOMContentLoaded",()=>{
  const start=document.getElementById("start");
  if(!start)return;
  let busy=false,loaded=false;
  const note=document.createElement("p");
  note.setAttribute("role","status");
  note.style.cssText="position:fixed;bottom:16px;left:12px;right:12px;z-index:10;color:white;background:#191919;padding:12px;font:14px sans-serif";
  note.textContent=location.pathname.startsWith("/preview/")?"Ilhama — prévia técnica, sem acesso ao jogo. Não informe dados de login.":"Ilhama — recursos gráficos gerenciados pelo servidor.";
  document.body.append(note);
  const mobile = matchMedia("(pointer: coarse)").matches;
  if(mobile){
    const fit=document.createElement("button");
    fit.type="button";
    fit.textContent="Tela cheia / modo paisagem";
    fit.style.cssText="position:fixed;top:12px;right:12px;z-index:12;padding:10px;color:white;background:#252b24;border:1px solid #99896c;border-radius:6px;font:14px sans-serif";
    document.body.append(fit);
    fit.addEventListener("click",async event=>{
      event.stopPropagation();
      try{
        if(!document.fullscreenElement && document.documentElement.requestFullscreen)
          await document.documentElement.requestFullscreen();
        if(screen.orientation?.lock) await screen.orientation.lock("landscape");
      }catch{}
      if(innerWidth<innerHeight)note.textContent="Gire o celular para a horizontal para visualizar melhor. Prévia sem acesso ao jogo.";
    });
    start.addEventListener("click",()=>{fit.remove();},{once:true,capture:true});
  }
  start.addEventListener("click",async event=>{
    if(loaded)return;
    event.preventDefault();event.stopImmediatePropagation();
    if(busy)return;
    busy=true;start.disabled=true;
    try{
      const response=await fetch("ilhama-assets-manifest.json",{credentials:"same-origin"});
      if(!response.ok)throw Error("Catálogo central indisponível.");
      const manifest=await response.json();
      if(!manifest.ready){
        loaded=true;note.textContent="Recursos de jogo ainda não publicados. Apenas teste de inicialização; não informe dados de login.";
        start.disabled=false;start.click();return;
      }
      if(manifest.version!==1525||!Array.isArray(manifest.files))throw Error("Versão de recursos incompatível.");
      const fs=typeof FS!=="undefined"?FS:globalThis.Module?.FS;
      if(!fs)throw Error("Cliente não inicializado.");
      const root="/data/things/1525";
      fs.mkdirTree(root);
      const files=manifest.files.slice().sort((a,b)=>Number(a.name==="catalog-content.json")-Number(b.name==="catalog-content.json"));
      let count=0;
      for(const file of files){
        if(!/^[A-Za-z0-9_.-]+$/.test(file.name)||[".",".."].includes(file.name))throw Error("Nome inválido.");
        const r=await fetch("assets-1525/"+encodeURIComponent(file.name),{credentials:"same-origin"});
        if(!r.ok)throw Error("Falha ao receber "+file.name);
        const bytes=await r.arrayBuffer();
        if(bytes.byteLength!==file.bytes)throw Error("Tamanho incorreto.");
        const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
        if(digest!==file.sha256)throw Error("Integridade inválida.");
        fs.writeFile(root+"/"+file.name,new Uint8Array(bytes));
        note.textContent="Preparando recursos: "+(++count)+"/"+files.length;
      }
      loaded=true;note.remove();start.disabled=false;start.click();
    }catch(error){note.textContent=String(error.message||error);}
    finally{busy=false;start.disabled=false;}
  },true);
});
