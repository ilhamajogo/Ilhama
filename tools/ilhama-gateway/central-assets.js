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
      const safeName=name=>typeof name==="string"&&/^[A-Za-z0-9_.-]+$/.test(name)&&![".",".."].includes(name);
      if(!Array.isArray(manifest.packs)||!manifest.packs.length)throw Error("Pacotes de recursos ausentes.");
      let count=0;
      for(let i=0;i<manifest.packs.length;i++){
        const pack=manifest.packs[i];
        if(!safeName(pack.name)||!Number.isSafeInteger(pack.bytes)||pack.bytes<1||pack.bytes>8388608)throw Error("Bloco inválido.");
        note.textContent="Baixando gráficos: "+(i+1)+"/"+manifest.packs.length;
        const r=await fetch("assets-1525/"+encodeURIComponent(pack.name),{credentials:"same-origin"});
        if(!r.ok)throw Error("Falha ao receber bloco "+(i+1));
        const bytes=await r.arrayBuffer();
        if(bytes.byteLength!==pack.bytes)throw Error("Tamanho incorreto.");
        const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
        if(digest!==pack.sha256)throw Error("Integridade inválida.");
        for(const file of manifest.files.filter(f=>f.pack===i)){
          if(!safeName(file.name)||!Number.isSafeInteger(file.offset)||!Number.isSafeInteger(file.bytes)||file.offset<0||file.bytes<1||file.offset+file.bytes>bytes.byteLength)throw Error("Recurso inválido.");
          fs.writeFile(root+"/"+file.name,new Uint8Array(bytes,file.offset,file.bytes));
          count++;
        }
      }
      if(count!==manifest.files.length)throw Error("Recursos incompletos.");
      loaded=true;note.remove();start.disabled=false;start.click();
    }catch(error){note.textContent=String(error.message||error);}
    finally{busy=false;start.disabled=false;}
  },true);
});
