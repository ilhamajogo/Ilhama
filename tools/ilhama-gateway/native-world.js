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
        drawer:addAnchor(AnchorBottom,'ilhamaCompactMenu',AnchorTop)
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

local function ilhamaReflow()
    if not ilhamaCompactActive or not gameRootPanel or not g_game.isOnline() then return end
    local w,h = gameRootPanel:getWidth(),gameRootPanel:getHeight()
    if w < 1 or h < 1 then return end
    ilhamaHideDesktop()
    local header,menu = ilhamaCompactWidgets.header,ilhamaCompactWidgets.menu
    if not header or not menu then return end
    local menuHeight = math.max(34,math.min(48,math.floor(h*0.13)))
    header:setHeight(30)
    menu:setHeight(menuHeight)
    for i,button in ipairs(ilhamaCompactWidgets.buttons) do
        local cell = math.floor(w/#ilhamaCompactWidgets.buttons)
        button:setWidth(i==#ilhamaCompactWidgets.buttons and w-cell*(i-1) or cell)
        button:setHeight(menuHeight)
    end
    local size = tostring(w)..'x'..tostring(h)
    if ilhamaLastSize ~= size then
        ilhamaLastSize = size
        gameMapPanel:setKeepAspectRatio(false)
        -- Adapt tile count to orientation, keeping within the ordinary visible area.
        gameMapPanel:setLimitVisibleRange(false)
        local zoom = math.max(5,math.min(11,math.floor(15*h/w)))
        if zoom%2==0 then zoom=zoom-1 end
        gameMapPanel:setZoom(zoom)
        if gameMapPanel.setLimitVisibleDimension then gameMapPanel:setLimitVisibleDimension(true) end
    end
    if ilhamaDrawer then ilhamaArrangeDrawer() end
    gameBottomActionPanel:show()
    gameBottomActionPanel:raise()
    header:raise()
    menu:raise()
    if ilhamaCompactWidgets.more and ilhamaCompactWidgets.more:isVisible() then ilhamaCompactWidgets.more:raise() end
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
    for _,w in pairs({ilhamaCompactWidgets.header,ilhamaCompactWidgets.menu,ilhamaCompactWidgets.more}) do
        if w then w:destroy() end
    end
    ilhamaCompactWidgets={}
    for w,visible in pairs(ilhamaSavedVisibility) do pcall(function() w:setVisible(visible) end) end
    ilhamaSavedVisibility={}
    ilhamaLastSize=nil
end

local function ilhamaEnterCompact()
    if ilhamaCompactActive or not g_game.isOnline() then return end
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
        header:setHeight(30)
        local status=g_ui.createWidget('Label',header)
        status:addAnchor(AnchorLeft,'parent',AnchorLeft)
        status:addAnchor(AnchorRight,'parent',AnchorRight)
        status:addAnchor(AnchorVerticalCenter,'parent',AnchorVerticalCenter)
        status:setMarginLeft(6)
        status:setColor('#f2e4ca')
        status:setText('ILHAMA WEB')
        local menu=g_ui.createWidget('Panel',gameRootPanel)
        ilhamaCompactWidgets.menu=menu
        menu:setId('ilhamaCompactMenu')
        menu:setBackgroundColor('#171f27ee')
        menu:addAnchor(AnchorBottom,'parent',AnchorBottom)
        menu:addAnchor(AnchorLeft,'parent',AnchorLeft)
        menu:addAnchor(AnchorRight,'parent',AnchorRight)
        ilhamaCompactWidgets.buttons={}
        local more=g_ui.createWidget('Panel',gameRootPanel)
        ilhamaCompactWidgets.more=more
        more:setBackgroundColor('#171f27f8')
        more:setWidth(160)
        more:setHeight(150)
        more:addAnchor(AnchorRight,'parent',AnchorRight)
        more:addAnchor(AnchorBottom,'ilhamaCompactMenu',AnchorTop)
        more:hide()
        local actions={
            {'Amigos',function() ilhamaOpenDrawer('vip') end},
            {'Habilidades',function() ilhamaOpenDrawer('skills') end},
            {'Loja',function() ilhamaCloseDrawer();modules.game_store.toggle() end},
            {'Missoes',function() ilhamaCloseDrawer();modules.game_questlog.toggle() end},
            {'Sair',function() tryLogout(true) end}
        }
        for i,entry in ipairs(actions) do
            local action=entry[2]
            local b=ilhamaButton(more,entry[1],function() more:hide();action() end)
            b:setHeight(30)
            b:addAnchor(AnchorLeft,'parent',AnchorLeft)
            b:addAnchor(AnchorRight,'parent',AnchorRight)
            b:addAnchor(AnchorTop,'parent',AnchorTop)
            b:setMarginTop((i-1)*30)
        end
        local entries={
            {'Inventario',function() ilhamaOpenDrawer('inventory') end},
            {'Monstros',function() ilhamaOpenDrawer('battle') end},
            {'Chat',function() ilhamaOpenDrawer('chat') end},
            {'Mais',function() more:setVisible(not more:isVisible());more:raise() end}
        }
        for i,entry in ipairs(entries) do
            local b=ilhamaButton(menu,entry[1],entry[2])
            ilhamaCompactWidgets.buttons[i]=b
            b:addAnchor(AnchorTop,'parent',AnchorTop)
            b:addAnchor(AnchorLeft,i==1 and 'parent' or 'prev',i==1 and AnchorLeft or AnchorRight)
        end
        gameBottomActionPanel:breakAnchors()
        gameBottomActionPanel:setMarginRight(0)
        gameBottomActionPanel:addAnchor(AnchorLeft,'parent',AnchorLeft)
        gameBottomActionPanel:addAnchor(AnchorRight,'parent',AnchorRight)
        gameBottomActionPanel:addAnchor(AnchorBottom,'ilhamaCompactMenu',AnchorTop)
        ilhamaReflow()
        local function refresh()
            if not ilhamaCompactActive or ilhamaCompactWidgets.header~=header or not g_game.isOnline() then return end
            local player=g_game.getLocalPlayer()
            if player then
                status:setText(string.format('ILHAMA  |  Nv %d  |  HP %d/%d  |  MP %d/%d',
                    player:getLevel(),player:getHealth(),player:getMaxHealth(),player:getMana(),player:getMaxMana()))
            end
            -- Some native modules restore their visibility after login; keep only selected drawer visible.
            ilhamaHideDesktop()
            scheduleEvent(refresh,500)
        end
        refresh()
        scheduleEvent(function() if ilhamaCompactActive then ilhamaQueueReflow() end end,500)
        g_logger.info('[ILHAMA-COMPACT] ativo')
    end)
    if not ok then
        g_logger.warning('[ILHAMA-COMPACT] '..tostring(err))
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
  function makeView(doc) {
    const button=doc.createElement("button");
    button.type="button";button.textContent="Diagnóstico";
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
    panel.append(close,title,status,hint,canvas,recovery);doc.body.append(panel,button);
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
    const receive=makeView(host.document);
    for(const name of ["log","info","warn","error"]){
      const original=host.console[name].bind(host.console);
      host.console[name]=(...args)=>{
        try{const m=parse(args.map(String).join(" "));if(m){receive(m);return;}}catch{}
        original(...args);
      };
    }
  }
  const api={install,patch,parse,validWorld,createSpriteAssembler,orderedStack,spriteRect,tintPixels,lua,compactLua};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else host.IlhamaNativeWorld=api;
})(globalThis);
