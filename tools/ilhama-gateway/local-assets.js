"use strict";
document.addEventListener("DOMContentLoaded",()=>{
  const start=document.getElementById("start");
  if(!start)return;
  const panel=document.createElement("section");
  panel.style.cssText="position:fixed;bottom:12px;left:12px;right:12px;z-index:10;background:#191919;color:#fff;padding:12px;font:14px sans-serif;max-width:650px;border:1px solid #777";
  const label=document.createElement("label");
  label.textContent="Recursos locais autorizados do cliente 15.25 (pasta que contém catalog-content.json): ";
  const input=document.createElement("input");
  input.type="file";input.multiple=true;input.setAttribute("webkitdirectory","");
  label.append(input);
  const info=document.createElement("p");
  info.textContent="Os arquivos selecionados permanecem neste navegador. Nenhum arquivo é enviado ao servidor.";
  panel.append(label,info);document.body.append(panel);
  let busy=false,loaded=false;
  start.addEventListener("click",async event=>{
    if(loaded)return;
    event.preventDefault();event.stopImmediatePropagation();
    if(busy)return;
    busy=true;
    try{
      const fs=typeof FS!=="undefined"?FS:globalThis.Module?.FS;
      if(!fs)throw Error("O cliente ainda não está inicializado.");
      const root="/data/things/1525";
      if(fs.analyzePath(root+"/catalog-content.json").exists){
        loaded=true;
      }else{
        const files=Array.from(input.files||[]);
        const catalog=files.find(f=>f.name==="catalog-content.json");
        if(!catalog)throw Error("Selecione a pasta de recursos 15.25.");
        if(catalog.size>8*1024*1024)throw Error("Catálogo muito grande.");
        const prefix=(catalog.webkitRelativePath||catalog.name).slice(0,-catalog.name.length);
        const selected=new Map();
        let total=0;
        for(const file of files){
          const full=file.webkitRelativePath||file.name;
          if(!full.startsWith(prefix))continue;
          const name=full.slice(prefix.length);
          if(!/^[A-Za-z0-9_.-]+$/.test(name)||name==="."||name===".."||selected.has(name))continue;
          selected.set(name,file);total+=file.size;
        }
        if(selected.size>10000||total>768*1024*1024)throw Error("Pacote muito grande para este teste.");
        const entries=JSON.parse(await catalog.text());
        if(!Array.isArray(entries)||!entries.some(e=>e.type==="appearances")||!entries.some(e=>e.type==="staticdata"))throw Error("Catálogo de recursos inválido.");
        for(const entry of entries){
          if(entry.file&&(!selected.has(entry.file)))throw Error("Arquivo necessário ausente: "+entry.file);
        }
        fs.mkdirTree(root);
        let i=0;
        selected.delete("catalog-content.json");
        for(const [name,file] of selected){
          fs.writeFile(root+"/"+name,new Uint8Array(await file.arrayBuffer()));
          if(++i%16===0)info.textContent="Carregando recursos: "+i+"/"+selected.size;
        }
        fs.writeFile(root+"/catalog-content.json",new Uint8Array(await catalog.arrayBuffer()));
        loaded=true;
      }
      panel.remove();start.click();
    }catch(error){
      info.textContent=String(error.message||error);
    }finally{busy=false;}
  },true);
});
