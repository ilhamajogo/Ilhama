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
-- Native protobuf indexing: phase, z, y, x, layer (ThingType::getSpriteIndex).
local function ilhamaFrames(info, x, y, z, phase)
    local nx, ny, nz, layers = info:getNumPatternX(), info:getNumPatternY(), info:getNumPatternZ(), info:getLayers()
    if nx < 1 or ny < 1 or nz < 1 or layers < 1 or layers > 8
        or x < 0 or x >= nx or y < 0 or y >= ny or z < 0 or z >= nz
        or phase < 0 or phase >= info:getAnimationPhases() then return nil end
    local sprites = info:getSprites()
    local frames = {}
    for layer=0,layers-1 do
        local index = ((((phase*nz+z)*ny+y)*nx+x)*layers+layer)+1
        local id = sprites[index]
        if not id or id <= 0 then return nil end
        frames[#frames+1] = id
    end
    for _,id in ipairs(frames) do
        if not ilhamaSpriteSent[id] and (ilhamaSpriteFailures[id] or 0) < 3 then
            ilhamaSpriteQueue[id] = true
        end
    end
    return {frames=frames,dx=info:getDisplacementX(),dy=info:getDisplacementY()}
end
local function ilhamaStaticSprite(thing)
    local typeInfo = g_things.getThingType(thing:getId(), 0)
    if not typeInfo then return nil end
    -- New WASM exports the exact patterns and phase used by Item::draw.
    if thing.ilhamaItemPhase then
        return ilhamaFrames(typeInfo,thing:ilhamaPatternX(),thing:ilhamaPatternY(),thing:ilhamaPatternZ(),thing:ilhamaItemPhase())
    end
    if typeInfo:getAnimationPhases() ~= 1 then return nil end
    local nx, ny, nz = typeInfo:getNumPatternX(), typeInfo:getNumPatternY(), typeInfo:getNumPatternZ()
    if nx < 1 or ny < 1 or nz < 1 then return nil end
    local x,y,z = 0,0,0
    if nx ~= 1 or ny ~= 1 or nz ~= 1 then
        -- Item::updatePatterns uses position modulo patterns for ordinary items.
        -- Stack, fluids and hangables are not supported until native variant data is exposed.
        if typeInfo:isStackable() or typeInfo:isHangable() or typeInfo:isSplash() or typeInfo:isFluidContainer() then return nil end
        local pos = thing:getPosition()
        x,y,z = pos.x % nx,pos.y % ny,pos.z % nz
    end
    return ilhamaFrames(typeInfo,x,y,z,0)
end
local function ilhamaDirection(thing, info)
    local x = thing:getDirection()
    if x == 4 or x == 5 then x = 1 elseif x == 6 or x == 7 then x = 3 end
    if x >= 0 and x <= 3 and info:getNumPatternX() == 1 then x = 0 end
    return x
end
local function ilhamaCreatureSprite(thing, outfit)
    -- The updated WASM exposes the real phase selected by Creature::internalDraw.
    -- The older bundle remains a stationary phase-0 diagnostic only.
    if not outfit.type or outfit.type <= 0 or (outfit.auxType or 0) > 0
        or (outfit.wings or 0) > 0 or (outfit.effects or 0) > 0
        or (outfit.aura or 0) > 0 or (outfit.familiar or 0) > 0 then return nil end
    local live = thing.ilhamaCreaturePhase ~= nil
    if not live and thing:isWalking() then return nil end
    local phase = live and thing:ilhamaCreaturePhase(false) or 0
    local info = g_things.getThingType(outfit.type,1)
    if not info or info:getLayers() < 1 or info:getLayers() > 2
        or info:getNumPatternY() < 1 or info:getNumPatternY() > 8
        or info:getNumPatternZ() < 1 or info:getAnimationPhases() < 1 then return nil end
    local parts = {}
    local x = live and thing:ilhamaPatternX() or ilhamaDirection(thing,info)
    local z, mountDx, mountDy = 0,0,0
    if (outfit.mount or 0) > 0 then
        local mount = g_things.getThingType(outfit.mount,1)
        if not mount or mount:getLayers() ~= 1 then return nil end
        local mountPhase = live and thing:ilhamaCreaturePhase(true) or 0
        local mountX = live and x or ilhamaDirection(thing,mount)
        local mountPart = ilhamaFrames(mount,mountX,0,0,mountPhase)
        if not mountPart then return nil end
        -- Creature::internalDraw subtracts the mount displacement before
        -- ThingType::draw applies its displacement; rider uses mounted z.
        mountDx,mountDy = mountPart.dx,mountPart.dy
        mountPart.dx,mountPart.dy = mountDx*2,mountDy*2
        parts[#parts+1] = mountPart
        z = live and thing:ilhamaPatternZ() or math.min(1,info:getNumPatternZ()-1)
    end
    local palette = nil
    if info:getLayers() == 2 then
        palette = {}
        for _,key in ipairs({'head','body','legs','feet'}) do
            local c = getOutfitColor(outfit[key] or 0)
            if type(c) ~= 'table' then return nil end
            palette[#palette+1] = {c.r,c.g,c.b}
        end
    end
    local addons = outfit.addons or 0
    for y=0,info:getNumPatternY()-1 do
        if y == 0 or math.floor(addons / 2^(y-1)) % 2 == 1 then
            local part = ilhamaFrames(info,x,y,z,phase)
            if not part then return nil end
            if (outfit.mount or 0) > 0 then
                part.dx,part.dy = mountDx,mountDy
            end
            if palette then part.palette = palette end
            parts[#parts+1] = part
        end
    end
    local offset = live and thing:ilhamaDrawOffset() or {x=0,y=0}
    return {parts=parts,pose=live and 'native-phase' or 'stationary-phase0',ox=offset.x,oy=offset.y}
end
-- Effects are taken from native tile collections; no hit/damage simulation.
local function ilhamaEffectSprite(effect)
    if not effect.ilhamaEffectFrame then return nil end
    local frame = effect:ilhamaEffectFrame()
    if #frame ~= 3 then return nil end
    local info = g_things.getThingType(effect:getId(),2)
    if not info or info:getAnimationPhases()<1 then return nil end
    return ilhamaFrames(info,frame[1],frame[2],0,frame[3]%info:getAnimationPhases())
end
local function ilhamaMissileSprite(missile)
    if not missile.ilhamaMissileOffset then return nil end
    local offset = missile:ilhamaMissileOffset()
    if #offset ~= 2 then return nil end
    local info = g_things.getThingType(missile:getId(),3)
    if not info then return nil end
    local visual = ilhamaFrames(info,missile:ilhamaPatternX(),missile:ilhamaPatternY(),0,0)
    if not visual then return nil end
    local pos = missile:getPosition()
    return {id=missile:getId(),x=pos.x,y=pos.y,ox=offset[1],oy=offset[2],visual=visual}
end
-- Read only numeric combat texts that the native client already displays.
local function ilhamaCombatText(text, p)
    if not text.ilhamaTextMotion then return nil end
    local pos = text:ilhamaTextPosition()
    if not pos or pos.z ~= p.z or math.abs(pos.x-p.x)>4 or math.abs(pos.y-p.y)>4 then return nil end
    local value = text:getText()
    if type(value)~='string' or #value>24 or not value:match('^[+-]?%d+$') then return nil end
    local color = text:getColor()
    local motion = text:ilhamaTextMotion()
    if type(color)~='table' or #motion~=3 then return nil end
    return {x=pos.x,y=pos.y,text=value,color={color.r,color.g,color.b},ox=motion[1],oy=motion[2],alpha=motion[3]}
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
    local seen = {}
    local function creatureSnapshot(thing)
        if seen[thing:getId()] then return nil end
        local pos = thing:getPosition()
        if pos.z ~= p.z or math.abs(pos.x-p.x)>4 or math.abs(pos.y-p.y)>4 then return nil end
        if thing.canBeSeen and not thing:canBeSeen() then return nil end
        seen[thing:getId()] = true
        local outfit = thing:getOutfit()
        local appearance = {}
        if type(outfit) == 'table' then
            for k,v in pairs(outfit) do
                if type(k) == 'string' and type(v) == 'number' then appearance[k] = v end
            end
        end
        local creature = {kind='creature',id=thing:getId(),outfit=appearance,
            direction=thing:getDirection(),health=thing:getHealthPercent(),
            self=thing:getId()==player:getId(),x=pos.x,y=pos.y}
        local ok, visual = pcall(ilhamaCreatureSprite,thing,appearance)
        if ok and visual then creature.visual = visual end
        return creature
    end
    for dy = -4, 4 do
        for dx = -4, 4 do
            local x, y = p.x + dx, p.y + dy
            if x >= 0 and x < 65535 and y >= 0 and y < 65535 then
                local tile = g_map.getTile({x=x,y=y,z=p.z})
                if tile then
                    local stack = {}
                    for _, thing in ipairs(tile:getThings()) do
                        if thing:isCreature() then
                            local creature = creatureSnapshot(thing)
                            if creature then stack[#stack+1] = creature end
                        elseif thing:isItem() then
                            local order = 'common'
                            if thing:isGround() or thing:isGroundBorder() then order='ground'
                            elseif thing:isOnBottom() then order='bottom'
                            elseif thing:isOnTop() then order='top' end
                            local item = {kind='item', id=thing:getId(),ground=thing:isGround(),order=order}
                            local ok, visual = pcall(ilhamaStaticSprite, thing)
                            if ok and visual then item.visual = visual end
                            stack[#stack+1] = item
                        end
                    end
                    if tile.ilhamaEffects then
                        for _,effect in ipairs(tile:ilhamaEffects()) do
                            local ok,visual = pcall(ilhamaEffectSprite,effect)
                            if ok and visual and #stack < 512 then
                                stack[#stack+1]={kind='effect',id=effect:getId(),visual=visual}
                            end
                        end
                    end
                    if #stack > 0 then
                        tiles[#tiles+1] = {x=x,y=y,stack=stack}
                    end
                end
            end
        end
    end
    -- The local player can be absent from a tile stack during pre-walk.
    if not seen[player:getId()] then
        local creature = creatureSnapshot(player)
        if creature then
            local center = nil
            for _,tile in ipairs(tiles) do if tile.x==p.x and tile.y==p.y then center=tile;break end end
            if not center then center={x=p.x,y=p.y,stack={}};tiles[#tiles+1]=center end
            center.stack[#center.stack+1]=creature
        end
    end
    local camera = player.ilhamaWalkOffset and player:ilhamaWalkOffset() or {x=0,y=0}
    local missiles = {}
    if g_map.ilhamaFloorMissiles then
        for _,missile in ipairs(g_map.ilhamaFloorMissiles(p.z)) do
            local ok,m = pcall(ilhamaMissileSprite,missile)
            if ok and m and math.abs(m.x+m.ox/32-p.x)<=6 and math.abs(m.y+m.oy/32-p.y)<=6 then
                missiles[#missiles+1]=m
                if #missiles>=128 then break end
            end
        end
    end
    local world = {player={x=p.x,y=p.y,z=p.z,id=player:getId(),ox=camera.x,oy=camera.y},tiles=tiles}
    if #missiles>0 then world.missiles=missiles end
    local texts = {}
    if g_map.ilhamaAnimatedTexts then
        for _,entry in ipairs(g_map.ilhamaAnimatedTexts()) do
            local ok,txt = pcall(ilhamaCombatText,entry,p)
            if ok and txt then
                texts[#texts+1]=txt
                if #texts>=128 then break end
            end
        end
    end
    if #texts>0 then world.texts=texts end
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
        scheduleEvent(tick, 100)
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
  function validPart(v) {
    return !!v && Array.isArray(v.frames) && v.frames.length>=1 &&
      v.frames.length<=8 && v.frames.every(id=>integer(id,1,4294967295)) &&
      integer(v.dx,-512,512)&&integer(v.dy,-512,512) &&
      (v.palette===undefined||(v.frames.length===2&&Array.isArray(v.palette)&&
        v.palette.length===4&&v.palette.every(c=>Array.isArray(c)&&c.length===3&&c.every(n=>integer(n,0,255)))));
  }
  function validVisual(v) {
    return v===undefined || validPart(v) ||
      (!!v && ["stationary-phase0","native-phase"].includes(v.pose)&&Array.isArray(v.parts)&&
        v.parts.length>=1&&v.parts.length<=9&&v.parts.every(validPart)&&
        (v.ox===undefined||integer(v.ox,-512,512))&&(v.oy===undefined||integer(v.oy,-512,512)));
  }
  // Native outfit masks: yellow=head, red=body, green=legs, blue=feet.
  // Exact opaque mask colors only, matching Image::overwriteMask.
  function tintPixels(base,mask,palette) {
    if(base.length!==mask.length||base.length%4!==0)throw Error("Incompatible mask dimensions");
    const result=new Uint8ClampedArray(base);
    for(let i=0;i<result.length;i+=4){
      if(mask[i+3]!==255||result[i+3]===0)continue;
      const r=mask[i],g=mask[i+1],b=mask[i+2];
      let c=-1;
      if(r===255&&g===255&&b===0)c=0;
      else if(r===255&&g===0&&b===0)c=1;
      else if(r===0&&g===255&&b===0)c=2;
      else if(r===0&&g===0&&b===255)c=3;
      if(c<0)continue;
      for(let k=0;k<3;k++)result[i+k]=Math.round(result[i+k]*palette[c][k]/255);
    }
    return result;
  }
  function orderedStack(stack) {
    const category=s=>s.kind==="creature"?"creature":s.kind==="effect"?"effect":s.order||(s.ground?"ground":"common");
    const group=k=>stack.filter(s=>category(s)===k);
    return [...group("ground"),...group("bottom"),...group("common").reverse(),...group("creature"),...group("effect"),...group("top")];
  }
  function spriteRect(x,y,width,height,dx=0,dy=0,cell=60) {
    const scale=cell/32;
    return [x+cell-(width+dx)*scale,y+cell-(height+dy)*scale,width*scale,height*scale];
  }
  function validWorld(w) {
    const p=w?.player;
    return !!p && integer(p.x,0,65534) && integer(p.y,0,65534) &&
      integer(p.z,0,15) && integer(p.id,1,4294967295) &&
      (p.ox===undefined||integer(p.ox,-512,512))&&(p.oy===undefined||integer(p.oy,-512,512)) &&
      (w.missiles===undefined||(Array.isArray(w.missiles)&&w.missiles.length<=128&&
        w.missiles.every(m=>integer(m.id,1,4294967295)&&integer(m.x,0,65534)&&integer(m.y,0,65534)&&
          Number.isFinite(m.ox)&&Number.isFinite(m.oy)&&Math.abs(m.ox)<=8192&&Math.abs(m.oy)<=8192&&
          Math.abs(m.x+m.ox/32-p.x)<=6&&Math.abs(m.y+m.oy/32-p.y)<=6&&validPart(m.visual)))) &&
      (w.texts===undefined||(Array.isArray(w.texts)&&w.texts.length<=128&&w.texts.every(t=>
        integer(t.x,0,65534)&&integer(t.y,0,65534)&&Math.abs(t.x-p.x)<=4&&Math.abs(t.y-p.y)<=4&&
        typeof t.text==="string"&&t.text.length<=24&&/^[+-]?\d+$/.test(t.text)&&
        Array.isArray(t.color)&&t.color.length===3&&t.color.every(c=>integer(c,0,255))&&
        Number.isFinite(t.ox)&&Math.abs(t.ox)<=512&&Number.isFinite(t.oy)&&Math.abs(t.oy)<=512&&
        Number.isFinite(t.alpha)&&t.alpha>=0&&t.alpha<=1))) &&
      Array.isArray(w.tiles) && w.tiles.length<=81 &&
      w.tiles.every(t=>integer(t.x,0,65534)&&integer(t.y,0,65534)&&
        Math.abs(t.x-p.x)<=4&&Math.abs(t.y-p.y)<=4&&Array.isArray(t.stack)&&
        t.stack.length>0&&t.stack.length<=512&&
        t.stack.every(s=>integer(s.id,1,4294967295)&&validVisual(s.visual)&&
          ((s.kind==="item"&&(s.sprite===undefined||integer(s.sprite,1,4294967295))&&
            (s.order===undefined||["ground","bottom","common","top"].includes(s.order))&&
            (s.ground===undefined||typeof s.ground==="boolean"))||(s.kind==="creature"&&typeof s.self==="boolean"&&
            integer(s.direction,0,8)&&integer(s.health,0,255)&&
            (s.x===undefined||integer(s.x,0,65534)&&Math.abs(s.x-p.x)<=4)&&
            (s.y===undefined||integer(s.y,0,65534)&&Math.abs(s.y-p.y)<=4)&&
            s.outfit&&typeof s.outfit==="object")||(s.kind==="effect"&&validPart(s.visual)))));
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
  const compactLua = String.raw`
-- ILHAMA_COMPACT_UI_V1
local ilhamaCompactActive = false
local ilhamaCompactWidgets = {}
local ilhamaDrawer = nil
local ilhamaSelectedWindow = nil
local ilhamaSavedVisibility = {}
local ilhamaLayoutPending = false
local ilhamaLastSize = nil
local ilhamaControlMargins = {}
local vorvikLastLayoutReport = nil
local function vorvikReportLayout(stage)
    local ok = pcall(function()
        local root=g_ui.getRootWidget()
        local function dimensions(w)
            if not w then return '0x0' end
            return tostring(w:getWidth())..'x'..tostring(w:getHeight())
        end
        local joystick=modules.game_joystick and modules.game_joystick.getPanel()
        local report=string.format('%s tela=%dx%d escala=%.2f raiz=%s jogo=%s topo=%s mapa=%s menu=%s joystick=%s margem=%d',
            stage,g_window.getWidth(),g_window.getHeight(),g_window.getDisplayDensity(),
            dimensions(root),dimensions(gameRootPanel),dimensions(ilhamaCompactWidgets.header),
            dimensions(gameMapPanel),dimensions(ilhamaCompactWidgets.menu),dimensions(joystick),
            joystick and joystick:getMarginBottom() or 0)
        if report~=vorvikLastLayoutReport then
            vorvikLastLayoutReport=report
            print('[VORVIK-LAYOUT-R3] '..report)
            g_resources.writeFileContents('vorvik-layout-r3.txt',report)
        end
    end)
    if not ok then print('[VORVIK-LAYOUT-R3] medicao-indisponivel') end
end

local function ilhamaHideDesktop()
    for _,id in ipairs({'gameLeftPanel','gameLeftExtraPanel','gameRightExtraPanel',
        'gameRightPanel','gameMainRightPanel','gameBottomPanel','bottomSplitter',
        'gameBottomStatsBarPanel','gameBottomCooldownPanel','gameLeftActionPanel',
        'gameRightActionPanel','gameTopPanel','lockLeftPanel','lockRightPanel',
        'lockPanel','leftIncreaseSidePanels','leftDecreaseSidePanels',
        'rightIncreaseSidePanels','rightDecreaseSidePanels','gameSelectLeftColumn',
        'gameSelectRightColumn','gameSelectLeftExtraColumn','gameSelectRightExtraColumn'}) do
        local w = gameRootPanel:getChildById(id)
        if w then
            if ilhamaSavedVisibility[w] == nil then ilhamaSavedVisibility[w] = w:isVisible() end
            if w ~= ilhamaDrawer then w:hide() end
        end
    end
    local top = modules.client_topmenu and modules.client_topmenu.getTopMenu()
    if top then
        if ilhamaSavedVisibility[top] == nil then ilhamaSavedVisibility[top] = top:isVisible() end
        top:hide()
    end
end

local function ilhamaButton(parent, caption, callback)
    local w = g_ui.createWidget('Button', parent)
    w:setText(caption)
    w.onClick = function()
        local ok, err = pcall(callback)
        if not ok then g_logger.warning('Ilhama menu: ' .. tostring(err)) end
    end
    return w
end

local function ilhamaIcon(parent,name,fallback)
    local icon=g_ui.createWidget('UIWidget',parent)
    icon:setPhantom(true)
    local file='/images/ilhama-ui/'..name..'.png'
    if not g_resources.fileExists(file) then file=fallback end
    if file then pcall(function() icon:setImageSource(file,false) end) end
    return icon
end
local function ilhamaCloseDrawer()
    if ilhamaDrawer then ilhamaDrawer:hide() end
    ilhamaDrawer, ilhamaSelectedWindow = nil, nil
end

local function ilhamaArrangeDrawer()
    if not ilhamaDrawer then return end
    local w,h = gameRootPanel:getWidth(),gameRootPanel:getHeight()
    local drawer = ilhamaDrawer
    drawer:breakAnchors()
    if drawer == gameBottomPanel then
        drawer:addAnchor(AnchorLeft,'parent',AnchorLeft)
        drawer:addAnchor(AnchorRight,'parent',AnchorRight)
        drawer:addAnchor(AnchorBottom,'ilhamaChatStrip',AnchorTop)
        drawer:setHeight(math.max(100,math.floor(h*0.40)))
    else
        drawer:addAnchor(AnchorRight,'parent',AnchorRight)
        drawer:addAnchor(AnchorTop,'ilhamaCompactHeader',AnchorBottom)
        drawer:setWidth(math.min(270,math.max(176,math.floor(w*0.55))))
        drawer:setHeight(math.max(100,math.floor(h*0.66)))
    end
    drawer:show()
    drawer:raise()
end

local function ilhamaOpenDrawer(which)
    local key = which == 'chat' and gameBottomPanel or
        (which == 'inventory' and gameMainRightPanel or gameRightPanel)
    if ilhamaDrawer == key and ilhamaSelectedWindow == which then ilhamaCloseDrawer(); return end
    ilhamaCloseDrawer()
    ilhamaDrawer, ilhamaSelectedWindow = key,which
    ilhamaArrangeDrawer()
    if which == 'chat' then return end
    local mod = modules[({inventory='game_inventory',battle='game_battle',vip='game_viplist',skills='game_skills'})[which]]
    if mod and mod.ilhamaCompactOpen then
        mod.ilhamaCompactOpen(key)
    end
end

-- Real character values and native outfit/item widgets.
local ilhamaVocations = {[0]='Sem vocacao',[1]='Knight',[2]='Paladin',[3]='Sorcerer',[4]='Druid',[5]='Monk',
    [11]='Elite Knight',[12]='Royal Paladin',[13]='Master Sorcerer',[14]='Elder Druid',[15]='Exalted Monk'}
local function ilhamaHudLabel(parent, text, color, font)
    local label=g_ui.createWidget('Label',parent)
    label:setText(text)
    label:setColor(color)
    label:setPhantom(true)
    label:setTextAlign(AlignLeftCenter)
    if font then label:setFont(font) end
    return label
end
local function ilhamaPlace(widget,left,top,width,height)
    widget:breakAnchors()
    widget:addAnchor(AnchorLeft,'parent',AnchorLeft)
    widget:addAnchor(AnchorTop,'parent',AnchorTop)
    widget:setMarginLeft(left)
    widget:setMarginTop(top)
    widget:setWidth(math.max(1,width))
    widget:setHeight(math.max(1,height))
end
local function ilhamaHudBar(parent,color)
    local bg=g_ui.createWidget('Panel',parent)
    bg:setBackgroundColor('#10151e')
    bg:setBorderWidth(1)
    bg:setBorderColor('#46505d')
    local fill=g_ui.createWidget('Panel',bg)
    fill:setBackgroundColor(color)
    fill:setPhantom(true)
    local label=ilhamaHudLabel(bg,'','#ffffff','verdana-11px-rounded')
    label:setTextAlign(AlignCenter)
    label:addAnchor(AnchorLeft,'parent',AnchorLeft)
    label:addAnchor(AnchorRight,'parent',AnchorRight)
    label:addAnchor(AnchorTop,'parent',AnchorTop)
    label:addAnchor(AnchorBottom,'parent',AnchorBottom)
    return {bg=bg,fill=fill,label=label}
end
local function ilhamaUpdateBar(bar,name,value,max)
    local ratio=max>0 and math.max(0,math.min(1,value/max)) or 0
    local width=math.floor(math.max(0,bar.bg:getWidth()-2)*ratio)
    bar.fill:setVisible(width>0)
    ilhamaPlace(bar.fill,1,1,math.max(1,width),math.max(1,bar.bg:getHeight()-2))
    bar.label:setText(string.format('%s %d / %d',name,value,max))
    bar.label:raise()
end
local function ilhamaCreateHud(header)
    local hud={}
    hud.name=ilhamaHudLabel(header,'VorviK','#f1e8d4','verdana-11px-rounded')
    hud.detail=ilhamaHudLabel(header,'','#afbdd0','verdana-11px-rounded')
    hud.money=ilhamaHudLabel(header,'','#f0d189','verdana-11px-rounded')
    hud.money:setTextAlign(AlignRightCenter)
    hud.stamina=ilhamaHudLabel(header,'','#b9ce8b','verdana-11px-rounded')
    hud.stamina:setTextAlign(AlignRightCenter)
    hud.hp=ilhamaHudBar(header,'#963e39')
    hud.mp=ilhamaHudBar(header,'#365c93')
    hud.items={}
    -- Optional sprite widgets cannot interrupt the tested map layout.
    pcall(function()
        hud.avatar=g_ui.createWidget('Creature',header)
        hud.avatar:setPhantom(true)
        hud.avatar:setImageSource(nil)
    end)
    for i,slot in ipairs({InventorySlotHead,InventorySlotLeft,InventorySlotBody,InventorySlotRight,InventorySlotLeg,InventorySlotFeet,InventorySlotBack}) do
        pcall(function()
            local item=g_ui.createWidget('Item',header)
            item:setPhantom(true)
            item:setImageColor('#39414e')
            hud.items[#hud.items+1]={widget=item,slot=slot}
        end)
    end
    return hud
end
local function ilhamaLayoutHud(hud,w,h,headerHeight)
    local portrait=h>w
    local avatarSize=portrait and 30 or 28
    local moneyWidth=math.min(150,math.floor(w*0.40))
    local nameLeft=hud.avatar and avatarSize+10 or 8
    if hud.avatar then ilhamaPlace(hud.avatar,4,3,avatarSize,avatarSize) end
    ilhamaPlace(hud.name,nameLeft,2,math.max(1,w-nameLeft-moneyWidth-8),16)
    ilhamaPlace(hud.detail,nameLeft,18,math.max(1,w-nameLeft-moneyWidth-8),14)
    ilhamaPlace(hud.money,w-moneyWidth-5,2,moneyWidth,16)
    ilhamaPlace(hud.stamina,w-moneyWidth-5,18,moneyWidth,14)
    local barY=34
    local barH=16
    local half=math.floor((w-18)/2)
    ilhamaPlace(hud.hp.bg,6,barY,half,barH)
    ilhamaPlace(hud.mp.bg,12+half,barY,w-half-18,barH)
    for i,item in ipairs(hud.items) do
        local cell=math.min(21,math.floor((w-12)/7))
        item.widget:setVisible(portrait)
        if portrait then ilhamaPlace(item.widget,6+(i-1)*cell,barY+barH+4,cell-2,cell-2) end
    end
end
local function ilhamaRefreshHud(hud,player)
    hud.name:setText(player:getName())
    local vocation=ilhamaVocations[player:getVocation()] or ('Vocacao '..tostring(player:getVocation()))
    hud.detail:setText(string.format('%s  |  Lv %d',vocation,player:getLevel()))
    hud.money:setText(string.format('Ouro %d',player:getTotalMoney()))
    local stamina=player:getStamina()
    hud.stamina:setText(string.format('Stamina %02d:%02d',math.floor(stamina/60),stamina%60))
    ilhamaUpdateBar(hud.hp,'HP',player:getHealth(),player:getMaxHealth())
    ilhamaUpdateBar(hud.mp,'MP',player:getMana(),player:getMaxMana())
    if hud.avatar then pcall(function() hud.avatar:setOutfit(player:getOutfit()) end) end
    for _,entry in ipairs(hud.items) do pcall(function() entry.widget:setItem(player:getInventoryItem(entry.slot)) end) end
end
local function ilhamaPositionMobileControls(bottom,w,h)
    if not g_platform.isMobile() then return end
    -- These panels belong to the native root, not to the game map.
    -- Keep their actual native click targets and movement behavior.
    for _,name in ipairs({'game_joystick','game_shortcuts'}) do
        local mod=modules[name]
        if mod and mod.getPanel then
            local panel=mod.getPanel()
            if panel then
                if ilhamaControlMargins[panel]==nil then ilhamaControlMargins[panel]=panel:getMarginBottom() end
                panel:setMarginBottom(bottom+6)
                if name=='game_joystick' then panel:setMarginLeft(4) else panel:setMarginRight(4) end
                -- Native panels already scale together with the HUD. Avoid shrinking their
                -- geometry independently of the native pointer displacement and hit tests.
                local room=h-bottom-76
                panel:setVisible(room>=panel:getHeight() and w>=350 and not ilhamaDrawer and not (ilhamaCompactWidgets.more and ilhamaCompactWidgets.more:isVisible()))
            end
        end
    end
end

local function ilhamaReflow()
    if not ilhamaCompactActive or not gameRootPanel or not g_game.isOnline() then return end
    local w,h = gameRootPanel:getWidth(),gameRootPanel:getHeight()
    if w < 1 or h < 1 then return end
    ilhamaHideDesktop()
    local header,menu = ilhamaCompactWidgets.header,ilhamaCompactWidgets.menu
    if not header or not menu then return end
    local portrait=h>w
    local menuHeight=portrait and 49 or 43
    local headerHeight=portrait and 77 or 54
    local chatHeight=20
    header:setHeight(headerHeight)
    menu:setHeight(menuHeight)
    ilhamaCompactWidgets.chatStrip:setHeight(chatHeight)
    ilhamaLayoutHud(ilhamaCompactWidgets.hud,w,h,headerHeight)
    gameMapPanel:setMarginTop(headerHeight)
    local actionHeight=math.max(0,gameBottomActionPanel:getHeight())
    local bottom=menuHeight+chatHeight+actionHeight
    gameMapPanel:setMarginBottom(bottom)
    ilhamaPositionMobileControls(bottom,w,h)
    for i,button in ipairs(ilhamaCompactWidgets.buttons) do
        local cell = math.floor(w/#ilhamaCompactWidgets.buttons)
        button:setWidth(i==#ilhamaCompactWidgets.buttons and w-cell*(i-1) or cell)
        button:setHeight(menuHeight)
        local art=ilhamaCompactWidgets.menuArt[i]
        if art then
            art.icon:setVisible(true)
            local iconSize=portrait and 25 or 22
            art.icon:setWidth(iconSize);art.icon:setHeight(iconSize)
            art.icon:setImageSize({width=iconSize,height=iconSize})
            art.label:setMarginTop(portrait and 27 or 24)
        end
    end
    local more=ilhamaCompactWidgets.more
    if more then
        local panelWidth=math.max(1,math.floor(w*(portrait and 0.88 or 0.72)))
        local panelHeight=math.max(1,h-menuHeight)
        more:setWidth(panelWidth);more:setHeight(panelHeight)
        local cols=portrait and 2 or 3
        local entries=ilhamaCompactWidgets.moreArt
        local rows=math.ceil(#entries/cols)
        local cw=math.max(1,math.floor((panelWidth-24-(cols-1)*8)/cols))
        local ch=math.max(30,math.min(58,math.floor((panelHeight-60-(rows-1)*8)/rows)))
        for i,entry in ipairs(entries) do
            ilhamaPlace(entry.button,12+((i-1)%cols)*(cw+8),52+math.floor((i-1)/cols)*(ch+8),cw,ch)
            local dim=math.min(34,ch-6,math.floor(cw*0.30))
            ilhamaPlace(entry.icon,5,math.floor((ch-dim)/2),dim,dim)
            entry.icon:setImageSize({width=dim,height=dim})
            ilhamaPlace(entry.label,dim+10,0,cw-dim-14,ch)
        end
    end
    local size = tostring(w)..'x'..tostring(h)
    if ilhamaLastSize ~= size then
        ilhamaLastSize = size
        gameMapPanel:setKeepAspectRatio(false)
        -- Use a stable native aware-range baseline; never reveal undisclosed tiles.
        gameMapPanel:setLimitVisibleDimension(true)
        gameMapPanel:setLimitVisibleRange(true)
        gameMapPanel:setZoom(11)
        gameMapPanel:setVisibleDimension({width=15,height=11})
        -- A larger portrait frame is accepted only if the native aware range permits it.
        if portrait then gameMapPanel:setVisibleDimension({width=15,height=13}) end
        gameMapPanel:setAntiAliasingMode(0)
    end
    if ilhamaDrawer then ilhamaArrangeDrawer() end
    gameBottomActionPanel:show()
    gameBottomActionPanel:raise()
    header:raise()
    ilhamaCompactWidgets.chatStrip:raise()
    menu:raise()
    if ilhamaCompactWidgets.more and ilhamaCompactWidgets.more:isVisible() then ilhamaCompactWidgets.more:raise() end
    vorvikReportLayout('reflow')
end

local function ilhamaQueueReflow()
    if ilhamaLayoutPending then return end
    ilhamaLayoutPending=true
    scheduleEvent(function()
        ilhamaLayoutPending=false
        if ilhamaCompactActive then
            local ok,err=pcall(ilhamaReflow)
            if not ok then g_logger.warning('Ilhama layout: '..tostring(err)) end
        end
    end,30)
end

local function ilhamaExitCompact()
    ilhamaCompactActive=false
    ilhamaCloseDrawer()
    for _,w in pairs({ilhamaCompactWidgets.header,ilhamaCompactWidgets.menu,ilhamaCompactWidgets.more,ilhamaCompactWidgets.chatStrip}) do
        if w then w:destroy() end
    end
    ilhamaCompactWidgets={}
    for w,visible in pairs(ilhamaSavedVisibility) do pcall(function() w:setVisible(visible) end) end
    ilhamaSavedVisibility={}
    for panel,margin in pairs(ilhamaControlMargins) do pcall(function() panel:setMarginBottom(margin) end) end
    ilhamaControlMargins={}
    ilhamaLastSize=nil
end

local function ilhamaEnterCompact()
    if ilhamaCompactActive or not g_game.isOnline() then return end
    -- Fallback for older cached mobile client configurations.
    -- Do not alter the outfit dialog's scale while it is open.
    if g_platform.isMobile() and not _G.VorvikOutfitOpen then
        pcall(function()
            local desired=math.min(1,g_window.getWidth()/430,g_window.getHeight()/300)
            if desired>=0.25 and math.abs(g_window.getDisplayDensity()-desired)>0.02 then
                g_app.setHUDScale(math.floor(desired*100)/100)
            end
        end)
    end
    ilhamaCompactActive=true
    local ok,err=pcall(function()
        ilhamaHideDesktop()
        gameRootPanel:breakAnchors()
        gameRootPanel:fill('parent')
        gameMapPanel:breakAnchors()
        gameMapPanel:fill('parent')
        gameMapPanel:setMarginTop(0)
        gameMapPanel:setMarginBottom(0)
        gameMapPanel:setMarginLeft(0)
        gameMapPanel:setMarginRight(0)
        gameMapPanel:setOn(true)
        gameMapPanel:setKeepAspectRatio(false)
        gameMapPanel:show()
        gameMapPanel:lower()
        gameMapPanel:followCreature(g_game.getLocalPlayer())
        local header=g_ui.createWidget('Panel',gameRootPanel)
        ilhamaCompactWidgets.header=header
        header:setId('ilhamaCompactHeader')
        header:setBackgroundColor('#171f27ee')
        header:addAnchor(AnchorTop,'parent',AnchorTop)
        header:addAnchor(AnchorLeft,'parent',AnchorLeft)
        header:addAnchor(AnchorRight,'parent',AnchorRight)
        header:setHeight(77)
        ilhamaCompactWidgets.hud=ilhamaCreateHud(header)
        local menu=g_ui.createWidget('Panel',gameRootPanel)
        ilhamaCompactWidgets.menu=menu
        menu:setId('ilhamaCompactMenu')
        menu:setBackgroundColor('#171f27ee')
        menu:addAnchor(AnchorBottom,'parent',AnchorBottom)
        menu:addAnchor(AnchorLeft,'parent',AnchorLeft)
        menu:addAnchor(AnchorRight,'parent',AnchorRight)
        ilhamaCompactWidgets.buttons={}
        ilhamaCompactWidgets.menuArt={}
        local chatStrip=ilhamaButton(gameRootPanel,'Chat do jogo  |  Toque para abrir',function() ilhamaOpenDrawer('chat') end)
        ilhamaCompactWidgets.chatStrip=chatStrip
        chatStrip:setId('ilhamaChatStrip')
        chatStrip:setImageColor('#4c5668')
        chatStrip:setBackgroundColor('#222b39')
        chatStrip:setHeight(20)
        chatStrip:addAnchor(AnchorLeft,'parent',AnchorLeft)
        chatStrip:addAnchor(AnchorRight,'parent',AnchorRight)
        chatStrip:addAnchor(AnchorBottom,'ilhamaCompactMenu',AnchorTop)
        local more=g_ui.createWidget('Panel',gameRootPanel)
        ilhamaCompactWidgets.more=more
        ilhamaCompactWidgets.moreArt={}
        more:setBackgroundColor('#171c28')
        more:setBorderWidth(1)
        more:setBorderColor('#59566a')
        more:setWidth(320);more:setHeight(400)
        more:addAnchor(AnchorRight,'parent',AnchorRight)
        more:addAnchor(AnchorBottom,'ilhamaCompactMenu',AnchorTop)
        more:hide()
        local heading=ilhamaHudLabel(more,'MENU','#f0e7d3','sans-bold-16px')
        heading:addAnchor(AnchorLeft,'parent',AnchorLeft)
        heading:addAnchor(AnchorTop,'parent',AnchorTop)
        heading:setMarginLeft(12);heading:setMarginTop(10)
        heading:setWidth(140);heading:setHeight(30)
        local close=ilhamaButton(more,'X',function() more:hide() end)
        close:addAnchor(AnchorRight,'parent',AnchorRight)
        close:addAnchor(AnchorTop,'parent',AnchorTop)
        close:setMarginRight(10);close:setMarginTop(8);close:setWidth(34);close:setHeight(34)
        local function nativeMenu(module,method)
            ilhamaCloseDrawer()
            local mod=modules[module]
            if mod and mod[method] then mod[method]() end
        end
        local actions={
            {'Loja','store',function() nativeMenu('game_store','toggle') end},
            {'Personagem','character',function() ilhamaOpenDrawer('inventory') end},
            {'Cacar','hunt',function() ilhamaOpenDrawer('battle') end},
            {'Prey','prey',function() nativeMenu('game_prey','toggle') end},
            {'Amigos','friends',function() ilhamaOpenDrawer('vip') end},
            {'Habilidades','skills',function() ilhamaOpenDrawer('skills') end},
            {'Missoes','quests',function() nativeMenu('game_questlog','show') end},
            {'Ciclopedia','wiki',function() nativeMenu('game_cyclopedia','toggle') end},
            {'Opcoes','options',function() nativeMenu('client_options','toggle') end},
            {'Sair','logout',function() tryLogout(true) end}
        }
        for i,entry in ipairs(actions) do
            local action=entry[3]
            local b=ilhamaButton(more,'',function() more:hide();action() end)
            b:setImageColor('#46536b')
            b:setBackgroundColor('#242c3c')
            b:setBorderColor('#89714b');b:setBorderWidth(1)
            local icon=ilhamaIcon(b,entry[2],nil)
            local label=ilhamaHudLabel(b,entry[1],'#f1e8d5','Verdana Bold-13px')
            ilhamaCompactWidgets.moreArt[i]={button=b,icon=icon,label=label}
        end
        local entries={
            {'Inventario','inventory','/images/topbuttons/inventory',function() ilhamaOpenDrawer('inventory') end},
            {'Cacar','hunt','/images/options/button_battlelist',function() ilhamaOpenDrawer('battle') end},
            {'Loja','store','/images/options/store_large',function() nativeMenu('game_store','toggle') end},
            {'Mais','more','/images/options/button_questlog',function() more:setVisible(not more:isVisible());more:raise() end}
        }
        for i,entry in ipairs(entries) do
            local b=ilhamaButton(menu,'',entry[4])
            ilhamaCompactWidgets.buttons[i]=b
            b:setImageColor('#3a4558')
            b:setBackgroundColor('#222b39')
            b:addAnchor(AnchorTop,'parent',AnchorTop)
            b:addAnchor(AnchorLeft,i==1 and 'parent' or 'prev',i==1 and AnchorLeft or AnchorRight)
            local icon=ilhamaIcon(b,entry[2],entry[3])
            icon:addAnchor(AnchorHorizontalCenter,'parent',AnchorHorizontalCenter)
            icon:addAnchor(AnchorTop,'parent',AnchorTop)
            icon:setMarginTop(2)
            local label=ilhamaHudLabel(b,entry[1],'#f2e4ca','verdana-11px-rounded')
            label:setTextAlign(AlignCenter)
            label:addAnchor(AnchorLeft,'parent',AnchorLeft)
            label:addAnchor(AnchorRight,'parent',AnchorRight)
            label:addAnchor(AnchorTop,'parent',AnchorTop)
            label:addAnchor(AnchorBottom,'parent',AnchorBottom)
            ilhamaCompactWidgets.menuArt[i]={icon=icon,label=label}
        end
        gameBottomActionPanel:breakAnchors()
        gameBottomActionPanel:setMarginRight(0)
        gameBottomActionPanel:addAnchor(AnchorLeft,'parent',AnchorLeft)
        gameBottomActionPanel:addAnchor(AnchorRight,'parent',AnchorRight)
        gameBottomActionPanel:addAnchor(AnchorBottom,'ilhamaChatStrip',AnchorTop)
        ilhamaReflow()
        local function refresh()
            if not ilhamaCompactActive or ilhamaCompactWidgets.header~=header or not g_game.isOnline() then return end
            local player=g_game.getLocalPlayer()
            if player then
                local ok,err=pcall(ilhamaRefreshHud,ilhamaCompactWidgets.hud,player)
                if not ok then g_logger.warning('Ilhama HUD: '..tostring(err)) end
            end
            -- Some native modules restore their visibility after login; keep only selected drawer visible.
            ilhamaHideDesktop()
            -- Keep native overlays out of the bottom bar even after modules refresh.
            pcall(function()
                local bottom=header and ilhamaCompactWidgets.menu:getHeight()+ilhamaCompactWidgets.chatStrip:getHeight()+gameBottomActionPanel:getHeight() or 0
                ilhamaPositionMobileControls(bottom,gameRootPanel:getWidth(),gameRootPanel:getHeight())
            end)
            vorvikReportLayout('online')
            scheduleEvent(refresh,500)
        end
        refresh()
        scheduleEvent(function() if ilhamaCompactActive then ilhamaQueueReflow() end end,500)
        g_logger.info('[ILHAMA-COMPACT] ativo')
    end)
    if not ok then
        g_logger.warning('[ILHAMA-COMPACT] '..tostring(err))
        vorvikReportLayout('falha-layout')
        ilhamaExitCompact()
        -- The browser exposes a recovery link that reloads the original interface.
    end
end
`;
  function patch(source, compact=false) {
    if(source.includes(marker))return source;
    const a="function onGameStart()",b="function onGameEnd()";
    if(source.split(a).length!==2||source.split(b).length!==2)
      throw Error("Native bridge: incompatible OTClient interface");
    let patched=source.replace(a,a+"\n    ilhamaStartWorld()")
      .replace(b,b+"\n    ilhamaStopWorld()");
    if(compact){
      const anchors=[
        ["    show()\n    updateSidePanelButtons()\n    applyMobileMargins()\nend","    show()\n    updateSidePanelButtons()\n    applyMobileMargins()\n    scheduleEvent(ilhamaEnterCompact, 350)\nend"],
        ["function onGameEnd()","function onGameEnd()\n    ilhamaExitCompact()"],
        ["function updateStretchShrink()","function updateStretchShrink()\n    if ilhamaCompactActive then ilhamaQueueReflow(); return end"],
        ["function setupViewMode(mode)","function setupViewMode(mode)\n    if ilhamaCompactActive then ilhamaQueueReflow(); return end"]
      ];
      for(const [from,to] of anchors){
        if(patched.split(from).length!==2)throw Error("Compact interface: incompatible native source");
        patched=patched.replace(from,()=>to);
      }
    }
    return lua+"\n"+(compact?compactLua+"\n":"")+patched;
  }
  const compactModules=[
    ["inventory","inventory", "if not iconTopMenu:isOn() then toggle() end; inventoryController.ui:show()"],
    ["battle","battle", "if not battleButton:isOn() then toggle() end; if battleWindow then battleWindow:show() end"],
    ["viplist","viplist", "if not vipButton:isOn() then toggle() end; if vipWindow then vipWindow:show() end"],
    ["skills","skills", "if not skillsButton:isOn() then toggle() end; if skillsWindow then skillsWindow:show() end"]
  ];
  function patchCompactModules(fs){
    const changes=compactModules.map(([dir,file,body])=>{
      const p="/modules/game_"+dir+"/"+file+".lua";
      const source=fs.readFile(p,{encoding:"utf8"});
      if(typeof source!=="string")throw Error("Missing native menu "+dir);
      return [p,source.includes("-- ILHAMA_COMPACT_OPEN")?source:source+"\n-- ILHAMA_COMPACT_OPEN\nfunction ilhamaCompactOpen(parent)\n    "+body+"\nend\n"];
    });
    for(const [p,source] of changes)fs.writeFile(p,source);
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
  function makeView(doc,fs) {
    const button=doc.createElement("button");
    button.type="button";button.textContent="Diag R3";
    button.style.cssText="position:fixed;top:48px;right:8px;z-index:2147483646;pointer-events:auto;touch-action:manipulation;padding:7px;background:#1b2528;color:white;border:1px solid #82969c;border-radius:6px";
    const panel=doc.createElement("dialog");
    panel.hidden=true;
    panel.style.cssText="position:fixed;inset:8px;max-width:none;max-height:none;width:auto;height:auto;margin:0;z-index:2147483647;background:#12191f;color:#f0f4f6;padding:12px;overflow:auto;font:14px system-ui;box-sizing:border-box";
    const title=doc.createElement("h2");title.textContent="Mapa de diagnóstico — estado nativo";
    const status=doc.createElement("p");status.textContent="Entre no jogo pelo cliente nativo.";
    const hint=doc.createElement("p");hint.textContent="Prévia parcial. A nova compilação WASM fornece as fases e offsets reais; a antiga só exibe poses paradas. Efeitos e projéteis usam dados nativos quando disponíveis; pisos, oclusão completa ainda pendente; textos numéricos nativos em prova visual.";
    const canvas=doc.createElement("canvas");canvas.width=540;canvas.height=540;
    canvas.style.cssText="display:block;width:min(100%,540px);height:auto;image-rendering:pixelated";
    const close=doc.createElement("button");close.type="button";close.textContent="Voltar ao jogo";
    close.style.cssText="padding:12px;touch-action:manipulation";
    const recovery=doc.createElement("a");recovery.textContent="Recuperação (recarregar cliente original)";
    recovery.href=host.location.pathname+"?classic=1";recovery.style.cssText="display:block;color:#d4ba83;padding:8px";
    const metrics=doc.createElement("pre");
    metrics.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere;font:12px monospace;background:#202a32;padding:9px";
    panel.append(close,title,metrics,status,hint,canvas,recovery);doc.body.append(panel,button);
    let nativeReport="Aguardando dados da interface nativa";
    function updateMetrics(){
      // Local sandbox only. Never read account configuration or send diagnostics.
      try {
        const report=fs.readFile("/user/.otclient/vorvik-layout-r3.txt",{encoding:"utf8"});
        if(typeof report==="string"&&report.length<500&&/^(online|reflow|falha-layout) tela=/.test(report))nativeReport=report;
      }catch{}
      const gameCanvas=doc.getElementById("canvas");
      const r=gameCanvas?.getBoundingClientRect();
      metrics.textContent="Revisão: R3\nTela web: "+host.innerWidth+"x"+host.innerHeight+"\nCanvas CSS: "+(r?Math.round(r.width)+"x"+Math.round(r.height):"indisponível")+"\nAjuste inicial: "+(host.VorvikResponsivePatchStatus||"não informado")+"\n"+nativeReport;
    }
    updateMetrics();
    const metricsTimer=host.setInterval(updateMetrics,1000);
    host.addEventListener("pagehide",()=>host.clearInterval(metricsTimer),{once:true});
    const reportNative=value=>{
      if(value.length<500){nativeReport=value;updateMetrics();}
    };
    const open=()=>{panel.hidden=false;if(!panel.open){if(panel.showModal)panel.showModal();else panel.setAttribute("open","");}};
    const shut=()=>{if(panel.open&&panel.close)panel.close();else panel.removeAttribute("open");panel.hidden=true;};
    let lastTap=0;
    for(const event of ["pointerdown","touchend","click"]){
      button.addEventListener(event,e=>{e.stopImmediatePropagation();e.preventDefault();if(Date.now()-lastTap<350)return;lastTap=Date.now();open();},{capture:true,passive:false});
      close.addEventListener(event,e=>{e.stopImmediatePropagation();e.preventDefault();shut();},{capture:true,passive:false});
    }
    panel.addEventListener("close",()=>{panel.hidden=true;});
    const ctx=canvas.getContext("2d");
    let latest=0,current=null,generation=0;
    const assembler=createSpriteAssembler(),images=new Map(),tinted=new Map();
    function clear(){if(ctx)ctx.clearRect(0,0,540,540);}
    function reset(){generation++;latest=0;current=null;assembler.reset();images.clear();tinted.clear();clear();}
    function drawable(part) {
      const frames=part.frames.map(id=>images.get(id));
      if(!frames.every(Boolean))return null;
      if(!part.palette)return frames;
      const [base,mask]=frames;
      if(base.width!==mask.width||base.height!==mask.height)return null;
      const key=part.frames.join(",")+":"+JSON.stringify(part.palette);
      if(tinted.has(key))return [tinted.get(key)];
      try{
        const surface=doc.createElement("canvas");
        surface.width=base.width;surface.height=base.height;
        const target=surface.getContext("2d",{willReadFrequently:true});
        target.drawImage(base,0,0);
        const data=target.getImageData(0,0,base.width,base.height);
        target.clearRect(0,0,base.width,base.height);
        target.drawImage(mask,0,0);
        const maskData=target.getImageData(0,0,base.width,base.height);
        data.data.set(tintPixels(data.data,maskData.data,part.palette));
        target.putImageData(data,0,0);
        if(tinted.size>=128)tinted.delete(tinted.keys().next().value);
        tinted.set(key,surface);
        return [surface];
      }catch{return null;}
    }
    function render(){
      if(!current)return;
      const {player:p,tiles}=current;
      const creatures=tiles.reduce((n,t)=>n+t.stack.filter(s=>s.kind==="creature").length,0);
      status.textContent="Posição "+p.x+", "+p.y+", piso "+p.z+" · "+tiles.length+"/81 tiles · "+creatures+" criaturas · "+images.size+" sprites nativas · atualização "+latest;
      if(!ctx)return;
      clear();ctx.fillStyle="#202a32";ctx.fillRect(0,0,540,540);
      const ordered=tiles.slice().sort((a,b)=>a.y-b.y||a.x-b.x);
      const at=t=>[(t.x-p.x+4)*60-(p.ox||0)*60/32,(t.y-p.y+4)*60-(p.oy||0)*60/32];
      for(const t of ordered){
        const [x,y]=at(t);
        ctx.fillStyle="#40515c";ctx.fillRect(x+1,y+1,58,58);
      }
      ctx.imageSmoothingEnabled=false;
      for(const t of ordered){
        const [x,y]=at(t);
        const missing=[];
        for(const thing of orderedStack(t.stack)){
          const visual=thing.visual||(thing.sprite?{frames:[thing.sprite],dx:0,dy:0}:null);
          const [tx,ty]=thing.kind==="creature"&&thing.x!==undefined&&thing.y!==undefined?at(thing):[x,y];
          const vx=tx+(visual?.ox||0)*60/32,vy=ty+(visual?.oy||0)*60/32;
          const parts=visual?(visual.parts||[visual]):[];
          const ready=parts.map(part=>({part,images:drawable(part)}));
          if(ready.length&&ready.every(p=>p.images?.length)){
            for(const {part,images:frames} of ready)
              for(const img of frames)ctx.drawImage(img,...spriteRect(vx,vy,img.width,img.height,part.dx,part.dy));
          }else if(thing.kind==="creature"){
            ctx.fillStyle=thing.self?"#79cf9a":"#e2b86f";ctx.beginPath();ctx.arc(vx+30,vy+34,9,0,Math.PI*2);ctx.fill();
          }else if(thing.kind!=="effect")missing.push(thing.id);
        }
        ctx.fillStyle="#eef2f4";ctx.font="11px monospace";
        if(missing.length)ctx.fillText(missing.slice(0,2).join(","),x+4,y+15,52);
      }
      // Native map draws floor missiles after tiles.
      for(const m of current.missiles||[]){
        const [x,y]=at(m);
        const frames=drawable(m.visual);
        if(frames)for(const img of frames)
          ctx.drawImage(img,...spriteRect(x+m.ox*60/32,y+m.oy*60/32,img.width,img.height,m.visual.dx,m.visual.dy));
      }
      // Text values, color and motion come from the native animated-text objects.
      // Canvas font is diagnostic, not pixel-equivalent to the original font.
      ctx.save();
      ctx.textAlign="center";ctx.font="bold 18px monospace";ctx.lineWidth=3;
      for(const t of current.texts||[]){
        const [x,y]=at(t),tx=x+t.ox*60/32,ty=y+t.oy*60/32;
        ctx.globalAlpha=t.alpha;
        ctx.strokeStyle="#101010";ctx.fillStyle="rgb("+t.color.join(",")+")";
        ctx.strokeText(t.text,tx,ty);ctx.fillText(t.text,tx,ty);
      }
      ctx.restore();
    }
    return m=>{
      if(m.kind==="layout"){reportNative(m.message);return;}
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
    const compact=!new URLSearchParams(host.location?.search||"").has("classic");
    if(compact)patchCompactModules(fs);
    fs.writeFile(path,patch(source,compact));
    if(attached)return;
    attached=true;
    const receive=makeView(host.document,fs);
    for(const name of ["log","info","warn","error"]){
      const original=host.console[name].bind(host.console);
      host.console[name]=(...args)=>{
        try{
          const line=args.map(String).join(" ");
          const marker="[VORVIK-LAYOUT-R3] ";
          const pos=line.indexOf(marker);
          if(pos>=0){receive({kind:"layout",message:line.slice(pos+marker.length).slice(0,450)});return;}
          const m=parse(line);if(m){receive(m);return;}
        }catch{}
        original(...args);
      };
    }
  }
  const api={install,patch,parse,validWorld,createSpriteAssembler,orderedStack,spriteRect,tintPixels,lua,compactLua};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else host.IlhamaNativeWorld=api;
})(globalThis);
