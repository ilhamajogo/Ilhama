"use strict";

function applyIlhamaMobileLayout(fs){
  const tutorial="/modules/game_tutorial/controller/tutorial_controller.lua";
  const iface="/modules/game_interface/gameinterface.lua";
  const marker="-- ILHAMA_WEB_LAYOUT_V1";
  const replaceOnce=(text,anchor,addition)=>{
    if(text.split(anchor).length!==2)throw Error("Interface mobile incompatível com o cliente.");
    return text.replace(anchor,()=>anchor+"\n"+addition);
  };
  let a=fs.readFile(tutorial,{encoding:"utf8"}), b=fs.readFile(iface,{encoding:"utf8"});
  if(a.includes(marker)&&b.includes(marker))return;
  if(a.includes(marker)||b.includes(marker))throw Error("Atualização de interface incompleta.");
  a=replaceOnce(a,"function TutorialController:show()",`    -- ILHAMA_WEB_LAYOUT_V1
    if self.ilhamaCompact then
        self.ilhamaCompact:raise()
        self.ilhamaCompact:focus()
        return
    end
    local root = g_ui.getRootWidget()
    local width = math.min(420, root:getWidth() - 16)
    local row = math.max(25, math.min(38, math.floor((root:getHeight() - 112) / 6)))
    local window = g_ui.createWidget('MainWindow', root)
    self.ilhamaCompact = window
    window:setText('Escolha sua vocação')
    window:setWidth(width)
    window:setHeight(70 + (#self.vocations + 1) * (row + 4))
    local confirm = g_ui.createWidget('Button', window)
    confirm:setText('Selecione uma vocação')
    confirm:setEnabled(false)
    confirm:setHeight(row)
    confirm:addAnchor(AnchorLeft, 'parent', AnchorLeft)
    confirm:addAnchor(AnchorRight, 'parent', AnchorRight)
    confirm:addAnchor(AnchorBottom, 'parent', AnchorBottom)
    confirm.onClick = function()
        if self.selectedVocation then self:confirmVocation() end
    end
    for i, vocation in ipairs(self.vocations) do
        local choice = vocation
        local button = g_ui.createWidget('Button', window)
        button:setText(choice.name)
        button:setHeight(row)
        button:addAnchor(AnchorLeft, 'parent', AnchorLeft)
        button:addAnchor(AnchorRight, 'parent', AnchorRight)
        button:addAnchor(AnchorTop, 'parent', AnchorTop)
        button:setMarginTop((i - 1) * (row + 4))
        button.onClick = function()
            self.selectedVocation = choice
            confirm:setText('Confirmar ' .. choice.name)
            confirm:setEnabled(true)
        end
    end
    window:raise()
    window:focus()
    do return end`);
  a=replaceOnce(a,"function TutorialController:hide()",`    if self.ilhamaCompact then
        self.ilhamaCompact:destroy()
        self.ilhamaCompact = nil
    end`);
  b=replaceOnce(b,"function onGameStart()",`    -- ILHAMA_WEB_LAYOUT_V1
    print('[ILHAMA-M4] login:ok')
    scheduleEvent(function()
        if not g_game.isOnline() then return end
        local function step(name, callback)
            local ok, err = pcall(callback)
            print('[ILHAMA-M4] ' .. name .. ':' .. (ok and 'ok' or 'erro'))
            if not ok then print('[Ilhama layout] ' .. tostring(err)) end
            return ok
        end
        -- Do not let a saved desktop option or a missing optional module
        -- prevent the core map and menu from being laid out.
        step('expandir', function()
            -- Mode 2 reopens desktop panels and queues extended-view callbacks.
            setupViewMode(1)
        end)
        step('mapa', function()
            gameRootPanel:breakAnchors()
            gameRootPanel:fill('parent')
            gameMapPanel:breakAnchors()
            gameMapPanel:fill('parent')
            gameMapPanel:setMarginTop(0)
            gameMapPanel:setMarginBottom(0)
            gameMapPanel:setOn(true)
            gameMapPanel:show()
            gameMapPanel:lower()
            gameMapPanel:setKeepAspectRatio(false)
            gameMapPanel:setLimitVisibleRange(true)
            gameMapPanel:setZoom(11)
            gameMapPanel:followCreature(g_game.getLocalPlayer())
        end)
        step('graficos', function()
            gameMapPanel:setDrawLights(false)
            gameMapPanel:setAntiAliasingMode(0)
        end)
        step('paineis', function()
            gameLeftPanel:hide()
            gameLeftExtraPanel:hide()
            gameRightExtraPanel:hide()
            gameRightPanel:hide()
            gameMainRightPanel:hide()
            gameBottomPanel:hide()
            local root = gameRootPanel
            local hiddenIds = {'bottomSplitter', 'gameBottomStatsBarPanel',
                'gameBottomCooldownPanel', 'gameLeftActionPanel', 'gameRightActionPanel',
                'lockLeftPanel', 'lockRightPanel', 'lockPanel', 'leftIncreaseSidePanels',
                'leftDecreaseSidePanels', 'rightIncreaseSidePanels', 'rightDecreaseSidePanels',
                'gameSelectLeftColumn', 'gameSelectRightColumn',
                'gameSelectLeftExtraColumn', 'gameSelectRightExtraColumn'}
            for _, id in ipairs(hiddenIds) do
                local widget = root:getChildById(id)
                if widget then widget:hide() end
            end
            gameTopPanel:breakAnchors()
            gameTopPanel:addAnchor(AnchorLeft, 'parent', AnchorLeft)
            gameTopPanel:addAnchor(AnchorRight, 'parent', AnchorRight)
            gameTopPanel:addAnchor(AnchorTop, 'parent', AnchorTop)
            gameTopPanel:raise()
            gameBottomActionPanel:raise()
        end)
        step('menu', function()
        local previous = gameRootPanel:getChildById('ilhamaMobileBar')
        if previous then previous:destroy() end
        local bar = g_ui.createWidget('Panel', gameRootPanel)
        bar:setId('ilhamaMobileBar')
        bar:setHeight(54)
        bar:setBackgroundColor('#171b25ee')
        bar:addAnchor(AnchorLeft, 'parent', AnchorLeft)
        bar:addAnchor(AnchorRight, 'parent', AnchorRight)
        bar:addAnchor(AnchorBottom, 'parent', AnchorBottom)
        local function fitBar()
            local width = math.floor(bar:getWidth() / 4)
            for _, button in ipairs(bar:getChildren()) do
                button:setWidth(width)
            end
        end
        bar.onGeometryChange = fitBar
        local active = nil
        local function closeDrawer()
            gameRightPanel:hide()
            gameMainRightPanel:hide()
            gameBottomPanel:hide()
            active = nil
        end
        local function openDrawer(which)
            if active == which then closeDrawer() return end
            closeDrawer()
            active = which
            if which == 'chat' then
                gameBottomPanel:breakAnchors()
                gameBottomPanel:addAnchor(AnchorLeft, 'parent', AnchorLeft)
                gameBottomPanel:addAnchor(AnchorRight, 'parent', AnchorRight)
                gameBottomPanel:addAnchor(AnchorBottom, 'ilhamaMobileBar', AnchorTop)
                gameBottomPanel:setHeight(150)
                gameBottomPanel:show()
                gameBottomPanel:raise()
            elseif which == 'inventory' or which == 'battle' or which == 'vip' or which == 'skills' then
                -- Anchor drawers to the viewport, not the desktop splitter.
                local width = math.min(260, math.floor(gameRootPanel:getWidth() * 0.78))
                gameRightPanel:breakAnchors()
                gameRightPanel:addAnchor(AnchorRight, 'parent', AnchorRight)
                gameRightPanel:addAnchor(AnchorTop, 'gameTopPanel', AnchorBottom)
                gameRightPanel:addAnchor(AnchorBottom, 'ilhamaMobileBar', AnchorTop)
                gameRightPanel:setWidth(width)
                if which == 'inventory' then
                    gameMainRightPanel:breakAnchors()
                    gameMainRightPanel:addAnchor(AnchorRight, 'parent', AnchorRight)
                    gameMainRightPanel:addAnchor(AnchorTop, 'gameTopPanel', AnchorBottom)
                    gameMainRightPanel:setWidth(width)
                    gameMainRightPanel:setHeight(math.min(240, math.floor(gameRootPanel:getHeight() * 0.55)))
                    gameMainRightPanel:show()
                    gameMainRightPanel:raise()
                else
                    gameRightPanel:show()
                    gameRightPanel:raise()
                end
                local module = modules[({inventory='game_inventory',battle='game_battle',vip='game_viplist',skills='game_skills'})[which]]
                if module and module.ilhamaShowWindow then module.ilhamaShowWindow() end
            end
            bar:raise()
        end
        local function addButton(label, callback)
            local button = g_ui.createWidget('Button', bar)
            button:setText(label)
            button:setHeight(46)
            button:addAnchor(AnchorTop, 'parent', AnchorTop)
            button:setMarginTop(4)
            if #bar:getChildren() == 1 then
                button:addAnchor(AnchorLeft, 'parent', AnchorLeft)
            else
                button:addAnchor(AnchorLeft, 'prev', AnchorRight)
            end
            button.onClick = callback
        end
        addButton('Inventário', function() openDrawer('inventory') end)
        addButton('Monstros', function() openDrawer('battle') end)
        addButton('Chat', function() openDrawer('chat') end)
        addButton('Mais', function()
            if ilhamaMoreWindow then
                ilhamaMoreWindow:destroy()
                ilhamaMoreWindow = nil
                return
            end
            local window = g_ui.createWidget('MainWindow', gameRootPanel)
            ilhamaMoreWindow = window
            window:setText('Menu Ilhama')
            window:setWidth(math.min(300, gameRootPanel:getWidth() - 16))
            window:setHeight(232)
            local entries = {
                {'Amigos', function() openDrawer('vip') end},
                {'Skills', function() openDrawer('skills') end},
                {'Loja', function() modules.game_store.toggle() end},
                {'Missões', function() modules.game_questlog.toggle() end},
                {'Fechar menus', closeDrawer}
            }
            for i, entry in ipairs(entries) do
                local action = entry[2]
                local button = g_ui.createWidget('Button', window)
                button:setText(entry[1])
                button:setHeight(30)
                button:addAnchor(AnchorLeft, 'parent', AnchorLeft)
                button:addAnchor(AnchorRight, 'parent', AnchorRight)
                button:addAnchor(AnchorTop, 'parent', AnchorTop)
                button:setMarginTop((i - 1) * 34)
                button.onClick = function()
                    window:destroy()
                    ilhamaMoreWindow = nil
                    action()
                end
            end
            window:raise()
        end)
        fitBar()
        gameBottomActionPanel:breakAnchors()
        gameBottomActionPanel:setMarginRight(0)
        gameBottomActionPanel:addAnchor(AnchorLeft, 'parent', AnchorLeft)
        gameBottomActionPanel:addAnchor(AnchorRight, 'parent', AnchorRight)
        gameBottomActionPanel:addAnchor(AnchorBottom, 'ilhamaMobileBar', AnchorTop)
        gameBottomActionPanel:raise()
        bar:raise()
        end)
        scheduleEvent(function()
            if not g_game.isOnline() then return end
            -- Refresh the viewport after the native layout has settled.
            step('viewport', function()
                gameMapPanel:breakAnchors()
                gameMapPanel:fill('parent')
                gameMapPanel:setKeepAspectRatio(false)
                gameMapPanel:setZoom(11)
                gameMapPanel:followCreature(g_game.getLocalPlayer())
                if gameMapPanel:getWidth() < gameRootPanel:getWidth() - 4 then
                    error('Map viewport is narrower than game root')
                end
            end)
            step('tiles', function()
                local player = g_game.getLocalPlayer()
                local tile = player and g_map.getTile(player:getPosition())
                if not tile or #tile:getThings() == 0 then error('No local map tile') end
            end)
        end, 2000)
    end, 500)`);
  b=replaceOnce(b,"function onGameEnd()",`    if ilhamaMoreWindow then
        ilhamaMoreWindow:destroy()
        ilhamaMoreWindow = nil
    end
    local bar = gameRootPanel:getChildById('ilhamaMobileBar')
    if bar then bar:destroy() end`);
  const windows=[
    {path:"/modules/game_inventory/inventory.lua",code:"function ilhamaShowWindow()\n    if iconTopMenu and not iconTopMenu:isOn() then toggle() end\n    inventoryController.ui:show()\nend"},
    {path:"/modules/game_battle/battle.lua",code:"function ilhamaShowWindow()\n    if battleButton and not battleButton:isOn() then toggle() end\nend"},
    {path:"/modules/game_viplist/viplist.lua",code:"function ilhamaShowWindow()\n    if vipButton and not vipButton:isOn() then toggle() end\nend"},
    {path:"/modules/game_skills/skills.lua",code:"function ilhamaShowWindow()\n    if skillsButton and not skillsButton:isOn() then toggle() end\nend"}
  ].map(w=>({path:w.path,source:fs.readFile(w.path,{encoding:"utf8"})+"\n"+w.code+"\n"}));
  for(const w of windows)fs.writeFile(w.path,w.source);
  fs.writeFile(tutorial,a);
  fs.writeFile(iface,b);
  console.info("Ilhama mobile layout applied");
}


