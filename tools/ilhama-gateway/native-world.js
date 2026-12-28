"use strict";
(function (host) {
  const marker = "-- ILHAMA_NATIVE_WORLD_V1";
  const prefix = "[ILHAMA-WORLD-V1] ";
  const path = "/modules/game_interface/gameinterface.lua";
  // Run inside the original OTClient Lua environment. No new packets or game rules.
  const lua = String.raw`
-- ILHAMA_NATIVE_WORLD_V1
local ilhamaGeneration = 0
local ilhamaSequence = 0
local ilhamaLastWorld = nil
local ilhamaSpriteSent = {}
local ilhamaSpriteFailures = {}
local ilhamaSpriteQueue = {}
local ilhamaSpriteCount = 0
local function ilhamaEmit(message)
    print('[ILHAMA-WORLD-V1] ' .. json.encode(message))
end
-- Reuse the native appearances decoder. Only single-layer, single-pattern,
-- static items qualify in this first visual proof; never guess variants.
local function ilhamaStaticSprite(thing)
    local typeInfo = g_things.getThingType(thing:getId(), 0)
    if not typeInfo or typeInfo:getLayers() ~= 1
        or typeInfo:getNumPatternX() ~= 1 or typeInfo:getNumPatternY() ~= 1
        or typeInfo:getNumPatternZ() ~= 1 or typeInfo:getAnimationPhases() ~= 1 then
        return nil
    end
    local sprites = typeInfo:getSprites()
    if #sprites ~= 1 or sprites[1] <= 0 then return nil end
    local id = sprites[1]
    if not ilhamaSpriteSent[id] and (ilhamaSpriteFailures[id] or 0) < 3 then
        ilhamaSpriteQueue[id] = true
    end
    return id
end
local function ilhamaExportSprites()
    local attempted = 0
    for id, _ in pairs(ilhamaSpriteQueue) do
        if attempted >= 2 or ilhamaSpriteCount >= 256 then break end
        ilhamaSpriteQueue[id] = nil
        attempted = attempted + 1
        local path = '/ilhama-web-sprite-' .. id .. '.png'
        local ok, data = pcall(function()
            g_spriteAppearances.saveSpriteToFile(id, path)
            return g_resources.readFileContents(path)
        end)
        pcall(function() g_resources.deleteFile(path) end)
        if ok and type(data) == 'string' and #data >= 24 and #data <= 65536
            and data:sub(1,8) == string.char(137,80,78,71,13,10,26,10) then
            local total = math.ceil(#data / 512)
            for part = 1, total do
                local chunk = data:sub((part-1)*512+1,part*512)
                local hex = {}
                for i = 1, #chunk do hex[i] = string.format('%02x',chunk:byte(i)) end
                ilhamaEmit({kind='sprite',id=id,part=part,total=total,hex=table.concat(hex)})
            end
            ilhamaSpriteSent[id] = true
            ilhamaSpriteCount = ilhamaSpriteCount + 1
        else
            ilhamaSpriteFailures[id] = (ilhamaSpriteFailures[id] or 0) + 1
        end
    end
end
local function ilhamaSnapshot()
    local player = g_game.getLocalPlayer()
    if not player then return end
    local p = player:getPosition()
    if not p or p.x == 65535 or p.z > 15 then return end
    local tiles = {}
    for dy = -4, 4 do
        for dx = -4, 4 do
            local x, y = p.x + dx, p.y + dy
            if x >= 0 and x < 65535 and y >= 0 and y < 65535 then
                local tile = g_map.getTile({x=x,y=y,z=p.z})
                if tile then
                    local stack = {}
                    for _, thing in ipairs(tile:getThings()) do
                        if thing:isCreature() then
                            local outfit = thing:getOutfit()
                            local appearance = {}
                            if type(outfit) == 'table' then
                                for k,v in pairs(outfit) do
                                    if type(k) == 'string' and type(v) == 'number' then
                                        appearance[k] = v
                                    end
                                end
                            end
                            stack[#stack+1] = {
                                kind='creature', id=thing:getId(),
                                outfit=appearance, direction=thing:getDirection(),
                                health=thing:getHealthPercent(),
                                self=thing:getId()==player:getId()
                            }
                        elseif thing:isItem() then
                            local item = {kind='item', id=thing:getId(),ground=thing:isGround()}
                            local ok, sprite = pcall(ilhamaStaticSprite, thing)
                            if ok and sprite then item.sprite = sprite end
                            stack[#stack+1] = item
                        end
                    end
                    if #stack > 0 then
                        tiles[#tiles+1] = {x=x,y=y,stack=stack}
                    end
                end
            end
        end
    end
    local world = {player={x=p.x,y=p.y,z=p.z,id=player:getId()},tiles=tiles}
    local encoded = json.encode(world)
    if encoded ~= ilhamaLastWorld then
        ilhamaLastWorld = encoded
        ilhamaSequence = ilhamaSequence + 1
        ilhamaEmit({kind='world',seq=ilhamaSequence,world=world})
    end
    ilhamaExportSprites()
end
local function ilhamaStartWorld()
    ilhamaGeneration = ilhamaGeneration + 1
    local generation = ilhamaGeneration
    ilhamaLastWorld = nil
    ilhamaSpriteSent = {}
    ilhamaSpriteFailures = {}
    ilhamaSpriteQueue = {}
    ilhamaSpriteCount = 0
    ilhamaEmit({kind='online'})
    local function tick()
        if generation ~= ilhamaGeneration or not g_game.isOnline() then return end
        local ok, err = pcall(ilhamaSnapshot)
        if not ok then
            ilhamaEmit({kind='error',message=tostring(err):sub(1,200)})
            return
        end
        scheduleEvent(tick, 250)
    end
    scheduleEvent(tick, 500)
end
local function ilhamaStopWorld()
    ilhamaGeneration = ilhamaGeneration + 1
    ilhamaLastWorld = nil
    ilhamaEmit({kind='offline'})
end
`;
  const integer = (v,min,max) => Number.isInteger(v) && v>=min && v<=max;
  function validWorld(w) {
    const p=w?.player;
    return !!p && integer(p.x,0,65534) && integer(p.y,0,65534) &&
      integer(p.z,0,15) && integer(p.id,1,4294967295) &&
      Array.isArray(w.tiles) && w.tiles.length<=81 &&
      w.tiles.every(t=>integer(t.x,0,65534)&&integer(t.y,0,65534)&&
        Math.abs(t.x-p.x)<=4&&Math.abs(t.y-p.y)<=4&&Array.isArray(t.stack)&&
        t.stack.length>0&&t.stack.length<=512&&
        t.stack.every(s=>integer(s.id,1,4294967295)&&
          ((s.kind==="item"&&(s.sprite===undefined||integer(s.sprite,1,4294967295))&&
            (s.ground===undefined||typeof s.ground==="boolean"))||(s.kind==="creature"&&typeof s.self==="boolean"&&
            integer(s.direction,0,8)&&integer(s.health,0,255)&&
            s.outfit&&typeof s.outfit==="object"))));
  }
  function parse(line) {
    if(typeof line!=="string"||line.length>1000000)return null;
    const i=line.indexOf(prefix);
    if(i<0)return null;
    try{
      const m=JSON.parse(line.slice(i+prefix.length));
      if(m.kind==="online"||m.kind==="offline")return m;
      if(m.kind==="error"&&typeof m.message==="string")return m;
      if(m.kind==="sprite"&&integer(m.id,1,4294967295)&&integer(m.total,1,128)&&
        integer(m.part,1,m.total)&&typeof m.hex==="string"&&m.hex.length>0&&
        m.hex.length<=1024&&m.hex.length%2===0&&/^[a-f0-9]+$/.test(m.hex))return m;
      if(m.kind==="world"&&integer(m.seq,1,Number.MAX_SAFE_INTEGER)&&validWorld(m.world))return m;
    }catch{}
    return null;
  }
  function patch(source) {
    if(source.includes(marker))return source;
    const a="function onGameStart()",b="function onGameEnd()";
    if(source.split(a).length!==2||source.split(b).length!==2)
      throw Error("Native bridge: incompatible OTClient interface");
    return lua+"\n"+source.replace(a,a+"\n    ilhamaStartWorld()")
      .replace(b,b+"\n    ilhamaStopWorld()");
  }
  function createSpriteAssembler() {
    const pending=new Map(),finished=new Set();
    return {
      reset(){pending.clear();finished.clear();},
      push(m){
        if(m.kind!=="sprite"||finished.has(m.id))return null;
        if(!pending.has(m.id)){
          if(pending.size+finished.size>=256)return null;
          pending.set(m.id,{total:m.total,parts:new Map()});
        }
        const entry=pending.get(m.id);
        if(entry.total!==m.total)return null;
        entry.parts.set(m.part,m.hex);
        if(entry.parts.size!==entry.total)return null;
        let hex="";
        for(let i=1;i<=entry.total;i++){if(!entry.parts.has(i))return null;hex+=entry.parts.get(i);}
        pending.delete(m.id);finished.add(m.id);
        if(hex.length<48||hex.length>131072||!hex.startsWith("89504e470d0a1a0a"))return null;
        const bytes=Uint8Array.from(hex.match(/../g),h=>parseInt(h,16));
        const view=new DataView(bytes.buffer);
        const width=view.getUint32(16),height=view.getUint32(20);
        if(width<1||height<1||width>384||height>384)return null;
        return {id:m.id,bytes};
      }
    };
  }
  function makeView(doc) {
    const button=doc.createElement("button");
    button.type="button";button.textContent="Mundo nativo";
    button.style.cssText="position:fixed;bottom:8px;right:8px;z-index:30;padding:10px;background:#1b2528;color:white;border:1px solid #82969c;border-radius:6px";
    const panel=doc.createElement("section");
    panel.hidden=true;
    panel.style.cssText="position:fixed;inset:8px 8px 56px;z-index:29;background:#12191f;color:#f0f4f6;padding:12px;overflow:auto;font:14px system-ui;box-sizing:border-box";
    const title=doc.createElement("h2");title.textContent="Mapa de diagnóstico — estado nativo";
    const status=doc.createElement("p");status.textContent="Entre no jogo pelo cliente nativo.";
    const hint=doc.createElement("p");hint.textContent="Prévia parcial: sprites estáticas exportadas pelo OTClient. Objetos ainda não suportados ficam marcados por ID; criaturas são marcadores, não outfits finais.";
    const canvas=doc.createElement("canvas");canvas.width=540;canvas.height=540;
    canvas.style.cssText="display:block;width:min(100%,540px);height:auto;image-rendering:pixelated";
    panel.append(title,status,hint,canvas);doc.body.append(panel,button);
    button.addEventListener("click",()=>{panel.hidden=!panel.hidden;button.textContent=panel.hidden?"Mundo nativo":"Fechar diagnóstico";});
    const ctx=canvas.getContext("2d");
    let latest=0,current=null,generation=0;
    const assembler=createSpriteAssembler(),images=new Map();
    function clear(){if(ctx)ctx.clearRect(0,0,540,540);}
    function reset(){generation++;latest=0;current=null;assembler.reset();images.clear();clear();}
    function render(){
      if(!current)return;
      const {player:p,tiles}=current;
      const creatures=tiles.reduce((n,t)=>n+t.stack.filter(s=>s.kind==="creature").length,0);
      status.textContent="Posição "+p.x+", "+p.y+", piso "+p.z+" · "+tiles.length+"/81 tiles · "+creatures+" criaturas · "+images.size+" sprites nativas · atualização "+latest;
      if(!ctx)return;
      clear();ctx.fillStyle="#202a32";ctx.fillRect(0,0,540,540);
      for(const t of tiles){
        const x=(t.x-p.x+4)*60,y=(t.y-p.y+4)*60;
        const items=t.stack.filter(s=>s.kind==="item"),entities=t.stack.filter(s=>s.kind==="creature");
        ctx.fillStyle="#40515c";ctx.fillRect(x+1,y+1,58,58);
        ctx.imageSmoothingEnabled=false;
        for(const item of items){
          const sprite=images.get(item.sprite);
          if(sprite&&sprite.width===32&&sprite.height===32)
            ctx.drawImage(sprite,x,y,60,60);
        }
        const missing=items.filter(item=>{
          const sprite=images.get(item.sprite);
          return !sprite||sprite.width!==32||sprite.height!==32;
        });
        ctx.fillStyle="#eef2f4";ctx.font="11px monospace";
        ctx.fillText(missing.slice(0,2).map(s=>s.id).join(","),x+4,y+15,52);
        for(const e of entities){
          ctx.fillStyle=e.self?"#79cf9a":"#e2b86f";ctx.beginPath();ctx.arc(x+30,y+34,9,0,Math.PI*2);ctx.fill();
        }
      }
    }
    return m=>{
      if(m.kind==="online"){reset();status.textContent="Conectado; aguardando dados reais do mapa.";return;}
      if(m.kind==="offline"){reset();status.textContent="Desconectado.";return;}
      if(m.kind==="error"){status.textContent="Falha na leitura nativa: "+m.message;return;}
      if(m.kind==="sprite"){
        const asset=assembler.push(m);
        if(!asset)return;
        const token=generation;
        const url=URL.createObjectURL(new Blob([asset.bytes],{type:"image/png"}));
        const img=new Image();
        img.onload=()=>{URL.revokeObjectURL(url);if(token===generation){images.set(asset.id,img);render();}};
        img.onerror=()=>URL.revokeObjectURL(url);
        img.src=url;
        return;
      }
      if(m.seq<=latest)return;
      latest=m.seq;current=m.world;render();
    };
  }
  let attached=false;
  function install(fs) {
    const source=fs.readFile(path,{encoding:"utf8"});
    fs.writeFile(path,patch(source));
    if(attached)return;
    attached=true;
    const receive=makeView(host.document);
    for(const name of ["log","info","warn","error"]){
      const original=host.console[name].bind(host.console);
      host.console[name]=(...args)=>{
        try{const m=parse(args.map(String).join(" "));if(m){receive(m);return;}}catch{}
        original(...args);
      };
    }
  }
  const api={install,patch,parse,validWorld,createSpriteAssembler,lua};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else host.IlhamaNativeWorld=api;
})(globalThis);