// Keep the asynchronous native login object alive and surface bounded, sanitized progress.
function installVorvikLogin(fs){
  if(location.origin!=="https://vorvik.duckdns.org"||!location.pathname.startsWith("/client/"))return;
  const file="/modules/client_entergame/entergame.lua";
  let lua=fs.readFile(file,{encoding:"utf8"});
  if(lua.includes("-- VORVIK_LOGIN_WEB_V2"))return;
  const changes=[["function EnterGame.tryHttpLogin(clientVersion, httpLogin)","-- VORVIK_LOGIN_WEB_V2\nlocal vorvikPendingHttp = nil\nlocal vorvikRequestSerial = 0\nlocal vorvikTimedOut = false\nfunction EnterGame.tryHttpLogin(clientVersion, httpLogin)\n    if vorvikPendingHttp then\n        local message = vorvikTimedOut and 'A conexão anterior expirou. Reabra o jogo para tentar novamente.' or 'Já existe uma conexão em andamento.'\n        local box = displayErrorBox('VorviK', message)\n        connect(box, {onOk = EnterGame.show})\n        return\n    end\n    G.host = 'https://vorvik.duckdns.org/login'\n    G.port = 443"],["    math.randomseed(os.time())\n    G.requestId = math.random(1)\n\n    local http = LoginHttp.create()\n    http:httpLogin(host, path, G.port, G.account, G.password, G.requestId, httpLogin, G.authenticatorToken)","    vorvikRequestSerial = vorvikRequestSerial + 1\n    G.requestId = vorvikRequestSerial\n    local requestId = G.requestId\n    local http = LoginHttp.create()\n    vorvikPendingHttp = http\n    vorvikTimedOut = false\n    print('[VORVIK-LOGIN] request')\n    local ok = pcall(function()\n        http:httpLogin(host, path, G.port, G.account, G.password, requestId, false, G.authenticatorToken)\n    end)\n    if not ok then\n        vorvikPendingHttp = nil\n        EnterGame.loginFailed(requestId, 'Não foi possível iniciar a conexão.', -1)\n        return\n    end\n    scheduleEvent(function()\n        if vorvikPendingHttp == http then\n            vorvikTimedOut = true\n            print('[VORVIK-LOGIN] timeout')\n            if G.requestId == requestId then\n                G.requestId = 0\n                if loadBox then loadBox:destroy(); loadBox = nil end\n                local box = displayErrorBox('VorviK', 'A conexão demorou demais. Reabra o jogo e tente novamente.')\n                connect(box, {onOk = EnterGame.show})\n            end\n        end\n    end, 20000)"],["    local premiumUntil = tonumber(session.premiumuntil)","    local premiumUntil = tonumber(session.premiumuntil) or 0"],["function EnterGame.loginFailed(requestId, msg, result)","local vorvikNativeLoginSuccess = EnterGame.loginSuccess\nfunction EnterGame.loginSuccess(requestId, jsonSession, jsonWorlds, jsonCharacters)\n    if requestId == vorvikRequestSerial then\n        vorvikPendingHttp = nil\n        vorvikTimedOut = false\n    end\n    if G.requestId ~= requestId then return end\n    print('[VORVIK-LOGIN] response')\n    local ok = pcall(vorvikNativeLoginSuccess, requestId, jsonSession, jsonWorlds, jsonCharacters)\n    if ok then\n        print('[VORVIK-LOGIN] characters')\n    else\n        print('[VORVIK-LOGIN] client-error')\n        if loadBox then loadBox:destroy(); loadBox = nil end\n        EnterGame.loginFailed(requestId, 'Não foi possível abrir a lista de personagens.', -1)\n    end\nend\n\nfunction EnterGame.loginFailed(requestId, msg, result)\n    if requestId == vorvikRequestSerial then\n        vorvikPendingHttp = nil\n        vorvikTimedOut = false\n    end\n    print('[VORVIK-LOGIN] failed')"]];
  for(const [from,to] of changes){
    if(lua.split(from).length!==2)throw Error("Versão do cliente incompatível com o ajuste de login.");
    lua=lua.replace(from,()=>to);
  }
  fs.writeFile(file,lua);
}


function installVorvikResponsive(fs){
  if(location.origin!=="https://vorvik.duckdns.org"||!location.pathname.startsWith("/client/"))return;
  if(!matchMedia("(pointer: coarse)").matches && navigator.maxTouchPoints<1 && innerWidth>=780)return;
  const rules=[{"path":"/init.lua","changes":[["g_configs.loadSettings('/config.otml')","g_configs.loadSettings('/config.otml')\n-- Default to Portuguese on a new VorviK browser profile; retain an existing choice.\nif g_settings.get('locale', 'false') == 'false' then g_settings.set('locale', 'pt') end"],["\nloadModules()\n","\nloadModules()\n\n-- VORVIK_RESPONSIVE_V1\n-- The web canvas uses CSS pixel dimensions; native input uses the same HUD density.\n_G.VorvikOutfitOpen = false\nfunction _G.VorvikFitNativeUI()\n    local width, height = g_window.getWidth(), g_window.getHeight()\n    if width < 1 or height < 1 then return end\n    local dialog = not g_game.isOnline() or _G.VorvikOutfitOpen\n    local desiredWidth = dialog and 780 or 430\n    local desiredHeight = dialog and 610 or 300\n    local scale = math.min(1, width / desiredWidth, height / desiredHeight)\n    scale = math.max(0.25, math.floor(scale * 100) / 100)\n    if math.abs(g_window.getDisplayDensity() - scale) > 0.005 then\n        g_app.setHUDScale(scale)\n        print('[VORVIK-SCALE] ' .. tostring(width) .. 'x' .. tostring(height) .. ' / ' .. tostring(scale))\n    end\nend\nlocal function vorvikFitTick()\n    local ok = pcall(_G.VorvikFitNativeUI)\n    if not ok then\n        print('[VORVIK-SCALE] unavailable')\n        return\n    end\n    scheduleEvent(vorvikFitTick, 650)\nend\nvorvikFitTick()\n"]]},{"path":"/modules/game_outfit/outfit.lua","changes":[["    window = g_ui.displayUI(\"outfitwindow\")","    _G.VorvikOutfitOpen = true\n    if _G.VorvikFitNativeUI then pcall(_G.VorvikFitNativeUI) end\n    window = g_ui.displayUI(\"outfitwindow\")"],["function destroy()\n","function destroy()\n    _G.VorvikOutfitOpen = false\n"]]}];
  const prepared=rules.map(rule=>{
    let lua=fs.readFile(rule.path,{encoding:"utf8"});
    if(rule.path==="/init.lua"&&lua.includes("-- VORVIK_RESPONSIVE_V1"))return null;
    if(rule.path!=="/init.lua"&&lua.includes("_G.VorvikOutfitOpen = true"))return null;
    for(const [from,to] of rule.changes){
      if(lua.split(from).length!==2)throw Error("Native responsive source mismatch: "+rule.path);
      lua=lua.replace(from,()=>to);
    }
    return {path:rule.path,lua};
  });
  if(prepared.some(Boolean)&&!prepared.every(Boolean))throw Error("Incomplete responsive patch");
  for(const entry of prepared)if(entry)fs.writeFile(entry.path,entry.lua);
}

document.addEventListener("DOMContentLoaded",()=>{
  const start=document.getElementById("start");
  if(!start)return;
  document.title="VorviK";
  const canvas=document.getElementById("canvas");
  if(canvas)Object.assign(canvas.style,{width:"100%",height:"100%",maxWidth:"100vw",maxHeight:"100dvh",touchAction:"none"});
  start.textContent="Iniciar VorviK";
  start.style.cssText="padding:14px 28px;border:1px solid #b49b65;border-radius:9px;background:#c6a467;color:#17202b;font:bold 20px system-ui";
  let busy=false,loaded=false;
  const note=document.createElement("p");
  note.setAttribute("role","status");
  note.style.cssText="position:fixed;bottom:16px;left:12px;right:12px;z-index:10;color:white;background:#191919;padding:12px;font:14px sans-serif";
  note.textContent=location.pathname.startsWith("/preview/")?"Ilhama — prévia técnica, sem acesso ao jogo. Não informe dados de login.":"VorviK — preparando recursos gráficos.";
  document.body.append(note);
  if(location.origin==="https://vorvik.duckdns.org"&&location.pathname.startsWith("/client/")){
    const loginStatus=document.createElement("div");
    loginStatus.setAttribute("role","status");
    loginStatus.style.cssText="display:none;position:fixed;bottom:8px;left:8px;right:8px;z-index:20;pointer-events:none;padding:8px;color:#fff;background:#17202be8;border-radius:6px;font:12px system-ui;text-align:center";
    document.body.append(loginStatus);
    const messages={request:"VorviK: conectando ao login…",response:"VorviK: resposta recebida.",characters:"VorviK: personagens carregados.",timeout:"VorviK: conexão expirou. Reabra o jogo.",failed:"VorviK: login não concluído.", "client-error":"VorviK: erro ao apresentar personagens."};
    let hideStatus;
    for(const name of ["log","info","warn","error"]){
      const original=console[name].bind(console);
      console[name]=(...args)=>{
        original(...args);
        const match=args.map(String).join(" ").match(/\[VORVIK-LOGIN\] (request|response|characters|timeout|failed|client-error)\b/);
        if(!match)return;
        clearTimeout(hideStatus);
        loginStatus.textContent=messages[match[1]];
        loginStatus.style.display="block";
        if(match[1]==="characters")hideStatus=setTimeout(()=>loginStatus.style.display="none",3000);
      };
    }
  }
  const mobile = matchMedia("(pointer: coarse)").matches || (navigator.maxTouchPoints > 0 && innerWidth < 1100);
  if(mobile){
    // Local diagnostics only. No account details or runtime logs are uploaded.
    const indicator=document.createElement("div");
    indicator.style.cssText="display:none;position:fixed;top:4px;left:4px;z-index:13;max-width:82vw;background:#171b25d9;color:#fff;padding:4px 6px;font:10px sans-serif;pointer-events:none";
    indicator.textContent="VorviK Web";
    document.body.append(indicator);
    const stages=new Map();
    const report=(args)=>{
      const m=args.map(String).join(" ").match(/\[ILHAMA-M4\] (login|expandir|mapa|graficos|paineis|menu|viewport|tiles):(ok|erro)/);
      if(!m)return;
      stages.set(m[1],m[2]);
      indicator.textContent="M4 · "+Array.from(stages,([k,v])=>k+":"+v).join(" · ");
    };
    for(const name of ["log","info","warn","error"]){
      const originalLog=console[name].bind(console);
      console[name]=(...args)=>{originalLog(...args);try{report(args);}catch{}};
    }
    document.getElementById("canvas")?.addEventListener("webglcontextlost",()=>{
      indicator.textContent="Ilhama Web · contexto WebGL perdido";
    });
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
        // Portrait is the primary layout; respect the player\u0027s chosen orientation.
      }catch{}
      if(note.isConnected)note.textContent="VorviK — layout vertical ou horizontal."
    });
    start.addEventListener("click",()=>{fit.textContent="⛶";fit.setAttribute("aria-label","Tela cheia / modo paisagem");fit.style.cssText="position:fixed;top:4px;right:4px;z-index:12;width:38px;height:38px;color:white;background:#252b24b8;border:1px solid #99896c;border-radius:6px;font:22px sans-serif";},{once:true,capture:true});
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
      // Decorative icons are optional; failure cannot block native login.
      try{
        const ui=await fetch("ilhama-ui-manifest.json",{credentials:"same-origin"});
        if(!ui.ok)throw Error("UI manifest unavailable");
        const art=await ui.json();
        if(art.version!==1||!Array.isArray(art.files)||art.files.length>32)throw Error("UI manifest invalid");
        fs.mkdirTree("/data/images/ilhama-ui");
        for(const file of art.files){
          if(!/^[a-z]+\.png$/.test(file.name)||!Number.isSafeInteger(file.bytes)||file.bytes<1||file.bytes>131072)throw Error("UI icon invalid");
          const response=await fetch("ilhama-ui/"+file.name,{credentials:"same-origin"});
          if(!response.ok)throw Error("UI icon unavailable");
          const data=await response.arrayBuffer();
          const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),v=>v.toString(16).padStart(2,"0")).join("");
          if(data.byteLength!==file.bytes||digest!==file.sha256)throw Error("UI icon integrity");
          fs.writeFile("/data/images/ilhama-ui/"+file.name,new Uint8Array(data));
        }
      }catch(error){console.warn("Ilhama UI icons:",String(error.message||error));}

      // Experimental branch: preserve the native login, protocol and input stack.
      // The new web renderer consumes native world state, not a simulated server.
      installVorvikLogin(fs);
      // A mismatch in this optional presentation patch must not prevent login.
      try{installVorvikResponsive(fs);globalThis.VorvikResponsivePatchStatus="injetado (execução ainda não confirmada)";}catch(error){globalThis.VorvikResponsivePatchStatus="falha de injeção";console.warn("VorviK responsive:",String(error.message||error));}
      globalThis.IlhamaNativeWorld.install(fs);
      loaded=true;note.remove();start.disabled=false;start.click();
    }catch(error){note.textContent=String(error.message||error);}
    finally{busy=false;start.disabled=false;}
  },true);
});
