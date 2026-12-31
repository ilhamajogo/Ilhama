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
    local label=ilhamaHudLabel(bg,'','#ffffff','Verdana Bold-13px')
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
    hud.name=ilhamaHudLabel(header,'ILHAMA','#f1e8d4','sans-bold-16px')
    hud.detail=ilhamaHudLabel(header,'','#afbdd0','verdana-11px-rounded')
    hud.money=ilhamaHudLabel(header,'','#f0d189','Verdana Bold-13px')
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
    local avatarSize=portrait and 44 or 36
    local moneyWidth=math.min(160,math.floor(w*0.36))
    local nameLeft=hud.avatar and avatarSize+10 or 8
    if hud.avatar then ilhamaPlace(hud.avatar,4,3,avatarSize,avatarSize) end
    ilhamaPlace(hud.name,nameLeft,3,math.max(1,w-nameLeft-moneyWidth-8),22)
    ilhamaPlace(hud.detail,nameLeft,25,math.max(1,w-nameLeft-moneyWidth-8),17)
    ilhamaPlace(hud.money,w-moneyWidth-5,4,moneyWidth,21)
    ilhamaPlace(hud.stamina,w-moneyWidth-5,25,moneyWidth,17)
    local barY=portrait and 50 or 44
    local barH=portrait and 22 or 20
    local half=math.floor((w-18)/2)
    ilhamaPlace(hud.hp.bg,6,barY,half,barH)
    ilhamaPlace(hud.mp.bg,12+half,barY,w-half-18,barH)
    for i,item in ipairs(hud.items) do
        local cell=math.min(30,math.floor((w-12)/7))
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
local function vorvikPositionControls()
    -- Presentation only; never change display density, renderer, or protocol.
    if not g_platform.isMobile() or not ilhamaCompactActive then return end
    local menu=ilhamaCompactWidgets.menu
    local chat=ilhamaCompactWidgets.chatStrip
    if not menu or not chat then return end
    local bottom=menu:getHeight()+chat:getHeight()+gameBottomActionPanel:getHeight()+5
    for _,name in ipairs({'game_joystick','game_shortcuts'}) do
        local mod=modules[name]
        if mod and mod.getPanel then
            local panel=mod.getPanel()
            if panel and panel:getMarginBottom()~=bottom then panel:setMarginBottom(bottom) end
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
    local menuHeight=portrait and 68 or 50
    local headerHeight=portrait and 108 or 68
    local chatHeight=24
    header:setHeight(headerHeight)
    menu:setHeight(menuHeight)
    ilhamaCompactWidgets.chatStrip:setHeight(chatHeight)
    ilhamaLayoutHud(ilhamaCompactWidgets.hud,w,h,headerHeight)
    gameMapPanel:setMarginTop(headerHeight)
    gameMapPanel:setMarginBottom(menuHeight+chatHeight)
    for i,button in ipairs(ilhamaCompactWidgets.buttons) do
        local cell = math.floor(w/#ilhamaCompactWidgets.buttons)
        button:setWidth(i==#ilhamaCompactWidgets.buttons and w-cell*(i-1) or cell)
        button:setHeight(menuHeight)
        local art=ilhamaCompactWidgets.menuArt[i]
        if art then
            art.icon:setVisible(true)
            local iconSize=portrait and 36 or 25
            art.icon:setWidth(iconSize);art.icon:setHeight(iconSize)
            art.icon:setImageSize({width=iconSize,height=iconSize})
            art.label:setMarginTop(portrait and 37 or 26)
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
    pcall(vorvikPositionControls)
    header:raise()
    ilhamaCompactWidgets.chatStrip:raise()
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
    for _,w in pairs({ilhamaCompactWidgets.header,ilhamaCompactWidgets.menu,ilhamaCompactWidgets.more,ilhamaCompactWidgets.chatStrip}) do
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
        header:setHeight(108)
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
        chatStrip:setHeight(24)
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
            local label=ilhamaHudLabel(b,entry[1],'#f2e4ca','Verdana Bold-13px')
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
            pcall(vorvikPositionControls)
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
  // Optional small native control presentation. Validate all files before writing.
  const controlRules=[["/modules/game_joystick/joystick.otui",[["size: 175 150","size: 104 100",1],["image-rect: 12 0 150 150","image-rect: 2 0 100 100",1],["size: 49 49","size: 32 32",1]]],["/modules/game_joystick/joystick.lua",[["local maxTop = math.abs(math.cos(angle)) * 75","local maxTop = math.abs(math.cos(angle)) * keypad:getHeight() / 2",1],["local maxLeft = math.abs(math.sin(angle)) * 75","local maxLeft = math.abs(math.sin(angle)) * keypad:getWidth() / 2",1],["(keypadMousePos.y - 0.5) * 150","(keypadMousePos.y - 0.5) * keypad:getHeight()",1],["(keypadMousePos.x - 0.5) * 150","(keypadMousePos.x - 0.5) * keypad:getWidth()",1]]],["/modules/game_shortcuts/shortcuts.otui",[["size: 64 64","size: 44 44",1],["size: 48 48","size: 34 34",1],["size: 175 150","size: 104 100",1],["margin-left: 15","margin-left: 4",2],["margin-right: 15","margin-right: 4",2],["margin-top: 14","margin-top: 6",2]]]];
  function patchMobileControls(fs){
    const changes=controlRules.map(([p,rules])=>{
      let source=fs.readFile(p,{encoding:"utf8"});
      if(typeof source!=="string")throw Error("Control source unavailable");
      for(const [from,to,count] of rules){
        if(source.split(from).length-1!==count)throw Error("Control source mismatch");
        source=source.split(from).join(to);
      }
      return [p,source];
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
    button.type="button";button.textContent="Diag C1";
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
    if(compact){
      patchCompactModules(fs);
      try{patchMobileControls(fs);}catch(error){host.console.warn("VorviK control layout unavailable");}
    }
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
  const api={install,patch,parse,validWorld,createSpriteAssembler,orderedStack,spriteRect,tintPixels,lua,compactLua,patchMobileControls};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else host.IlhamaNativeWorld=api;
})(globalThis);

/* VORVIK_DATA_IMBUEMENTS_BEGIN
{"tiers":{"1":{"name":"Basic","price":5000,"protectionPrice":10000,"chance":90,"removeCost":15000,"duration":72000},"2":{"name":"Intricate","price":30000,"protectionPrice":30000,"chance":70,"removeCost":15000,"duration":72000},"3":{"name":"Powerful","price":200000,"protectionPrice":50000,"chance":50,"removeCost":15000,"duration":72000}},"categories":{"0":{"name":"Elemental Damage","combat":true},"1":{"name":"Life Leech","combat":true},"2":{"name":"Mana Leech","combat":true},"3":{"name":"Critical Hit","combat":true},"4":{"name":"Elemental Protection (Death)","combat":true},"5":{"name":"Elemental Protection (Earth)","combat":true},"6":{"name":"Elemental Protection (Fire)","combat":true},"7":{"name":"Elemental Protection (Ice)","combat":true},"8":{"name":"Elemental Protection (Energy)","combat":true},"9":{"name":"Elemental Protection (Holy)","combat":true},"10":{"name":"Increase Speed","combat":false},"11":{"name":"Skillboost (Axe Fighting)","combat":true},"12":{"name":"Skillboost (Sword Fighting)","combat":true},"13":{"name":"Skillboost (Club Fighting)","combat":true},"14":{"name":"Skillboost (Shielding)","combat":true},"15":{"name":"Skillboost (Distance Fighting)","combat":true},"16":{"name":"Skillboost (Magic Level)","combat":true},"17":{"name":"Increase Capacity","combat":false},"18":{"name":"Skillboost (Fist Fighting)","combat":true},"19":{"name":"Paralysis Deflection","combat":false}},"recipes":[{"id":1,"name":"Basic Scorch (Fire)","tier":1,"category":0,"description":"Converts 10% of the physical damage to fire damage.","effects":[{"type":"damage","combat":"fire","value":10}],"materials":[{"id":9636,"count":25,"name":"fiery heart"}],"scroll":null,"premium":false,"questStorage":0,"icon":13},{"id":2,"name":"Intricate Scorch (Fire)","tier":2,"category":0,"description":"Converts 25% of the physical damage to fire damage.","effects":[{"type":"damage","combat":"fire","value":25}],"materials":[{"id":9636,"count":25,"name":"fiery heart"},{"id":5920,"count":5,"name":"green dragon scale"}],"scroll":{"id":51739,"name":"intricate scorch scroll"},"premium":true,"questStorage":0,"icon":13},{"id":3,"name":"Powerful Scorch (Fire)","tier":3,"category":0,"description":"Converts 50% of the physical damage to fire damage.","effects":[{"type":"damage","combat":"fire","value":50}],"materials":[{"id":9636,"count":25,"name":"fiery heart"},{"id":5920,"count":5,"name":"green dragon scale"},{"id":5954,"count":5,"name":"demon horn"}],"scroll":{"id":51459,"name":"powerful scorch scroll"},"premium":true,"questStorage":50494,"icon":13},{"id":4,"name":"Basic Venom (Earth)","tier":1,"category":0,"description":"Converts 10% of the physical damage to earth damage.","effects":[{"type":"damage","combat":"earth","value":10}],"materials":[{"id":9686,"count":25,"name":"swamp grass"}],"scroll":null,"premium":false,"questStorage":0,"icon":7},{"id":5,"name":"Intricate Venom (Earth)","tier":2,"category":0,"description":"Converts 25% of the physical damage to earth damage.","effects":[{"type":"damage","combat":"earth","value":25}],"materials":[{"id":9686,"count":25,"name":"swamp grass"},{"id":9640,"count":20,"name":"poisonous slime"}],"scroll":{"id":51745,"name":"intricate venom scroll"},"premium":true,"questStorage":0,"icon":7},{"id":6,"name":"Powerful Venom (Earth)","tier":3,"category":0,"description":"Converts 50% of the physical damage to earth damage.","effects":[{"type":"damage","combat":"earth","value":50}],"materials":[{"id":9686,"count":25,"name":"swamp grass"},{"id":9640,"count":20,"name":"poisonous slime"},{"id":21194,"count":2,"name":"slime heart"}],"scroll":{"id":51465,"name":"powerful venom scroll"},"premium":true,"questStorage":50492,"icon":7},{"id":7,"name":"Basic Frost (Ice)","tier":1,"category":0,"description":"Converts 10% of the physical damage to ice damage.","effects":[{"type":"damage","combat":"ice","value":10}],"materials":[{"id":9661,"count":25,"name":"frosty heart"}],"scroll":null,"premium":false,"questStorage":0,"icon":19},{"id":8,"name":"Intricate Frost (Ice)","tier":2,"category":0,"description":"Converts 25% of the physical damage to ice damage.","effects":[{"type":"damage","combat":"ice","value":25}],"materials":[{"id":9661,"count":25,"name":"frosty heart"},{"id":21801,"count":10,"name":"seacrest hair"}],"scroll":{"id":51733,"name":"intricate frost scroll"},"premium":true,"questStorage":0,"icon":19},{"id":9,"name":"Powerful Frost (Ice)","tier":3,"category":0,"description":"Converts 50% of the physical damage to ice damage.","effects":[{"type":"damage","combat":"ice","value":50}],"materials":[{"id":9661,"count":25,"name":"frosty heart"},{"id":21801,"count":10,"name":"seacrest hair"},{"id":9650,"count":5,"name":"polar bear paw"}],"scroll":{"id":51453,"name":"powerful frost scroll"},"premium":true,"questStorage":50496,"icon":19},{"id":10,"name":"Basic Electrify (Energy)","tier":1,"category":0,"description":"Converts 10% of the physical damage to energy damage.","effects":[{"type":"damage","combat":"energy","value":10}],"materials":[{"id":18993,"count":25,"name":"rorc feather"}],"scroll":null,"premium":false,"questStorage":0,"icon":10},{"id":11,"name":"Intricate Electrify (Energy)","tier":2,"category":0,"description":"Converts 25% of the physical damage to energy damage.","effects":[{"type":"damage","combat":"energy","value":25}],"materials":[{"id":18993,"count":25,"name":"rorc feather"},{"id":21975,"count":5,"name":"peacock feather fan"}],"scroll":{"id":51730,"name":"intricate electrify scroll"},"premium":true,"questStorage":0,"icon":10},{"id":12,"name":"Powerful Electrify (Energy)","tier":3,"category":0,"description":"Converts 50% of the physical damage to energy damage.","effects":[{"type":"damage","combat":"energy","value":50}],"materials":[{"id":18993,"count":25,"name":"rorc feather"},{"id":21975,"count":5,"name":"peacock feather fan"},{"id":23508,"count":1,"name":"energy vein"}],"scroll":{"id":51450,"name":"powerful electrify scroll"},"premium":true,"questStorage":50490,"icon":10},{"id":13,"name":"Basic Reap (Death)","tier":1,"category":0,"description":"Converts 10% of the physical damage to death damage.","effects":[{"type":"damage","combat":"death","value":10}],"materials":[{"id":11484,"count":25,"name":"pile of grave earth"}],"scroll":null,"premium":false,"questStorage":0,"icon":4},{"id":14,"name":"Intricate Reap (Death)","tier":2,"category":0,"description":"Converts 25% of the physical damage to death damage.","effects":[{"type":"damage","combat":"death","value":25}],"materials":[{"id":11484,"count":25,"name":"pile of grave earth"},{"id":9647,"count":20,"name":"demonic skeletal hand"}],"scroll":{"id":51738,"name":"intricate reap scroll"},"premium":true,"questStorage":0,"icon":4},{"id":15,"name":"Powerful Reap (Death)","tier":3,"category":0,"description":"Converts 50% of the physical damage to death damage.","effects":[{"type":"damage","combat":"death","value":50}],"materials":[{"id":11484,"count":25,"name":"pile of grave earth"},{"id":9647,"count":20,"name":"demonic skeletal hand"},{"id":10420,"count":5,"name":"petrified scream"}],"scroll":{"id":51458,"name":"powerful reap scroll"},"premium":true,"questStorage":50488,"icon":4},{"id":16,"name":"Basic Vampirism","tier":1,"category":1,"description":"Converts 5% of damage to HP with a chance of 100%.","effects":[{"type":"skill","value":"lifeleech","bonus":500,"chance":100}],"materials":[{"id":9685,"count":25,"name":"vampire teeth"}],"scroll":null,"premium":false,"questStorage":0,"icon":46},{"id":17,"name":"Intricate Vampirism","tier":2,"category":1,"description":"Converts 10% of damage to HP with a chance of 100%.","effects":[{"type":"skill","value":"lifeleech","bonus":1000,"chance":100}],"materials":[{"id":9685,"count":25,"name":"vampire teeth"},{"id":9633,"count":15,"name":"bloody pincers"}],"scroll":{"id":51744,"name":"intricate vampirism scroll"},"premium":true,"questStorage":0,"icon":46},{"id":18,"name":"Powerful Vampirism","tier":3,"category":1,"description":"Converts 25% of damage to HP with a chance of 100%.","effects":[{"type":"skill","value":"lifeleech","bonus":2500,"chance":100}],"materials":[{"id":9685,"count":25,"name":"vampire teeth"},{"id":9633,"count":15,"name":"bloody pincers"},{"id":9663,"count":5,"name":"piece of dead brain"}],"scroll":{"id":51464,"name":"powerful vampirism scroll"},"premium":true,"questStorage":50488,"icon":46},{"id":19,"name":"Basic Void","tier":1,"category":2,"description":"Converts 3% of damage to MP with a chance of 100%.","effects":[{"type":"skill","value":"manaleech","bonus":300,"chance":100}],"materials":[{"id":11492,"count":25,"name":"rope belt"}],"scroll":null,"premium":false,"questStorage":0,"icon":49},{"id":20,"name":"Intricate Void","tier":2,"category":2,"description":"Converts 5% of damage to MP with a chance of 100%.","effects":[{"type":"skill","value":"manaleech","bonus":500,"chance":100}],"materials":[{"id":11492,"count":25,"name":"rope belt"},{"id":20200,"count":25,"name":"silencer claws"}],"scroll":{"id":51747,"name":"intricate void scroll"},"premium":true,"questStorage":0,"icon":49},{"id":21,"name":"Powerful Void","tier":3,"category":2,"description":"Converts 8% of damage to MP with a chance of 100%.","effects":[{"type":"skill","value":"manaleech","bonus":800,"chance":100}],"materials":[{"id":11492,"count":25,"name":"rope belt"},{"id":20200,"count":25,"name":"silencer claws"},{"id":22730,"count":5,"name":"some grimeleech wings"}],"scroll":{"id":51467,"name":"powerful void scroll"},"premium":true,"questStorage":50494,"icon":49},{"id":22,"name":"Basic Strike","tier":1,"category":3,"description":"Raises crit hit damage by 15% and crit hit chance by 10%.","effects":[{"type":"skill","value":"critical","bonus":1500,"chance":1000}],"materials":[{"id":11444,"count":20,"name":"protective charm"}],"scroll":null,"premium":false,"questStorage":0,"icon":1},{"id":23,"name":"Intricate Strike","tier":2,"category":3,"description":"Raises crit hit damage by 25% and crit hit chance by 10%.","effects":[{"type":"skill","value":"critical","bonus":2500,"chance":1000}],"materials":[{"id":11444,"count":20,"name":"protective charm"},{"id":10311,"count":25,"name":"sabretooth"}],"scroll":{"id":51742,"name":"intricate strike scroll"},"premium":true,"questStorage":0,"icon":1},{"id":24,"name":"Powerful Strike","tier":3,"category":3,"description":"Raises crit hit damage by 50% and crit hit chance by 10%.","effects":[{"type":"skill","value":"critical","bonus":5000,"chance":1000}],"materials":[{"id":11444,"count":20,"name":"protective charm"},{"id":10311,"count":25,"name":"sabretooth"},{"id":22728,"count":5,"name":"vexclaw talon"}],"scroll":{"id":51462,"name":"powerful strike scroll"},"premium":true,"questStorage":50501,"icon":1},{"id":25,"name":"Basic Lich Shroud","tier":1,"category":4,"description":"Reduces death damage by 2%.","effects":[{"type":"reduction","combat":"death","value":2}],"materials":[{"id":11466,"count":25,"name":"flask of embalming fluid"}],"scroll":null,"premium":false,"questStorage":0,"icon":25},{"id":26,"name":"Intricate Lich Shroud","tier":2,"category":4,"description":"Reduces death damage by 5%.","effects":[{"type":"reduction","combat":"death","value":5}],"materials":[{"id":11466,"count":25,"name":"flask of embalming fluid"},{"id":22007,"count":20,"name":"gloom wolf fur"}],"scroll":{"id":51734,"name":"intricate lich shroud scroll"},"premium":true,"questStorage":0,"icon":25},{"id":27,"name":"Powerful Lich Shroud","tier":3,"category":4,"description":"Reduces death damage by 10%.","effects":[{"type":"reduction","combat":"death","value":10}],"materials":[{"id":11466,"count":25,"name":"flask of embalming fluid"},{"id":22007,"count":20,"name":"gloom wolf fur"},{"id":9660,"count":5,"name":"mystical hourglass"}],"scroll":{"id":51454,"name":"powerful lich shroud scroll"},"premium":true,"questStorage":50488,"icon":25},{"id":28,"name":"Basic Snake Skin","tier":1,"category":5,"description":"Reduces earth damage by 3%.","effects":[{"type":"reduction","combat":"earth","value":3}],"materials":[{"id":17823,"count":25,"name":"piece of swampling wood"}],"scroll":null,"premium":false,"questStorage":0,"icon":28},{"id":29,"name":"Intricate Snake Skin","tier":2,"category":5,"description":"Reduces earth damage by 8%.","effects":[{"type":"reduction","combat":"earth","value":8}],"materials":[{"id":17823,"count":25,"name":"piece of swampling wood"},{"id":9694,"count":20,"name":"snake skin"}],"scroll":{"id":51741,"name":"intricate snake skin scroll"},"premium":true,"questStorage":0,"icon":28},{"id":30,"name":"Powerful Snake Skin","tier":3,"category":5,"description":"Reduces earth damage by 15%.","effects":[{"type":"reduction","combat":"earth","value":15}],"materials":[{"id":17823,"count":25,"name":"piece of swampling wood"},{"id":9694,"count":20,"name":"snake skin"},{"id":11702,"count":10,"name":"brimstone fangs"}],"scroll":{"id":51461,"name":"powerful snake skin scroll"},"premium":true,"questStorage":50492,"icon":28},{"id":31,"name":"Basic Dragon Hide","tier":1,"category":6,"description":"Reduces fire damage by 3%.","effects":[{"type":"reduction","combat":"fire","value":3}],"materials":[{"id":5877,"count":20,"name":"green dragon leather"}],"scroll":null,"premium":false,"questStorage":0,"icon":34},{"id":32,"name":"Intricate Dragon Hide","tier":2,"category":6,"description":"Reduces fire damage by 8%.","effects":[{"type":"reduction","combat":"fire","value":8}],"materials":[{"id":5877,"count":20,"name":"green dragon leather"},{"id":16131,"count":10,"name":"blazing bone"}],"scroll":{"id":51729,"name":"intricate dragon hide scroll"},"premium":true,"questStorage":0,"icon":34},{"id":33,"name":"Powerful Dragon Hide","tier":3,"category":6,"description":"Reduces fire damage by 15%.","effects":[{"type":"reduction","combat":"fire","value":15}],"materials":[{"id":5877,"count":20,"name":"green dragon leather"},{"id":16131,"count":10,"name":"blazing bone"},{"id":11658,"count":5,"name":"draken sulphur"}],"scroll":{"id":51449,"name":"powerful dragon hide scroll"},"premium":true,"questStorage":50494,"icon":34},{"id":34,"name":"Basic Quara Scale","tier":1,"category":7,"description":"Reduces ice damage by 3%.","effects":[{"type":"reduction","combat":"ice","value":3}],"materials":[{"id":10295,"count":25,"name":"winter wolf fur"}],"scroll":null,"premium":false,"questStorage":0,"icon":40},{"id":35,"name":"Intricate Quara Scale","tier":2,"category":7,"description":"Reduces ice damage by 8%.","effects":[{"type":"reduction","combat":"ice","value":8}],"materials":[{"id":10295,"count":25,"name":"winter wolf fur"},{"id":10307,"count":15,"name":"thick fur"}],"scroll":{"id":51737,"name":"intricate quara scale scroll"},"premium":true,"questStorage":0,"icon":40},{"id":36,"name":"Powerful Quara Scale","tier":3,"category":7,"description":"Reduces ice damage by 15%.","effects":[{"type":"reduction","combat":"ice","value":15}],"materials":[{"id":10295,"count":25,"name":"winter wolf fur"},{"id":10307,"count":15,"name":"thick fur"},{"id":14012,"count":10,"name":"deepling warts"}],"scroll":{"id":51457,"name":"powerful quara scale scroll"},"premium":true,"questStorage":50496,"icon":40},{"id":37,"name":"Basic Cloud Fabric","tier":1,"category":8,"description":"Reduces energy damage by 3%.","effects":[{"type":"reduction","combat":"energy","value":3}],"materials":[{"id":9644,"count":20,"name":"wyvern talisman"}],"scroll":null,"premium":false,"questStorage":0,"icon":31},{"id":38,"name":"Intricate Cloud Fabric","tier":2,"category":8,"description":"Reduces energy damage by 8%.","effects":[{"type":"reduction","combat":"energy","value":8}],"materials":[{"id":9644,"count":20,"name":"wyvern talisman"},{"id":14079,"count":15,"name":"crawler head plating"}],"scroll":{"id":51727,"name":"intricate cloud fabric scroll"},"premium":true,"questStorage":0,"icon":31},{"id":39,"name":"Powerful Cloud Fabric","tier":3,"category":8,"description":"Reduces energy damage by 15%.","effects":[{"type":"reduction","combat":"energy","value":15}],"materials":[{"id":9644,"count":20,"name":"wyvern talisman"},{"id":14079,"count":15,"name":"crawler head plating"},{"id":9665,"count":10,"name":"wyrm scale"}],"scroll":{"id":51447,"name":"powerful cloud fabric scroll"},"premium":true,"questStorage":50490,"icon":31},{"id":40,"name":"Basic Demon Presence","tier":1,"category":9,"description":"Reduces holy damage by 3%.","effects":[{"type":"reduction","combat":"holy","value":3}],"materials":[{"id":9639,"count":25,"name":"cultish robe"}],"scroll":null,"premium":false,"questStorage":0,"icon":37},{"id":41,"name":"Intricate Demon Presence","tier":2,"category":9,"description":"Reduces holy damage by 8%.","effects":[{"type":"reduction","combat":"holy","value":8}],"materials":[{"id":9639,"count":25,"name":"cultish robe"},{"id":9638,"count":25,"name":"cultish mask"}],"scroll":{"id":51728,"name":"intricate demon presence scroll"},"premium":true,"questStorage":0,"icon":37},{"id":42,"name":"Powerful Demon Presence","tier":3,"category":9,"description":"Reduces holy damage by 15%.","effects":[{"type":"reduction","combat":"holy","value":15}],"materials":[{"id":9639,"count":25,"name":"cultish robe"},{"id":9638,"count":25,"name":"cultish mask"},{"id":10304,"count":20,"name":"hellspawn tail"}],"scroll":{"id":51448,"name":"powerful demon presence scroll"},"premium":true,"questStorage":50498,"icon":37},{"id":43,"name":"Basic Swiftness","tier":1,"category":10,"description":"Raises walking speed by 10.","effects":[{"type":"speed","value":10}],"materials":[{"id":17458,"count":15,"name":"damselfly wing"}],"scroll":null,"premium":false,"questStorage":0,"icon":73},{"id":44,"name":"Intricate Swiftness","tier":2,"category":10,"description":"Raises walking speed by 15.","effects":[{"type":"speed","value":15}],"materials":[{"id":17458,"count":15,"name":"damselfly wing"},{"id":10302,"count":25,"name":"compass"}],"scroll":{"id":51743,"name":"intricate swiftness scroll"},"premium":true,"questStorage":0,"icon":73},{"id":45,"name":"Powerful Swiftness","tier":3,"category":10,"description":"Raises walking speed by 30.","effects":[{"type":"speed","value":30}],"materials":[{"id":17458,"count":15,"name":"damselfly wing"},{"id":10302,"count":25,"name":"compass"},{"id":14081,"count":20,"name":"waspoid wing"}],"scroll":{"id":51463,"name":"powerful swiftness scroll"},"premium":true,"questStorage":50490,"icon":73},{"id":46,"name":"Basic Vibrancy","tier":1,"category":19,"description":"Removes paralysis with a chance of 15% and always deflects PvP paralysis upon additional paralyse attacks.","effects":[{"type":"paralysis","chance":15,"pvpDeflect":1}],"materials":[{"id":22053,"count":20,"name":"wereboar hooves"}],"scroll":null,"premium":false,"questStorage":0,"icon":79},{"id":47,"name":"Intricate Vibrancy","tier":2,"category":19,"description":"Removes paralysis with a chance of 25% and always deflects PvP paralysis upon additional paralyse attacks.","effects":[{"type":"paralysis","chance":25,"pvpDeflect":1}],"materials":[{"id":22053,"count":20,"name":"wereboar hooves"},{"id":23507,"count":15,"name":"crystallized anger"}],"scroll":null,"premium":true,"questStorage":0,"icon":79},{"id":48,"name":"Powerful Vibrancy","tier":3,"category":19,"description":"Removes paralysis with a chance of 50% and always deflects PvP paralysis upon additional paralyse attacks.","effects":[{"type":"paralysis","chance":50,"pvpDeflect":1}],"materials":[{"id":22053,"count":20,"name":"wereboar hooves"},{"id":23507,"count":15,"name":"crystallized anger"},{"id":28567,"count":5,"name":"quill"}],"scroll":null,"premium":true,"questStorage":0,"icon":79},{"id":49,"name":"Basic Chop","tier":1,"category":11,"description":"Raises axe fighting skill by 1.","effects":[{"type":"skill","value":"axe","bonus":1}],"materials":[{"id":10196,"count":20,"name":"orc tooth"}],"scroll":null,"premium":false,"questStorage":0,"icon":52},{"id":50,"name":"Intricate Chop","tier":2,"category":11,"description":"Raises axe fighting skill by 2.","effects":[{"type":"skill","value":"axe","bonus":2}],"materials":[{"id":10196,"count":20,"name":"orc tooth"},{"id":11447,"count":25,"name":"battle stone"}],"scroll":{"id":51726,"name":"intricate chop scroll"},"premium":true,"questStorage":0,"icon":52},{"id":51,"name":"Powerful Chop","tier":3,"category":11,"description":"Raises axe fighting skill by 4.","effects":[{"type":"skill","value":"axe","bonus":4}],"materials":[{"id":10196,"count":20,"name":"orc tooth"},{"id":11447,"count":25,"name":"battle stone"},{"id":21200,"count":20,"name":"moohtant horn"}],"scroll":{"id":51446,"name":"powerful chop scroll"},"premium":true,"questStorage":50492,"icon":52},{"id":52,"name":"Basic Slash","tier":1,"category":12,"description":"Raises sword fighting skill by 1.","effects":[{"type":"skill","value":"sword","bonus":1}],"materials":[{"id":9691,"count":25,"name":"lion's mane"}],"scroll":null,"premium":false,"questStorage":0,"icon":70},{"id":53,"name":"Intricate Slash","tier":2,"category":12,"description":"Raises sword fighting skill by 2.","effects":[{"type":"skill","value":"sword","bonus":2}],"materials":[{"id":9691,"count":25,"name":"lion's mane"},{"id":21202,"count":25,"name":"mooh'tah shell"}],"scroll":{"id":51740,"name":"intricate slash scroll"},"premium":true,"questStorage":0,"icon":70},{"id":54,"name":"Powerful Slash","tier":3,"category":12,"description":"Raises sword fighting skill by 4.","effects":[{"type":"skill","value":"sword","bonus":4}],"materials":[{"id":9691,"count":25,"name":"lion's mane"},{"id":21202,"count":25,"name":"mooh'tah shell"},{"id":9654,"count":5,"name":"war crystal"}],"scroll":{"id":51460,"name":"powerful slash scroll"},"premium":true,"questStorage":50492,"icon":70},{"id":55,"name":"Basic Bash","tier":1,"category":13,"description":"Raises club fighting skill by 1.","effects":[{"type":"skill","value":"club","bonus":1}],"materials":[{"id":9657,"count":20,"name":"cyclops toe"}],"scroll":null,"premium":false,"questStorage":0,"icon":55},{"id":56,"name":"Intricate Bash","tier":2,"category":13,"description":"Raises club fighting skill by 2.","effects":[{"type":"skill","value":"club","bonus":2}],"materials":[{"id":9657,"count":20,"name":"cyclops toe"},{"id":22189,"count":15,"name":"ogre nose ring"}],"scroll":{"id":51724,"name":"intricate bash scroll"},"premium":true,"questStorage":0,"icon":55},{"id":57,"name":"Powerful Bash","tier":3,"category":13,"description":"Raises club fighting skill by 4.","effects":[{"type":"skill","value":"club","bonus":4}],"materials":[{"id":9657,"count":20,"name":"cyclops toe"},{"id":22189,"count":15,"name":"ogre nose ring"},{"id":10405,"count":10,"name":"warmaster's wristguards"}],"scroll":{"id":51444,"name":"powerful bash scroll"},"premium":true,"questStorage":50492,"icon":55},{"id":58,"name":"Basic Precision","tier":1,"category":15,"description":"Raises distance fighting skill by 1.","effects":[{"type":"skill","value":"distance","bonus":1}],"materials":[{"id":11464,"count":25,"name":"elven scouting glass"}],"scroll":null,"premium":false,"questStorage":0,"icon":58},{"id":59,"name":"Intricate Precision","tier":2,"category":15,"description":"Raises distance fighting skill by 2.","effects":[{"type":"skill","value":"distance","bonus":2}],"materials":[{"id":11464,"count":25,"name":"elven scouting glass"},{"id":18994,"count":20,"name":"elven hoof"}],"scroll":{"id":51735,"name":"intricate precision scroll"},"premium":true,"questStorage":0,"icon":58},{"id":60,"name":"Powerful Precision","tier":3,"category":15,"description":"Raises distance fighting skill by 4.","effects":[{"type":"skill","value":"distance","bonus":4}],"materials":[{"id":11464,"count":25,"name":"elven scouting glass"},{"id":18994,"count":20,"name":"elven hoof"},{"id":10298,"count":10,"name":"metal spike"}],"scroll":{"id":51455,"name":"powerful precision scroll"},"premium":true,"questStorage":50498,"icon":58},{"id":61,"name":"Basic Blockade","tier":1,"category":14,"description":"Raises shielding skill by 1.","effects":[{"type":"skill","value":"shield","bonus":1}],"materials":[{"id":9641,"count":20,"name":"piece of scarab shell"}],"scroll":null,"premium":false,"questStorage":0,"icon":67},{"id":62,"name":"Intricate Blockade","tier":2,"category":14,"description":"Raises shielding skill by 2.","effects":[{"type":"skill","value":"shield","bonus":2}],"materials":[{"id":9641,"count":20,"name":"piece of scarab shell"},{"id":11703,"count":25,"name":"brimstone shell"}],"scroll":{"id":51725,"name":"intricate blockade scroll"},"premium":true,"questStorage":0,"icon":67},{"id":63,"name":"Powerful Blockade","tier":3,"category":14,"description":"Raises shielding skill by 4.","effects":[{"type":"skill","value":"shield","bonus":4}],"materials":[{"id":9641,"count":20,"name":"piece of scarab shell"},{"id":11703,"count":25,"name":"brimstone shell"},{"id":20199,"count":25,"name":"frazzle skin"}],"scroll":{"id":51445,"name":"powerful blockade scroll"},"premium":true,"questStorage":50496,"icon":67},{"id":64,"name":"Basic Epiphany","tier":1,"category":16,"description":"Raises magic level by 1.","effects":[{"type":"skill","value":"magicpoints","bonus":1}],"materials":[{"id":9635,"count":25,"name":"elvish talisman"}],"scroll":null,"premium":false,"questStorage":0,"icon":64},{"id":65,"name":"Intricate Epiphany","tier":2,"category":16,"description":"Raises magic level by 2.","effects":[{"type":"skill","value":"magicpoints","bonus":2}],"materials":[{"id":9635,"count":25,"name":"elvish talisman"},{"id":11452,"count":15,"name":"broken shamanic staff"}],"scroll":{"id":51731,"name":"intricate epiphany scroll"},"premium":true,"questStorage":0,"icon":64},{"id":66,"name":"Powerful Epiphany","tier":3,"category":16,"description":"Raises magic level by 4.","effects":[{"type":"skill","value":"magicpoints","bonus":4}],"materials":[{"id":9635,"count":25,"name":"elvish talisman"},{"id":11452,"count":15,"name":"broken shamanic staff"},{"id":10309,"count":15,"name":"strand of medusa hair"}],"scroll":{"id":51451,"name":"powerful epiphany scroll"},"premium":true,"questStorage":50501,"icon":64},{"id":67,"name":"Basic Punch","tier":1,"category":18,"description":"Raises fist fighting skill by 1.","effects":[{"type":"skill","value":"fist","bonus":1}],"materials":[{"id":9690,"count":20,"name":"ghostly tissue"}],"scroll":null,"premium":false,"questStorage":0,"icon":61},{"id":68,"name":"Intricate Punch","tier":2,"category":18,"description":"Raises fist fighting skill by 2.","effects":[{"type":"skill","value":"fist","bonus":2}],"materials":[{"id":10281,"count":25,"name":"tarantula egg"},{"id":11489,"count":20,"name":"mantassin tail"}],"scroll":{"id":51736,"name":"intricate punch scroll"},"premium":true,"questStorage":0,"icon":61},{"id":69,"name":"Powerful Punch","tier":3,"category":18,"description":"Raises fist fighting skill by 4.","effects":[{"type":"skill","value":"fist","bonus":4}],"materials":[{"id":10281,"count":25,"name":"tarantula egg"},{"id":11489,"count":20,"name":"mantassin tail"},{"id":40529,"count":15,"name":"gold-brocaded cloth"}],"scroll":{"id":51456,"name":"powerful punch scroll"},"premium":true,"questStorage":50492,"icon":61},{"id":70,"name":"Basic Featherweight","tier":1,"category":17,"description":"Raises capacity by 3.","effects":[{"type":"capacity","value":3}],"materials":[{"id":25694,"count":20,"name":"fairy wings"}],"scroll":null,"premium":false,"questStorage":0,"icon":76},{"id":71,"name":"Intricate Featherweight","tier":2,"category":17,"description":"Raises capacity by 8.","effects":[{"type":"capacity","value":8}],"materials":[{"id":25694,"count":20,"name":"fairy wings"},{"id":25702,"count":10,"name":"little bowl of myrrh"}],"scroll":{"id":51732,"name":"intricate featherweight scroll"},"premium":true,"questStorage":0,"icon":76},{"id":72,"name":"Powerful Featherweight","tier":3,"category":17,"description":"Raises capacity by 15.","effects":[{"type":"capacity","value":15}],"materials":[{"id":25694,"count":20,"name":"fairy wings"},{"id":25702,"count":10,"name":"little bowl of myrrh"},{"id":20205,"count":5,"name":"goosebump leather"}],"scroll":{"id":51452,"name":"powerful featherweight scroll"},"premium":true,"questStorage":0,"icon":76}],"compatibility":{"813":{"slots":1,"types":{"19":3}},"818":{"slots":1,"types":{"10":3,"19":3}},"819":{"slots":1,"types":{"19":3}},"820":{"slots":1,"types":{"10":3,"19":3}},"2854":{"slots":1,"types":{"17":3}},"2865":{"slots":1,"types":{"17":3}},"2866":{"slots":1,"types":{"17":3}},"2867":{"slots":1,"types":{"17":3}},"2868":{"slots":1,"types":{"17":3}},"2869":{"slots":1,"types":{"17":3}},"2870":{"slots":1,"types":{"17":3}},"2871":{"slots":1,"types":{"17":3}},"2872":{"slots":1,"types":{"17":3}},"3022":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"3059":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3075":{"slots":2,"types":{"1":3,"2":3,"16":3}},"3079":{"slots":1,"types":{"10":10,"19":3}},"3210":{"slots":1,"types":{"2":3,"16":3}},"3244":{"slots":1,"types":{"17":3}},"3253":{"slots":1,"types":{"17":3}},"3264":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"3271":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"3279":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"3281":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"3288":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"3295":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"3301":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"3302":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"3303":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"3309":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"3311":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"3312":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"3315":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"3317":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"3318":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"3319":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"3323":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"3324":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"3326":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"3331":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"3332":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"3333":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"3335":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"3339":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"3340":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"3341":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"3342":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"3344":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"3349":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"3358":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"3360":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"3365":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"3366":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"3369":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"3370":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"3380":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"3381":{"slots":1,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"3385":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"3386":{"slots":1,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"3387":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"3388":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"3391":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"3392":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"3393":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"3394":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"3396":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"3397":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"3399":{"slots":3,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"3404":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"3408":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"3409":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3414":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3416":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3418":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3419":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3420":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3422":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3424":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3428":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3431":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3433":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3434":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3435":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3436":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3437":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3439":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3442":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3444":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"3550":{"slots":1,"types":{"10":3}},"3551":{"slots":1,"types":{"10":3,"19":3}},"3552":{"slots":1,"types":{"10":3,"19":3}},"3553":{"slots":1,"types":{"10":3,"19":3}},"3554":{"slots":1,"types":{"10":3,"19":3}},"3555":{"slots":1,"types":{"10":3,"19":3}},"3556":{"slots":1,"types":{"10":3,"19":3}},"3567":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"3573":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"4033":{"slots":1,"types":{"19":3}},"5461":{"slots":1,"types":{"10":3,"19":3}},"5741":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"5801":{"slots":1,"types":{"17":3}},"5926":{"slots":1,"types":{"17":3}},"5949":{"slots":1,"types":{"17":3}},"6390":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"6432":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"6527":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"6553":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"7342":{"slots":1,"types":{"17":3}},"7380":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"7382":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"7383":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"7384":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"7385":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"7389":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"7391":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"7392":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"7402":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"7403":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"7404":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"7405":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"7406":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"7407":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"7408":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"7410":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"7412":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"7414":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"7415":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"7416":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"7417":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"7418":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"7419":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"7421":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"7423":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"7424":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"7426":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"7429":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"7430":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"7431":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"7434":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"7435":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"7437":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"7438":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"7451":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"7452":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"7453":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"7455":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"7456":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"7457":{"slots":1,"types":{"19":3}},"7458":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"7460":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"7463":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"7992":{"slots":2,"types":{"2":3,"16":3}},"8021":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"8022":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"8023":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"8024":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"8025":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"8026":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"8027":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"8029":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"8060":{"slots":1,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"8063":{"slots":1,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"8072":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"8073":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"8082":{"slots":2,"types":{"1":3,"2":3,"16":3}},"8083":{"slots":2,"types":{"1":3,"2":3,"16":3}},"8092":{"slots":2,"types":{"1":3,"2":3,"16":3}},"8093":{"slots":2,"types":{"1":3,"2":3,"16":3}},"8094":{"slots":2,"types":{"1":3,"2":3,"16":3}},"8096":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"8097":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"8098":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"8100":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"8101":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"8102":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"8103":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"8860":{"slots":1,"types":{"17":3}},"8864":{"slots":1,"types":{"2":3,"16":3}},"9017":{"slots":1,"types":{"10":3,"19":3}},"9103":{"slots":1,"types":{"2":3,"16":3}},"9372":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"9374":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"9377":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"9378":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"9379":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"9380":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"9381":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"9382":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"9601":{"slots":1,"types":{"17":3}},"9602":{"slots":1,"types":{"17":3}},"9604":{"slots":1,"types":{"17":3}},"9605":{"slots":1,"types":{"17":3}},"9653":{"slots":1,"types":{"2":3,"16":3}},"10200":{"slots":1,"types":{"10":3,"19":3}},"10201":{"slots":1,"types":{"10":3,"19":3}},"10202":{"slots":1,"types":{"17":3}},"10323":{"slots":1,"types":{"19":3}},"10324":{"slots":1,"types":{"17":3}},"10326":{"slots":1,"types":{"17":3}},"10327":{"slots":1,"types":{"17":3}},"10346":{"slots":1,"types":{"17":3}},"10385":{"slots":1,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"10386":{"slots":1,"types":{"19":3}},"10388":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"10389":{"slots":2,"types":{"1":3,"2":3,"3":3,"18":3}},"10390":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"10391":{"slots":2,"types":{"1":3,"2":3,"3":3,"18":3}},"10392":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"10406":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"10451":{"slots":1,"types":{"2":3,"16":3}},"11651":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"11657":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"11688":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"11689":{"slots":1,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"11692":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"11693":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"13993":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"13994":{"slots":2,"types":{"1":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"13997":{"slots":1,"types":{"19":3}},"13998":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"14000":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"14001":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"14040":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"14042":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"14088":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"14089":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"14246":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"14248":{"slots":1,"types":{"17":3}},"14249":{"slots":1,"types":{"17":3}},"14250":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"14674":{"slots":1,"types":{"17":3}},"14768":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"16099":{"slots":1,"types":{"17":3}},"16100":{"slots":1,"types":{"17":3}},"16110":{"slots":1,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"16112":{"slots":1,"types":{"10":3,"19":3}},"16161":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"16162":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"16164":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"16175":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"17813":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"17828":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"17852":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"19159":{"slots":1,"types":{"17":3}},"19356":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"19358":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"19362":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"19363":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"19373":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"19374":{"slots":1,"types":{"10":3,"19":3}},"20065":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"20066":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"20068":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"20069":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"20071":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"20072":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"20074":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"20075":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"20077":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"20078":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"20080":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"20081":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"20083":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"20084":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"20086":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"20087":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"20089":{"slots":1,"types":{"4":3,"9":3,"14":3}},"20090":{"slots":1,"types":{"4":3,"9":3,"14":3}},"20347":{"slots":1,"types":{"17":3}},"21166":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"21167":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"21169":{"slots":1,"types":{"10":3,"19":3}},"21172":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"21292":{"slots":1,"types":{"17":3}},"21295":{"slots":1,"types":{"17":3}},"21981":{"slots":1,"types":{"19":3}},"22084":{"slots":1,"types":{"17":3}},"22086":{"slots":1,"types":{"10":3,"19":3}},"22183":{"slots":2,"types":{"1":3,"2":3,"16":3}},"22192":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"22726":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"22727":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"22754":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"22755":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"22756":{"slots":1,"types":{"10":3,"19":3}},"22758":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"22762":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"22866":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"22867":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"23525":{"slots":1,"types":{"17":3}},"24393":{"slots":1,"types":{"17":3}},"24395":{"slots":1,"types":{"17":3}},"25699":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"25700":{"slots":2,"types":{"1":3,"2":3,"16":3}},"27449":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"27450":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"27451":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"27452":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"27453":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"27454":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"27455":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"27456":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"27457":{"slots":2,"types":{"1":3,"2":3,"3":3,"16":3}},"27458":{"slots":2,"types":{"1":3,"2":3,"3":3,"16":3}},"27647":{"slots":2,"types":{"2":3,"16":3}},"27648":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"9":3}},"27650":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"27651":{"slots":2,"types":{"1":3,"2":3,"3":3,"12":3}},"28571":{"slots":1,"types":{"17":3}},"28714":{"slots":2,"types":{"2":3,"16":3}},"28715":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3,"16":2}},"28716":{"slots":2,"types":{"1":3,"2":3,"3":3,"16":3}},"28717":{"slots":2,"types":{"1":3,"2":3,"3":3,"16":3}},"28718":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"28719":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"28721":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"28722":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"28723":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"28724":{"slots":2,"types":{"1":3,"2":3,"3":3,"11":3}},"28725":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"28825":{"slots":2,"types":{"1":3,"2":3,"3":3,"16":3}},"28826":{"slots":2,"types":{"1":3,"2":3,"3":3,"16":3}},"28829":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"28830":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"28831":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"28832":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"29417":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"29418":{"slots":1,"types":{"1":3,"4":3,"7":3,"8":3,"9":3}},"29419":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"29420":{"slots":1,"types":{"4":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"29421":{"slots":2,"types":{"1":3,"2":3,"3":3,"12":3}},"29422":{"slots":2,"types":{"1":3,"2":3,"3":3,"12":3}},"29423":{"slots":1,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"9":3}},"29424":{"slots":1,"types":{"10":3,"19":3}},"29425":{"slots":2,"types":{"1":3,"2":3,"3":3,"16":3}},"29426":{"slots":1,"types":{"4":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"29427":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"29430":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"29431":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"9":3,"14":3}},"30197":{"slots":1,"types":{"17":3}},"30393":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"30394":{"slots":1,"types":{"19":3}},"30395":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"30396":{"slots":2,"types":{"1":3,"2":3,"3":3,"11":3}},"30397":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"30398":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"30399":{"slots":2,"types":{"1":3,"2":3,"16":3}},"30400":{"slots":2,"types":{"2":3,"3":3,"16":3}},"31577":{"slots":1,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"31578":{"slots":1,"types":{"1":3,"4":3,"7":3,"8":3,"9":3}},"31579":{"slots":1,"types":{"1":3,"4":3,"5":3,"6":3,"9":3}},"31580":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"31581":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"31582":{"slots":2,"types":{"2":3,"16":3}},"31583":{"slots":1,"types":{"1":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"31614":{"slots":2,"types":{"1":3,"2":3,"3":3,"12":3}},"31617":{"slots":1,"types":{"10":3}},"31625":{"slots":1,"types":{"17":3}},"32616":{"slots":2,"types":{"1":3,"2":3,"3":3,"11":3}},"32619":{"slots":1,"types":{"10":3,"19":3}},"32620":{"slots":1,"types":{"17":3}},"32628":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"34082":{"slots":2,"types":{"1":3,"2":3,"3":3,"12":3}},"34083":{"slots":3,"types":{"1":3,"2":3,"3":3,"12":3}},"34084":{"slots":2,"types":{"1":3,"2":3,"3":3,"11":3}},"34085":{"slots":3,"types":{"1":3,"2":3,"3":3,"11":3}},"34086":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"34087":{"slots":3,"types":{"1":3,"2":3,"3":3,"13":3}},"34088":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"34089":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"34090":{"slots":2,"types":{"2":3,"3":3,"16":3}},"34091":{"slots":2,"types":{"2":3,"3":3,"16":3}},"34094":{"slots":2,"types":{"1":3,"4":3,"5":3,"7":3,"8":3,"9":3}},"34095":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"34096":{"slots":2,"types":{"1":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"34097":{"slots":1,"types":{"10":3,"19":3}},"34098":{"slots":1,"types":{"10":3,"19":3}},"34099":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"34150":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"34151":{"slots":2,"types":{"1":3,"2":3,"16":3}},"34152":{"slots":2,"types":{"2":3,"3":3,"16":3}},"34153":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"34154":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"34155":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"34156":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3,"16":2}},"34157":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"34253":{"slots":2,"types":{"1":3,"2":3,"3":3,"11":3}},"34254":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"35514":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"35515":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"35518":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"35519":{"slots":1,"types":{"10":3,"19":3}},"35520":{"slots":1,"types":{"10":3,"19":3}},"35521":{"slots":2,"types":{"2":3,"3":3,"16":3}},"35522":{"slots":2,"types":{"2":3,"3":3,"16":3}},"36656":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"36657":{"slots":2,"types":{"1":3,"2":3,"3":3,"12":3}},"36658":{"slots":2,"types":{"1":3,"2":3,"3":3,"12":3}},"36659":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"36660":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"36661":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"36662":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"36663":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"36664":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"36665":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"36668":{"slots":2,"types":{"2":3,"3":3,"16":3}},"36669":{"slots":2,"types":{"2":3,"3":3,"16":3}},"36670":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"36671":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"36672":{"slots":1,"types":{"4":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"36673":{"slots":1,"types":{"4":3,"5":3,"7":3,"8":3,"9":3,"14":3}},"36674":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"36675":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"37536":{"slots":1,"types":{"17":3}},"37608":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"37609":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3}},"37610":{"slots":1,"types":{"10":3,"19":3}},"39147":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"39148":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3,"16":2}},"39149":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3,"16":2}},"39151":{"slots":2,"types":{"2":3,"14":3,"16":3}},"39152":{"slots":1,"types":{"4":3,"5":3,"7":3,"8":3,"9":3,"14":3}},"39153":{"slots":2,"types":{"2":3,"14":3,"16":3}},"39154":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"9":3,"14":3}},"39155":{"slots":2,"types":{"1":3,"2":3,"3":3,"12":3}},"39156":{"slots":2,"types":{"1":3,"2":3,"3":3,"11":3}},"39157":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"39158":{"slots":1,"types":{"10":3,"19":3}},"39159":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"39161":{"slots":1,"types":{"10":3,"19":3}},"39162":{"slots":2,"types":{"1":3,"2":3,"3":3,"16":3}},"39163":{"slots":2,"types":{"1":3,"2":3,"3":3,"16":3}},"39164":{"slots":1,"types":{"1":3,"4":3,"7":3,"8":3,"9":3}},"39165":{"slots":1,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"39693":{"slots":1,"types":{"17":3}},"39754":{"slots":1,"types":{"17":3}},"40588":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3,"16":2}},"40591":{"slots":2,"types":{"1":3,"4":3,"5":3,"7":3,"8":3,"9":3}},"40592":{"slots":1,"types":{"10":3,"19":3}},"40593":{"slots":1,"types":{"10":3,"19":3}},"40594":{"slots":1,"types":{"4":3,"5":3,"7":3,"8":3,"9":3,"14":3}},"43864":{"slots":2,"types":{"1":3,"2":3,"3":3,"12":3}},"43865":{"slots":2,"types":{"1":3,"2":3,"3":3,"12":3}},"43866":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"43867":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"43868":{"slots":2,"types":{"1":3,"2":3,"3":3,"11":3}},"43869":{"slots":2,"types":{"1":3,"2":3,"3":3,"11":3}},"43870":{"slots":3,"types":{"1":3,"2":3,"3":3,"12":3}},"43871":{"slots":3,"types":{"1":3,"2":3,"3":3,"12":3}},"43872":{"slots":3,"types":{"1":3,"2":3,"3":3,"13":3}},"43873":{"slots":3,"types":{"1":3,"2":3,"3":3,"13":3}},"43874":{"slots":3,"types":{"1":3,"2":3,"3":3,"11":3}},"43875":{"slots":3,"types":{"1":3,"2":3,"3":3,"11":3}},"43877":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"43878":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"43879":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"43880":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"43882":{"slots":2,"types":{"2":3,"3":3,"16":3}},"43883":{"slots":2,"types":{"2":3,"3":3,"16":3}},"43884":{"slots":1,"types":{"10":10,"19":3}},"43885":{"slots":2,"types":{"2":3,"3":3,"16":3}},"43886":{"slots":2,"types":{"2":3,"3":3,"16":3}},"43887":{"slots":1,"types":{"10":10,"19":3}},"44619":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"44620":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"44621":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"44622":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"44623":{"slots":1,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"44624":{"slots":1,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"44636":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3,"16":2}},"44637":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3,"16":2}},"44648":{"slots":1,"types":{"10":3,"19":3}},"44649":{"slots":1,"types":{"10":3,"19":3}},"45639":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"9":3,"14":3}},"45640":{"slots":1,"types":{"4":3,"5":3,"7":3,"8":3,"9":3,"14":3}},"45643":{"slots":1,"types":{"4":3,"5":3,"7":3,"8":3,"9":3,"14":3}},"47368":{"slots":2,"types":{"1":3,"2":3,"3":3,"12":3}},"47369":{"slots":2,"types":{"1":3,"2":3,"3":3,"11":3}},"47370":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"47371":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"47372":{"slots":2,"types":{"2":3,"3":3,"16":3}},"47373":{"slots":2,"types":{"2":3,"3":3,"16":3}},"47374":{"slots":2,"types":{"1":3,"2":3,"3":3,"12":3}},"47375":{"slots":2,"types":{"1":3,"2":3,"3":3,"11":3}},"47376":{"slots":2,"types":{"1":3,"2":3,"3":3,"13":3}},"47377":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"48114":{"slots":1,"types":{"17":3}},"49520":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3}},"49522":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3}},"49523":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3}},"49524":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3}},"49525":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3}},"49526":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3}},"49527":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3}},"49528":{"slots":2,"types":{"1":3,"2":3,"3":3}},"49529":{"slots":2,"types":{"1":3,"2":3,"3":3}},"49530":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3}},"49531":{"slots":2,"types":{"2":3}},"49532":{"slots":2,"types":{"2":3,"16":3}},"49533":{"slots":2,"types":{"2":3,"16":3}},"49534":{"slots":2,"types":{"2":3,"16":3}},"49858":{"slots":2,"types":{"0":3,"1":3,"2":3}},"49859":{"slots":3,"types":{"0":3,"2":3,"3":3}},"49860":{"slots":2,"types":{"0":3,"1":3,"3":3}},"49861":{"slots":3,"types":{"0":3,"1":3,"2":3}},"49862":{"slots":2,"types":{"0":3,"2":3,"3":3}},"49863":{"slots":3,"types":{"0":3,"1":3,"3":3}},"49864":{"slots":1,"types":{"0":3,"1":3,"2":3}},"49865":{"slots":1,"types":{"0":3,"2":3,"3":3}},"49866":{"slots":1,"types":{"0":3,"1":3,"3":3}},"49867":{"slots":1,"types":{"0":3,"1":3,"2":3}},"49868":{"slots":1,"types":{"0":3,"2":3,"3":3}},"49869":{"slots":1,"types":{"0":3,"1":3,"3":3}},"49870":{"slots":1,"types":{"0":3,"1":3,"2":3}},"49871":{"slots":1,"types":{"0":3,"2":3,"3":3}},"49872":{"slots":1,"types":{"0":3,"1":3,"3":3}},"49873":{"slots":1,"types":{"0":3,"1":3,"2":3}},"49874":{"slots":1,"types":{"0":3,"2":3,"3":3}},"49875":{"slots":1,"types":{"0":3,"1":3,"3":3}},"49876":{"slots":1,"types":{"0":3,"1":3,"2":3}},"49877":{"slots":1,"types":{"0":3,"2":3,"3":3}},"49878":{"slots":1,"types":{"0":3,"1":3,"3":3}},"49879":{"slots":1,"types":{"0":3,"1":3,"2":3}},"49880":{"slots":1,"types":{"0":3,"2":3,"3":3}},"49881":{"slots":1,"types":{"0":3,"1":3,"3":3}},"49882":{"slots":1,"types":{"1":3,"2":3}},"49883":{"slots":1,"types":{"2":3,"3":3}},"49884":{"slots":1,"types":{"1":3,"3":3}},"49885":{"slots":1,"types":{"1":3,"2":3}},"49886":{"slots":1,"types":{"2":3,"3":3}},"49887":{"slots":1,"types":{"1":3,"3":3}},"50157":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50158":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50159":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50160":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50161":{"slots":2,"types":{"1":3,"2":3,"3":3,"18":3}},"50162":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50164":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50165":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50167":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50168":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50169":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50170":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50176":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50183":{"slots":1,"types":{"1":3,"2":3,"3":3,"18":3}},"50185":{"slots":1,"types":{"1":3,"2":3,"3":3,"18":3}},"50188":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"50189":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"50190":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"50193":{"slots":1,"types":{"2":3,"14":3,"16":2,"18":3}},"50239":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50240":{"slots":1,"types":{"10":3,"19":3}},"50250":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50251":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50252":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50253":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50254":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"50255":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"50260":{"slots":1,"types":{"1":3,"2":3,"3":3,"18":3}},"50261":{"slots":1,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"50262":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"50264":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"50266":{"slots":1,"types":{"10":3}},"50268":{"slots":1,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"50270":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50272":{"slots":1,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"50274":{"slots":1,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"50276":{"slots":1,"types":{"1":3,"2":3,"3":3,"18":3}},"50289":{"slots":1,"types":{"10":3,"19":3}},"50290":{"slots":1,"types":{"10":3,"19":3}},"50291":{"slots":1,"types":{"10":3,"19":3}},"51260":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"8":3,"9":3}},"51261":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"8":3,"9":3}},"51263":{"slots":1,"types":{"1":3,"4":3,"6":3,"7":3,"8":3,"9":3}},"51264":{"slots":1,"types":{"1":3,"4":3,"5":3,"6":3,"8":3,"9":3}},"51268":{"slots":1,"types":{"10":3}},"51269":{"slots":1,"types":{"10":3}},"51295":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"8":3,"9":3}},"51304":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3}},"51305":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"51307":{"slots":1,"types":{"10":3,"19":3}},"51308":{"slots":2,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"52332":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"15":3}},"52333":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"11":3}},"52334":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"13":3}},"52335":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"18":3}},"52336":{"slots":2,"types":{"1":3,"2":3,"3":3,"16":3}},"52337":{"slots":2,"types":{"1":3,"2":3,"3":3,"16":3}},"52338":{"slots":3,"types":{"0":3,"1":3,"2":3,"3":3,"12":3}},"52348":{"slots":2,"types":{"2":3,"11":3,"12":3,"13":3,"14":3,"15":3,"16":3}},"52349":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"52350":{"slots":2,"types":{"1":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3}},"52352":{"slots":1,"types":{"10":2}},"52353":{"slots":1,"types":{"10":3}},"52354":{"slots":1,"types":{"10":3}},"52355":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"52356":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"52357":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}},"52649":{"slots":1,"types":{"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"14":3}}}}
VORVIK_DATA_IMBUEMENTS_END */

/* VORVIK_DATA_BESTIARY_B_BEGIN
[{"name":"Abyssal Calamary","lookType":451,"lookColors":null,"hp":300,"xp":200,"speed":140,"armor":12,"defense":13,"elements":{"PHYSICALDAMAGE":-5,"ENERGYDAMAGE":-5,"EARTHDAMAGE":100,"FIREDAMAGE":100,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":100,"ICEDAMAGE":0,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":3581,"name":"shrimp","chance":9680,"max":1},{"id":3578,"name":"fish","chance":10770,"max":1},{"id":3027,"name":"black pearl","chance":1500,"max":1},{"id":3026,"name":"white pearl","chance":830,"max":1},{"id":3029,"name":"small sapphire","chance":250,"max":3},{"id":3030,"name":"small ruby","chance":500,"max":3},{"id":3033,"name":"small amethyst","chance":750,"max":3}],"missing":0,"source":"data-otservbr-global/monster/aquatics/abyssal_calamary.lua","originalBestiary":{"first":25,"second":250,"total":500,"stars":2},"referenceOnly":true},{"name":"Calamary","lookType":451,"lookColors":null,"hp":75,"xp":0,"speed":100,"armor":13,"defense":5,"elements":{"PHYSICALDAMAGE":-5,"ENERGYDAMAGE":-5,"EARTHDAMAGE":100,"FIREDAMAGE":100,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":100,"ICEDAMAGE":0,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":3581,"name":"shrimp","chance":12270,"max":2}],"missing":0,"source":"data-otservbr-global/monster/aquatics/calamary.lua","originalBestiary":{"first":25,"second":250,"total":500,"stars":2},"referenceOnly":true},{"name":"Crustacea Gigantica","lookType":383,"lookColors":null,"hp":1600,"xp":1800,"speed":240,"armor":40,"defense":45,"elements":{"PHYSICALDAMAGE":20,"ENERGYDAMAGE":-5,"EARTHDAMAGE":0,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":100,"HOLYDAMAGE":0,"DEATHDAMAGE":10},"loot":[{"id":3031,"name":"gold coin","chance":96000,"max":100},{"id":3031,"name":"gold coin","chance":56000,"max":75},{"id":237,"name":"strong mana potion","chance":8885,"max":1},{"id":236,"name":"strong health potion","chance":3880,"max":1},{"id":12317,"name":"giant crab pincer","chance":5000,"max":2},{"id":3098,"name":"ring of healing","chance":3000,"max":1},{"id":238,"name":"great mana potion","chance":1220,"max":1}],"missing":0,"source":"data-otservbr-global/monster/aquatics/crustacea_gigantica.lua","originalBestiary":{"first":2,"second":3,"total":5,"stars":3},"referenceOnly":true},{"name":"Deepsea Blood Crab","lookType":200,"lookColors":null,"hp":320,"xp":180,"speed":190,"armor":28,"defense":28,"elements":{"PHYSICALDAMAGE":5,"ENERGYDAMAGE":-5,"EARTHDAMAGE":100,"FIREDAMAGE":-10,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":100,"ICEDAMAGE":100,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":3031,"name":"gold coin","chance":87000,"max":20},{"id":3578,"name":"fish","chance":10450,"max":1},{"id":9633,"name":"bloody pincers","chance":6980,"max":1},{"id":3358,"name":"chain armor","chance":5020,"max":1},{"id":3372,"name":"brass legs","chance":2720,"max":1},{"id":3026,"name":"white pearl","chance":620,"max":1}],"missing":0,"source":"data-otservbr-global/monster/aquatics/deepsea_blood_crab.lua","originalBestiary":{"first":25,"second":250,"total":500,"stars":2},"referenceOnly":true},{"name":"Fish","lookType":455,"lookColors":null,"hp":25,"xp":0,"speed":70,"armor":9,"defense":5,"elements":{"PHYSICALDAMAGE":-5,"ENERGYDAMAGE":-5,"EARTHDAMAGE":100,"FIREDAMAGE":100,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":100,"ICEDAMAGE":0,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[],"missing":0,"source":"data-otservbr-global/monster/aquatics/fish.lua","originalBestiary":{"first":10,"second":100,"total":250,"stars":1},"referenceOnly":true},{"name":"Jellyfish","lookType":452,"lookColors":null,"hp":55,"xp":0,"speed":84,"armor":11,"defense":10,"elements":{"PHYSICALDAMAGE":-5,"ENERGYDAMAGE":-5,"EARTHDAMAGE":100,"FIREDAMAGE":100,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":100,"ICEDAMAGE":0,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":3581,"name":"shrimp","chance":8333,"max":2}],"missing":0,"source":"data-otservbr-global/monster/aquatics/jellyfish.lua","originalBestiary":{"first":25,"second":250,"total":500,"stars":2},"referenceOnly":true},{"name":"Manta Ray","lookType":449,"lookColors":null,"hp":680,"xp":125,"speed":84,"armor":42,"defense":15,"elements":{"PHYSICALDAMAGE":5,"ENERGYDAMAGE":-5,"EARTHDAMAGE":100,"FIREDAMAGE":100,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":100,"ICEDAMAGE":25,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":3031,"name":"gold coin","chance":63000,"max":39}],"missing":0,"source":"data-otservbr-global/monster/aquatics/manta_ray.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Northern Pike","lookType":454,"lookColors":null,"hp":95,"xp":0,"speed":105,"armor":9,"defense":5,"elements":{"PHYSICALDAMAGE":-5,"ENERGYDAMAGE":-5,"EARTHDAMAGE":100,"FIREDAMAGE":100,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":100,"ICEDAMAGE":0,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[],"missing":0,"source":"data-otservbr-global/monster/aquatics/northern_pike.lua","originalBestiary":{"first":5,"second":10,"total":25,"stars":0},"referenceOnly":true},{"name":"Quara Looter","lookType":1741,"lookColors":null,"hp":11500,"xp":8650,"speed":210,"armor":95,"defense":95,"elements":{"PHYSICALDAMAGE":5,"ENERGYDAMAGE":-15,"EARTHDAMAGE":-10,"FIREDAMAGE":20,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":10,"DEATHDAMAGE":5},"loot":[{"id":48508,"name":"Amber Souvenir","chance":7040,"max":1},{"id":48509,"name":"Resinous Fish Fin","chance":6460,"max":1},{"id":3039,"name":"red gem","chance":4340,"max":1},{"id":3041,"name":"blue gem","chance":2700,"max":1},{"id":823,"name":"Glacier Kilt","chance":940,"max":1},{"id":13990,"name":"Necklace of the Deep","chance":820,"max":1},{"id":16163,"name":"Crystal Crossbow","chance":470,"max":1},{"id":22727,"name":"Rift Lance","chance":350,"max":1},{"id":11489,"name":"Mantassin Tail","chance":230,"max":1},{"id":3035,"name":"platinum coin","chance":10000,"max":25},{"id":824,"name":"Glacier Robe","chance":1000,"max":1},{"id":45654,"name":"Preserved Light Blue Seed","chance":110,"max":1},{"id":45656,"name":"Preserved Purple Seed","chance":110,"max":1},{"id":45655,"name":"Preserved Violet Seed","chance":110,"max":1}],"missing":0,"source":"data-otservbr-global/monster/aquatics/quara_looter.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Quara Plunderer","lookType":1758,"lookColors":null,"hp":13500,"xp":10800,"speed":205,"armor":90,"defense":95,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":-10,"EARTHDAMAGE":-10,"FIREDAMAGE":20,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":15,"DEATHDAMAGE":10},"loot":[{"id":48508,"name":"Amber Souvenir","chance":7040,"max":1},{"id":48509,"name":"Resinous Fish Fin","chance":6460,"max":1},{"id":3039,"name":"red gem","chance":4940,"max":1},{"id":3041,"name":"blue gem","chance":4900,"max":1},{"id":7407,"name":"Haunted Blade","chance":350,"max":1},{"id":3035,"name":"platinum coin","chance":10000,"max":25}],"missing":0,"source":"data-otservbr-global/monster/aquatics/quara_plunderer.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Quara Raider","lookType":1759,"lookColors":null,"hp":12500,"xp":8150,"speed":215,"armor":95,"defense":95,"elements":{"PHYSICALDAMAGE":10,"ENERGYDAMAGE":-10,"EARTHDAMAGE":-15,"FIREDAMAGE":20,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":10,"DEATHDAMAGE":0},"loot":[{"id":48508,"name":"Amber Souvenir","chance":7330,"max":1},{"id":3039,"name":"red gem","chance":5340,"max":1},{"id":48509,"name":"Resinous Fish Fin","chance":4090,"max":1},{"id":3324,"name":"Skull Staff","chance":1480,"max":1},{"id":3041,"name":"blue gem","chance":1140,"max":1},{"id":824,"name":"Glacier Robe","chance":910,"max":1},{"id":8050,"name":"Crystalline Armor","chance":510,"max":1},{"id":11490,"name":"Quara Pincers","chance":510,"max":1},{"id":7414,"name":"Abyss Hammer","chance":170,"max":1},{"id":45654,"name":"Preserved Light Blue Seed","chance":110,"max":1},{"id":45656,"name":"Preserved Purple Seed","chance":110,"max":1},{"id":3035,"name":"platinum coin","chance":10000,"max":25}],"missing":0,"source":"data-otservbr-global/monster/aquatics/quara_raider.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Shark","lookType":453,"lookColors":null,"hp":1200,"xp":700,"speed":145,"armor":32,"defense":15,"elements":{"PHYSICALDAMAGE":5,"ENERGYDAMAGE":-5,"EARTHDAMAGE":20,"FIREDAMAGE":55,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":100,"ICEDAMAGE":10,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":3031,"name":"gold coin","chance":50000,"max":100},{"id":3031,"name":"gold coin","chance":41000,"max":38},{"id":3578,"name":"fish","chance":25430,"max":4},{"id":14017,"name":"deepling scales","chance":9620,"max":1},{"id":12730,"name":"eye of a deepling","chance":1200,"max":1},{"id":3029,"name":"small sapphire","chance":1090,"max":1},{"id":281,"name":"giant shimmering pearl","chance":390,"max":1},{"id":5895,"name":"fish fin","chance":161,"max":1}],"missing":0,"source":"data-otservbr-global/monster/aquatics/shark.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Agrestic Chicken","lookType":111,"lookColors":null,"hp":15,"xp":0,"speed":64,"armor":1,"defense":5,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":3577,"name":"meat","chance":2120,"max":2},{"id":3606,"name":"egg","chance":980,"max":2},{"id":3492,"name":"worm","chance":11000,"max":3},{"id":5890,"name":"chicken feather","chance":19000,"max":2}],"missing":0,"source":"data-otservbr-global/monster/birds/agrestic_chicken.lua","originalBestiary":{"first":10,"second":100,"total":250,"stars":1},"referenceOnly":true},{"name":"Berserker Chicken","lookType":111,"lookColors":null,"hp":465,"xp":220,"speed":83,"armor":12,"defense":12,"elements":{"PHYSICALDAMAGE":-10,"ENERGYDAMAGE":10,"EARTHDAMAGE":10,"FIREDAMAGE":10,"LIFEDRAIN":100,"MANADRAIN":0,"DROWNDAMAGE":100,"ICEDAMAGE":10,"HOLYDAMAGE":10,"DEATHDAMAGE":10},"loot":[{"id":3031,"name":"gold coin","chance":50000,"max":100}],"missing":0,"source":"data-otservbr-global/monster/birds/berserker_chicken.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Demon Parrot","lookType":217,"lookColors":null,"hp":360,"xp":225,"speed":160,"armor":18,"defense":18,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":0,"LIFEDRAIN":100,"MANADRAIN":0,"DROWNDAMAGE":100,"ICEDAMAGE":0,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":3031,"name":"gold coin","chance":81630,"max":99}],"missing":0,"source":"data-otservbr-global/monster/birds/demon_parrot.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Animated Snowman","lookType":1159,"lookColors":null,"hp":450,"xp":400,"speed":115,"armor":25,"defense":25,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":-20,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":20,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":3031,"name":"gold coin","chance":100000,"max":50},{"id":30337,"name":"twig arms","chance":91770,"max":1},{"id":762,"name":"shiver arrow","chance":7310,"max":1},{"id":3284,"name":"ice rapier","chance":4750,"max":1},{"id":829,"name":"glacier mask","chance":4570,"max":1},{"id":2992,"name":"snowball","chance":4000,"max":5},{"id":3067,"name":"hailstorm rod","chance":3470,"max":1},{"id":829,"name":"glacier mask","chance":250,"max":1},{"id":815,"name":"glacier amulet","chance":3290,"max":1},{"id":3070,"name":"moonlight rod","chance":1830,"max":1},{"id":823,"name":"glacier kilt","chance":1100,"max":1}],"missing":0,"source":"data-otservbr-global/monster/constructs/animated_snowman.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Biting Book","lookType":1066,"lookColors":null,"hp":6500,"xp":9350,"speed":240,"armor":76,"defense":40,"elements":{"PHYSICALDAMAGE":50,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":3116,"name":"big bone","chance":500,"max":2},{"id":28569,"name":"book page","chance":500,"max":4},{"id":28570,"name":"glowing rune","chance":500,"max":2},{"id":3035,"name":"platinum coin","chance":10000,"max":5},{"id":28566,"name":"silken bookmark","chance":500,"max":3}],"missing":0,"source":"data-otservbr-global/monster/constructs/biting_book.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Damaged Crystal Golem","lookType":508,"lookColors":null,"hp":500,"xp":0,"speed":134,"armor":30,"defense":5,"elements":{"PHYSICALDAMAGE":20,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":100,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":100,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[],"missing":0,"source":"data-otservbr-global/monster/constructs/damaged_crystal_golem.lua","originalBestiary":{"first":25,"second":250,"total":500,"stars":2},"referenceOnly":true},{"name":"Damaged Worker Golem","lookType":304,"lookColors":null,"hp":260,"xp":95,"speed":75,"armor":16,"defense":25,"elements":{"PHYSICALDAMAGE":10,"ENERGYDAMAGE":-5,"EARTHDAMAGE":50,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":10,"HOLYDAMAGE":50,"DEATHDAMAGE":10},"loot":[{"id":3031,"name":"gold coin","chance":68810,"max":88},{"id":3091,"name":"sword ring","chance":570,"max":1},{"id":5880,"name":"iron ore","chance":400,"max":1},{"id":953,"name":"nail","chance":1460,"max":1},{"id":8894,"name":"heavily rusted armor","chance":790,"max":1},{"id":9655,"name":"gear crystal","chance":200,"max":1}],"missing":0,"source":"data-otservbr-global/monster/constructs/damaged_worker_golem.lua","originalBestiary":{"first":25,"second":250,"total":500,"stars":2},"referenceOnly":true},{"name":"Diamond Servant Replica","lookType":397,"lookColors":null,"hp":2000,"xp":1400,"speed":86,"armor":25,"defense":45,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":100,"EARTHDAMAGE":75,"FIREDAMAGE":10,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":-15,"DEATHDAMAGE":0},"loot":[{"id":9655,"name":"gear crystal","chance":5040,"max":1},{"id":8775,"name":"gear wheel","chance":5070,"max":1},{"id":3031,"name":"gold coin","chance":94130,"max":358},{"id":5944,"name":"soul orb","chance":44990,"max":1},{"id":3061,"name":"life crystal","chance":9150,"max":1},{"id":237,"name":"strong mana potion","chance":5980,"max":1},{"id":236,"name":"strong health potion","chance":5790,"max":1},{"id":9063,"name":"crystal pedestal","chance":5320,"max":1},{"id":3048,"name":"might ring","chance":940,"max":1},{"id":816,"name":"lightning pendant","chance":710,"max":1},{"id":3037,"name":"yellow gem","chance":550,"max":1},{"id":3073,"name":"wand of cosmic energy","chance":530,"max":1},{"id":12601,"name":"slime mould","chance":480,"max":1},{"id":7440,"name":"mastermind potion","chance":400,"max":1},{"id":9304,"name":"shockwave amulet","chance":110,"max":1},{"id":8050,"name":"crystalline armor","chance":20,"max":1},{"id":7428,"name":"bonebreaker","chance":13,"max":1}],"missing":0,"source":"data-otservbr-global/monster/constructs/diamond_servant_replica.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Enraged Crystal Golem","lookType":508,"lookColors":null,"hp":700,"xp":550,"speed":120,"armor":15,"defense":15,"elements":{"PHYSICALDAMAGE":20,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":100,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":100,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":3031,"name":"gold coin","chance":100000,"max":100},{"id":7449,"name":"crystal sword","chance":4710,"max":1},{"id":7454,"name":"glorious axe","chance":360,"max":1},{"id":236,"name":"strong health potion","chance":7140,"max":1},{"id":237,"name":"strong mana potion","chance":8270,"max":1},{"id":16124,"name":"blue crystal splinter","chance":4120,"max":1},{"id":16125,"name":"cyan crystal fragment","chance":1050,"max":1},{"id":16138,"name":"crystalline spikes","chance":7980,"max":1}],"missing":0,"source":"data-otservbr-global/monster/constructs/enraged_crystal_golem.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Gingerbread Man","lookType":1738,"lookColors":null,"hp":85,"xp":22,"speed":115,"armor":13,"defense":5,"elements":{"PHYSICALDAMAGE":20,"ENERGYDAMAGE":0,"EARTHDAMAGE":40,"FIREDAMAGE":-10,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":10,"DEATHDAMAGE":20},"loot":[],"missing":0,"source":"data-otservbr-global/monster/constructs/gingerbread_men.lua","originalBestiary":{"first":5,"second":10,"total":25,"stars":1},"referenceOnly":true},{"name":"Goggle Cake","lookType":1740,"lookColors":[0,10,115,54],"hp":2700,"xp":2700,"speed":122,"armor":38,"defense":38,"elements":{"PHYSICALDAMAGE":-5,"ENERGYDAMAGE":-15,"EARTHDAMAGE":105,"FIREDAMAGE":110,"LIFEDRAIN":100,"MANADRAIN":100,"DROWNDAMAGE":100,"ICEDAMAGE":-15,"HOLYDAMAGE":-5,"DEATHDAMAGE":-15},"loot":[{"id":3031,"name":"gold coin","chance":100000,"max":100},{"id":3035,"name":"platinum coin","chance":80540,"max":10},{"id":675,"name":"small enchanted sapphire","chance":6730,"max":5},{"id":3292,"name":"combat knife","chance":5710,"max":1},{"id":238,"name":"great mana potion","chance":5690,"max":1},{"id":25737,"name":"rainbow quartz","chance":3810,"max":3},{"id":3029,"name":"small sapphire","chance":3590,"max":2},{"id":3039,"name":"red gem","chance":2660,"max":1},{"id":8042,"name":"spirit cloak","chance":1740,"max":1},{"id":48116,"name":"gummy rotworm","chance":1690,"max":1},{"id":48254,"name":"churro heart","chance":1520,"max":1},{"id":815,"name":"glacier amulet","chance":1020,"max":1},{"id":3606,"name":"egg","chance":1000,"max":1},{"id":48249,"name":"milk chocolate coin","chance":780,"max":15},{"id":3603,"name":"flour","chance":690,"max":1},{"id":3598,"name":"cookie","chance":520,"max":2},{"id":824,"name":"glacier robe","chance":500,"max":1},{"id":3326,"name":"epee","chance":400,"max":1},{"id":3284,"name":"ice rapier","chance":210,"max":1},{"id":6393,"name":"cream cake","chance":140,"max":1}],"missing":0,"source":"data-otservbr-global/monster/constructs/goggle_cake.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Golden Servant Replica","lookType":396,"lookColors":null,"hp":2000,"xp":1250,"speed":105,"armor":29,"defense":45,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":25,"EARTHDAMAGE":80,"FIREDAMAGE":15,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":-5,"HOLYDAMAGE":100,"DEATHDAMAGE":0},"loot":[{"id":3732,"name":"green mushroom","chance":1450,"max":1},{"id":8775,"name":"gear wheel","chance":940,"max":1},{"id":3031,"name":"gold coin","chance":85180,"max":270},{"id":266,"name":"health potion","chance":4930,"max":1},{"id":268,"name":"mana potion","chance":4950,"max":1},{"id":3269,"name":"halberd","chance":3030,"max":1},{"id":8072,"name":"spellbook of enlightenment","chance":520,"max":1},{"id":3049,"name":"stealth ring","chance":450,"max":1},{"id":12601,"name":"slime mould","chance":340,"max":1},{"id":12801,"name":"golden can of oil","chance":36,"max":1},{"id":3360,"name":"golden armor","chance":13,"max":1},{"id":3063,"name":"gold ring","chance":8,"max":1}],"missing":0,"source":"data-otservbr-global/monster/constructs/golden_servant_replica.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Infected Weeper","lookType":489,"lookColors":null,"hp":3000,"xp":1200,"speed":170,"armor":76,"defense":45,"elements":{"PHYSICALDAMAGE":50,"ENERGYDAMAGE":25,"EARTHDAMAGE":100,"FIREDAMAGE":-100,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":-10,"HOLYDAMAGE":0,"DEATHDAMAGE":30},"loot":[{"id":3031,"name":"gold coin","chance":100000,"max":198},{"id":3035,"name":"platinum coin","chance":100000,"max":7},{"id":12600,"name":"coal","chance":1460,"max":1}],"missing":0,"source":"data-otservbr-global/monster/constructs/infected_weeper.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Iron Servant Replica","lookType":395,"lookColors":null,"hp":1000,"xp":600,"speed":95,"armor":17,"defense":45,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":25,"EARTHDAMAGE":-10,"FIREDAMAGE":25,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":20,"DEATHDAMAGE":-10},"loot":[{"id":8775,"name":"gear wheel","chance":4840,"max":1},{"id":3031,"name":"gold coin","chance":82190,"max":130},{"id":266,"name":"health potion","chance":1980,"max":1},{"id":3269,"name":"halberd","chance":1000,"max":1},{"id":12601,"name":"slime mould","chance":310,"max":1}],"missing":0,"source":"data-otservbr-global/monster/constructs/iron_servant_replica.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Shrieking Cry-Stal","lookType":1560,"lookColors":[85,1,85,105],"hp":20650,"xp":13560,"speed":207,"armor":95,"defense":110,"elements":{"PHYSICALDAMAGE":20,"ENERGYDAMAGE":10,"EARTHDAMAGE":-5,"FIREDAMAGE":5,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":5,"HOLYDAMAGE":100,"DEATHDAMAGE":0},"loot":[{"id":3043,"name":"Crystal Coin","chance":23440,"max":2},{"id":7642,"name":"Great Spirit Potion","chance":20760,"max":1},{"id":39394,"name":"Cry-Stal","chance":12560,"max":2},{"id":3028,"name":"Small Diamond","chance":6020,"max":3},{"id":8895,"name":"Rusted Armor","chance":5580,"max":1},{"id":16127,"name":"Green Crystal Fragment","chance":4290,"max":1},{"id":813,"name":"Terra Boots","chance":4290,"max":1},{"id":3084,"name":"Protection Amulet","chance":2270,"max":1},{"id":3036,"name":"Violet Gem","chance":1250,"max":1},{"id":3063,"name":"Gold Ring","chance":600,"max":1},{"id":3038,"name":"Green Gem","chance":420,"max":1},{"id":3006,"name":"Ring of the Sky","chance":210,"max":1}],"missing":0,"source":"data-otservbr-global/monster/constructs/shrieking_cry-stal.lua","originalBestiary":{"first":200,"second":2000,"total":5000,"stars":5},"referenceOnly":true},{"name":"Walker","lookType":605,"lookColors":null,"hp":3000,"xp":2200,"speed":150,"armor":47,"defense":45,"elements":{"PHYSICALDAMAGE":5,"ENERGYDAMAGE":0,"EARTHDAMAGE":50,"FIREDAMAGE":35,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":5,"HOLYDAMAGE":40,"DEATHDAMAGE":15},"loot":[{"id":21198,"name":"metal toe","chance":3548,"max":1},{"id":21170,"name":"gearwheel chain","chance":1490,"max":1},{"id":3031,"name":"gold coin","chance":100000,"max":200},{"id":3035,"name":"platinum coin","chance":51610,"max":3},{"id":9057,"name":"small topaz","chance":16130,"max":3},{"id":3032,"name":"small emerald","chance":6450,"max":2},{"id":7642,"name":"great spirit potion","chance":3230,"max":1},{"id":239,"name":"great health potion","chance":3230,"max":1},{"id":238,"name":"great mana potion","chance":2300,"max":1},{"id":21169,"name":"metal spats","chance":1780,"max":1},{"id":3554,"name":"steel boots","chance":450,"max":1}],"missing":0,"source":"data-otservbr-global/monster/constructs/walker.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Gorger Inferniarch","lookType":1797,"lookColors":null,"hp":9450,"xp":7180,"speed":160,"armor":74,"defense":15,"elements":{"ICEDAMAGE":-10,"ENERGYDAMAGE":-5,"PHYSICALDAMAGE":0,"HOLYDAMAGE":0,"EARTHDAMAGE":0,"DROWNDAMAGE":0,"DEATHDAMAGE":10,"FIREDAMAGE":20,"LIFEDRAIN":100,"MANADRAIN":100},"loot":[{"id":3035,"name":"platinum coin","chance":5000,"max":24},{"id":7452,"name":"spiked squelcher","chance":1500,"max":1},{"id":3053,"name":"time ring","chance":800,"max":1},{"id":3040,"name":"gold nugget","chance":4761,"max":1},{"id":3029,"name":"small sapphire","chance":1500,"max":3},{"id":3093,"name":"club ring","chance":1000,"max":1},{"id":50059,"name":"gorger antlers","chance":1000,"max":1}],"missing":3,"missingLoot":[{"name":"demonic core essence","id":null,"chance":100,"reason":"unresolved item or chance"},{"name":"demonic matter","id":null,"chance":4761,"reason":"unresolved item or chance"},{"name":"mummified demon finger","id":null,"chance":155,"reason":"unresolved item or chance"}],"source":"data-otservbr-global/monster/demons/gorger_inferniarch.lua","originalBestiary":{"first":50,"second":500,"total":2500,"stars":4},"referenceOnly":true},{"name":"Hellhunter Inferniarch","lookType":1793,"lookColors":null,"hp":11300,"xp":8100,"speed":175,"armor":73,"defense":15,"elements":{"DEATHDAMAGE":-15,"EARTHDAMAGE":-15,"HOLYDAMAGE":0,"FIREDAMAGE":0,"DROWNDAMAGE":0,"ICEDAMAGE":5,"PHYSICALDAMAGE":10,"ENERGYDAMAGE":15,"LIFEDRAIN":100,"MANADRAIN":100},"loot":[{"id":3035,"name":"platinum coin","chance":5000,"max":35},{"id":7368,"name":"assassin star","chance":3000,"max":10},{"id":50055,"name":"hellhunter eye","chance":1500,"max":1},{"id":3033,"name":"small amethyst","chance":3000,"max":4},{"id":3384,"name":"dark helmet","chance":1500,"max":1},{"id":7364,"name":"sniper arrow","chance":1500,"max":5},{"id":7365,"name":"onyx arrow","chance":1000,"max":5},{"id":6299,"name":"death ring","chance":900,"max":1},{"id":16125,"name":"cyan crystal fragment","chance":900,"max":1}],"missing":3,"missingLoot":[{"name":"demonic core essence","id":null,"chance":100,"reason":"unresolved item or chance"},{"name":"demonic matter","id":null,"chance":4761,"reason":"unresolved item or chance"},{"name":"mummified demon finger","id":null,"chance":155,"reason":"unresolved item or chance"}],"source":"data-otservbr-global/monster/demons/hellhunter_inferniarch.lua","originalBestiary":{"first":50,"second":500,"total":2500,"stars":4},"referenceOnly":true},{"name":"Sineater Inferniarch","lookType":1795,"lookColors":null,"hp":9150,"xp":6750,"speed":160,"armor":68,"defense":15,"elements":{"ENERGYDAMAGE":-10,"PHYSICALDAMAGE":-5,"HOLYDAMAGE":-5,"ICEDAMAGE":-5,"EARTHDAMAGE":0,"DROWNDAMAGE":0,"DEATHDAMAGE":10,"FIREDAMAGE":100,"LIFEDRAIN":100,"MANADRAIN":100},"loot":[{"id":3035,"name":"platinum coin","chance":5000,"max":25},{"id":3030,"name":"small ruby","chance":4761,"max":2},{"id":238,"name":"great mana potion","chance":2846,"max":1},{"id":36706,"name":"red gem","chance":900,"max":1},{"id":50057,"name":"sineater wing","chance":1000,"max":1},{"id":3016,"name":"ruby necklace","chance":1052,"max":1},{"id":16096,"name":"wand of defiance","chance":1846,"max":1},{"id":25699,"name":"wooden spellbook","chance":628,"max":1}],"missing":3,"missingLoot":[{"name":"demonic core essence","id":null,"chance":100,"reason":"unresolved item or chance"},{"name":"demonic matter","id":null,"chance":4761,"reason":"unresolved item or chance"},{"name":"mummified demon finger","id":null,"chance":155,"reason":"unresolved item or chance"}],"source":"data-otservbr-global/monster/demons/sineater_inferniarch.lua","originalBestiary":{"first":50,"second":500,"total":2500,"stars":4},"referenceOnly":true},{"name":"Spellreaper Inferniarch","lookType":1792,"lookColors":null,"hp":11800,"xp":8350,"speed":180,"armor":74,"defense":15,"elements":{"DEATHDAMAGE":-15,"EARTHDAMAGE":-15,"HOLYDAMAGE":0,"FIREDAMAGE":0,"DROWNDAMAGE":0,"PHYSICALDAMAGE":10,"ICEDAMAGE":10,"ENERGYDAMAGE":100,"LIFEDRAIN":100,"MANADRAIN":100},"loot":[{"id":3035,"name":"platinum coin","chance":5000,"max":34},{"id":3071,"name":"wand of inferno","chance":1500,"max":1},{"id":8074,"name":"spellbook of mind control","chance":300,"max":1},{"id":50054,"name":"spellreaper staff totem","chance":1500,"max":1},{"id":3030,"name":"small ruby","chance":1500,"max":4},{"id":24962,"name":"prismatic quartz","chance":1000,"max":1},{"id":3731,"name":"fire mushroom","chance":2000,"max":1},{"id":3027,"name":"black pearl","chance":1000,"max":1}],"missing":3,"missingLoot":[{"name":"demonic matter","id":null,"chance":4761,"reason":"unresolved item or chance"},{"name":"demonic core essence","id":null,"chance":100,"reason":"unresolved item or chance"},{"name":"mummified demon finger","id":null,"chance":155,"reason":"unresolved item or chance"}],"source":"data-otservbr-global/monster/demons/spellreaper_inferniarch.lua","originalBestiary":{"first":50,"second":500,"total":2500,"stars":4},"referenceOnly":true},{"name":"Dragolisk","lookType":1707,"lookColors":null,"hp":6180,"xp":5050,"speed":165,"armor":86,"defense":86,"elements":{"PHYSICALDAMAGE":15,"ENERGYDAMAGE":0,"EARTHDAMAGE":-10,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":-5,"HOLYDAMAGE":-15,"DEATHDAMAGE":-10},"loot":[{"id":3035,"name":"Platinum Coin","chance":52610,"max":46},{"id":44747,"name":"Dragolisk Poison Gland","chance":12600,"max":1},{"id":44743,"name":"Nimmersatt's Seal","chance":8320,"max":1},{"id":282,"name":"giant shimmering pearl","chance":7580,"max":1},{"id":44746,"name":"Dragolisk Eye","chance":5510,"max":1},{"id":3038,"name":"Green Gem","chance":8260,"max":1},{"id":11457,"name":"Dragon's Tail","chance":1003,"max":1},{"id":3416,"name":"Dragon Shield","chance":400,"max":1}],"missing":0,"source":"data-otservbr-global/monster/dragons/dragolisk.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":5},"referenceOnly":true},{"name":"Mega Dragon","lookType":1712,"lookColors":null,"hp":7920,"xp":7810,"speed":170,"armor":76,"defense":76,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":-10,"EARTHDAMAGE":-10,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":-10,"DEATHDAMAGE":0},"loot":[{"id":3035,"name":"Platinum Coin","chance":50780,"max":48},{"id":44743,"name":"Nimmersatt's Seal","chance":8670,"max":1},{"id":3039,"name":"red gem","chance":10090,"max":1},{"id":44744,"name":"Molten Dragon Essence","chance":4720,"max":1},{"id":24962,"name":"Prismatic Quartz","chance":4460,"max":1},{"id":25737,"name":"Rainbow Quartz","chance":4430,"max":2},{"id":3041,"name":"blue gem","chance":6790,"max":1},{"id":44745,"name":"Mega Dragon Heart","chance":1850,"max":1},{"id":3036,"name":"Violet Gem","chance":1470,"max":1},{"id":7402,"name":"Dragon Slayer","chance":130,"max":1}],"missing":0,"source":"data-otservbr-global/monster/dragons/mega_dragon.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":5},"referenceOnly":true},{"name":"Wardragon","lookType":1708,"lookColors":null,"hp":6960,"xp":5810,"speed":165,"armor":80,"defense":80,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":-5,"EARTHDAMAGE":-10,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":-10,"HOLYDAMAGE":-5,"DEATHDAMAGE":0},"loot":[{"id":3035,"name":"Platinum Coin","chance":52560,"max":45},{"id":44748,"name":"Wardragon Claw","chance":14420,"max":1},{"id":44743,"name":"Nimmersatt's Seal","chance":10620,"max":1},{"id":24938,"name":"Dragon Tongue","chance":8450,"max":1},{"id":44749,"name":"Wardragon Tooth","chance":6330,"max":1},{"id":9058,"name":"Gold Ingot","chance":6007,"max":1},{"id":22193,"name":"Onyx Chip","chance":4650,"max":2},{"id":3027,"name":"Black Pearl","chance":4000,"max":1},{"id":32769,"name":"White Gem","chance":1000,"max":1},{"id":7430,"name":"Dragonbone Staff","chance":740,"max":1}],"missing":0,"source":"data-otservbr-global/monster/dragons/war_dragon.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":5},"referenceOnly":true},{"name":"Candy Floss Elemental","lookType":1749,"lookColors":null,"hp":3700,"xp":3850,"speed":105,"armor":45,"defense":45,"elements":{"PHYSICALDAMAGE":40,"ENERGYDAMAGE":15,"EARTHDAMAGE":-10,"FIREDAMAGE":-15,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":15,"HOLYDAMAGE":0,"DEATHDAMAGE":20},"loot":[{"id":3031,"name":"gold coin","chance":95860,"max":149},{"id":3035,"name":"platinum coin","chance":86660,"max":11},{"id":25694,"name":"fairy wings","chance":6400,"max":1},{"id":23535,"name":"energy bar","chance":4100,"max":1},{"id":48116,"name":"gummy rotworm","chance":3410,"max":3},{"id":22194,"name":"opal","chance":3260,"max":1},{"id":25737,"name":"rainbow quartz","chance":3030,"max":2},{"id":16120,"name":"violet crystal shard","chance":2450,"max":1},{"id":48544,"name":"wad of fairy floss","chance":1690,"max":1},{"id":3036,"name":"violet gem","chance":1500,"max":1},{"id":48249,"name":"milk chocolate coin","chance":920,"max":10},{"id":8084,"name":"springsprout rod","chance":650,"max":1},{"id":3093,"name":"club ring","chance":310,"max":1},{"id":3054,"name":"silver amulet","chance":120,"max":1}],"missing":0,"source":"data-otservbr-global/monster/elementals/candy_floss_elemental.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Cliff Strider","lookType":497,"lookColors":null,"hp":9400,"xp":7100,"speed":123,"armor":89,"defense":55,"elements":{"PHYSICALDAMAGE":10,"ENERGYDAMAGE":5,"EARTHDAMAGE":100,"FIREDAMAGE":20,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":20,"HOLYDAMAGE":0,"DEATHDAMAGE":35},"loot":[{"id":3026,"name":"white pearl","chance":9630,"max":3},{"id":3027,"name":"black pearl","chance":9090,"max":1},{"id":3031,"name":"gold coin","chance":100000,"max":100},{"id":3031,"name":"gold coin","chance":100000,"max":95},{"id":3035,"name":"platinum coin","chance":100000,"max":10},{"id":3039,"name":"red gem","chance":6110,"max":1},{"id":3041,"name":"blue gem","chance":830,"max":1},{"id":3281,"name":"giant sword","chance":620,"max":1},{"id":3332,"name":"hammer of wrath","chance":70,"max":1},{"id":3371,"name":"knight legs","chance":830,"max":1},{"id":3381,"name":"crown armor","chance":310,"max":1},{"id":3391,"name":"crusader helmet","chance":410,"max":1},{"id":3554,"name":"steel boots","chance":100,"max":1},{"id":5880,"name":"iron ore","chance":14490,"max":1},{"id":5904,"name":"magic sulphur","chance":1450,"max":1},{"id":5944,"name":"soul orb","chance":17080,"max":1},{"id":7437,"name":"sapphire hammer","chance":1350,"max":1},{"id":7452,"name":"spiked squelcher","chance":1040,"max":1},{"id":238,"name":"great mana potion","chance":30950,"max":4},{"id":7643,"name":"ultimate health potion","chance":25260,"max":2},{"id":9028,"name":"crystal of balance","chance":2690,"max":1},{"id":9067,"name":"crystal of power","chance":720,"max":1},{"id":10310,"name":"shiny stone","chance":11280,"max":1},{"id":16096,"name":"wand of defiance","chance":2000,"max":1},{"id":16118,"name":"glacial rod","chance":1240,"max":1},{"id":16119,"name":"blue crystal shard","chance":6520,"max":1},{"id":16124,"name":"blue crystal splinter","chance":7970,"max":2},{"id":16125,"name":"cyan crystal fragment","chance":8070,"max":1},{"id":16133,"name":"pulverized ore","chance":15110,"max":1},{"id":16134,"name":"cliff strider claw","chance":15630,"max":1},{"id":16135,"name":"vein of ore","chance":18000,"max":2},{"id":16141,"name":"prismatic bolt","chance":9090,"max":8},{"id":16160,"name":"crystalline sword","chance":620,"max":1},{"id":16163,"name":"crystal crossbow","chance":830,"max":1}],"missing":0,"source":"data-otservbr-global/monster/elementals/cliff_strider.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Foam Stalker","lookType":1562,"lookColors":null,"hp":4500,"xp":3120,"speed":180,"armor":64,"defense":64,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":-30,"EARTHDAMAGE":0,"FIREDAMAGE":80,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":20,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":3035,"name":"platinum coin","chance":100000,"max":50},{"id":3269,"name":"halberd","chance":11025,"max":1},{"id":237,"name":"strong mana potion","chance":9728,"max":1},{"id":5021,"name":"orichalcum pearl","chance":9728,"max":1},{"id":3271,"name":"spike sword","chance":8301,"max":1},{"id":3292,"name":"combat knife","chance":7004,"max":1},{"id":39407,"name":"flotsam","chance":6874,"max":1},{"id":3026,"name":"white pearl","chance":6485,"max":1},{"id":3130,"name":"twigs","chance":6355,"max":1},{"id":3289,"name":"staff","chance":6355,"max":1},{"id":3125,"name":"remains of a fish","chance":5966,"max":1},{"id":819,"name":"glacier shoes","chance":5707,"max":1},{"id":39406,"name":"coral branch","chance":4929,"max":1},{"id":5944,"name":"soul orb","chance":4929,"max":1},{"id":3027,"name":"black pearl","chance":4669,"max":1},{"id":3028,"name":"small diamond","chance":3891,"max":1},{"id":3032,"name":"small emerald","chance":3243,"max":2},{"id":281,"name":"giant shimmering pearl","chance":2205,"max":1},{"id":813,"name":"terra boots","chance":5075,"max":1},{"id":7386,"name":"mercenary sword","chance":4167,"max":1},{"id":3371,"name":"knight legs","chance":3649,"max":1},{"id":3036,"name":"violet gem","chance":3389,"max":1}],"missing":0,"source":"data-otservbr-global/monster/elementals/foam_stalker.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"High Voltage Elemental","lookType":293,"lookColors":null,"hp":1500,"xp":1500,"speed":139,"armor":35,"defense":11,"elements":{"PHYSICALDAMAGE":35,"ENERGYDAMAGE":100,"EARTHDAMAGE":-15,"FIREDAMAGE":-100,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":100,"HOLYDAMAGE":5,"DEATHDAMAGE":5},"loot":[{"id":3031,"name":"gold coin","chance":100000,"max":185},{"id":761,"name":"flash arrow","chance":100000,"max":20},{"id":237,"name":"strong mana potion","chance":7142,"max":1},{"id":3033,"name":"small amethyst","chance":7142,"max":2},{"id":3007,"name":"crystal ring","chance":7142,"max":1},{"id":3313,"name":"obsidian lance","chance":4761,"max":1},{"id":268,"name":"mana potion","chance":4761,"max":1},{"id":7449,"name":"crystal sword","chance":4761,"max":1}],"missing":0,"source":"data-otservbr-global/monster/elementals/high_voltage_elemental.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Honey Elemental","lookType":1733,"lookColors":null,"hp":2560,"xp":2400,"speed":100,"armor":34,"defense":20,"elements":{"PHYSICALDAMAGE":30,"ENERGYDAMAGE":-10,"EARTHDAMAGE":20,"FIREDAMAGE":20,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":-5,"HOLYDAMAGE":5,"DEATHDAMAGE":30},"loot":[{"id":3028,"name":"small diamond","chance":3010,"max":1},{"id":3031,"name":"gold coin","chance":100000,"max":100},{"id":3032,"name":"small emerald","chance":3760,"max":2},{"id":3035,"name":"platinum coin","chance":85000,"max":6},{"id":5902,"name":"honeycomb","chance":3870,"max":1},{"id":48253,"name":"beijinho","chance":1180,"max":1},{"id":818,"name":"magma boots","chance":1070,"max":1},{"id":821,"name":"magma legs","chance":756,"max":1},{"id":236,"name":"strong health potion","chance":4620,"max":1},{"id":3280,"name":"fire sword","chance":430,"max":1},{"id":814,"name":"terra amulet","chance":540,"max":1},{"id":48250,"name":"dark chocolate coin","chance":433,"max":6}],"missing":0,"source":"data-otservbr-global/monster/elementals/honey_elemental.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Ironblight","lookType":498,"lookColors":null,"hp":6600,"xp":5400,"speed":143,"armor":84,"defense":35,"elements":{"PHYSICALDAMAGE":15,"ENERGYDAMAGE":25,"EARTHDAMAGE":100,"FIREDAMAGE":60,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":20,"HOLYDAMAGE":0,"DEATHDAMAGE":40},"loot":[{"id":3031,"name":"gold coin","chance":100000,"max":199},{"id":3032,"name":"small emerald","chance":10890,"max":3},{"id":3033,"name":"small amethyst","chance":15020,"max":3},{"id":3035,"name":"platinum coin","chance":100000,"max":8},{"id":3039,"name":"red gem","chance":3510,"max":1},{"id":3041,"name":"blue gem","chance":480,"max":1},{"id":3326,"name":"epee","chance":480,"max":1},{"id":5904,"name":"magic sulphur","chance":830,"max":1},{"id":7437,"name":"sapphire hammer","chance":480,"max":1},{"id":238,"name":"great mana potion","chance":17640,"max":1},{"id":812,"name":"terra legs","chance":1110,"max":1},{"id":7643,"name":"ultimate health potion","chance":18330,"max":1},{"id":8027,"name":"composite hornbow","chance":210,"max":1},{"id":8084,"name":"springsprout rod","chance":1720,"max":1},{"id":9028,"name":"crystal of balance","chance":4480,"max":1},{"id":9067,"name":"crystal of power","chance":2480,"max":1},{"id":9654,"name":"war crystal","chance":21230,"max":1},{"id":10310,"name":"shiny stone","chance":15230,"max":1},{"id":10451,"name":"jade hat","chance":210,"max":1},{"id":16118,"name":"glacial rod","chance":960,"max":1},{"id":16121,"name":"green crystal shard","chance":5720,"max":1},{"id":16123,"name":"brown crystal splinter","chance":12610,"max":2},{"id":16126,"name":"red crystal fragment","chance":10540,"max":1},{"id":16138,"name":"crystalline spikes","chance":18400,"max":1}],"missing":0,"source":"data-otservbr-global/monster/elementals/ironblight.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Knowledge Elemental","lookType":1065,"lookColors":null,"hp":10500,"xp":10603,"speed":230,"armor":76,"defense":33,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":100,"EARTHDAMAGE":0,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":50,"DEATHDAMAGE":-20},"loot":[{"id":3035,"name":"platinum coin","chance":100000,"max":9},{"id":28569,"name":"book page","chance":10000,"max":6},{"id":3033,"name":"small amethyst","chance":10000,"max":8},{"id":28570,"name":"glowing rune","chance":10000,"max":3},{"id":28567,"name":"quill","chance":10000,"max":3},{"id":28566,"name":"silken bookmark","chance":10000,"max":3},{"id":761,"name":"flash arrow","chance":10000,"max":6},{"id":3287,"name":"throwing star","chance":10000,"max":10},{"id":7449,"name":"crystal sword","chance":10000,"max":1},{"id":3051,"name":"energy ring","chance":10000,"max":1},{"id":3415,"name":"guardian shield","chance":10000,"max":1},{"id":268,"name":"mana potion","chance":10000,"max":10},{"id":23373,"name":"ultimate mana potion","chance":10000,"max":8},{"id":7643,"name":"ultimate health potion","chance":10000,"max":8},{"id":3073,"name":"wand of cosmic energy","chance":300,"max":1}],"missing":0,"source":"data-otservbr-global/monster/elementals/knowledge_elemental.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Lava Lurker","lookType":1041,"lookColors":null,"hp":5900,"xp":4000,"speed":58,"armor":82,"defense":33,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":100,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":676,"name":"small enchanted ruby","chance":14620,"max":2}],"missing":0,"source":"data-otservbr-global/monster/elementals/lava_lurker.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Raging Fire","lookType":242,"lookColors":null,"hp":1800,"xp":1500,"speed":100,"armor":50,"defense":20,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":100,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":-10,"HOLYDAMAGE":0,"DEATHDAMAGE":20},"loot":[],"missing":0,"source":"data-otservbr-global/monster/elementals/raging_fire.lua","originalBestiary":{"first":2,"second":3,"total":5,"stars":3},"referenceOnly":true},{"name":"Ravenous Lava Lurker","lookType":1041,"lookColors":null,"hp":5000,"xp":4000,"speed":58,"armor":45,"defense":33,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[],"missing":0,"source":"data-otservbr-global/monster/elementals/ravenous_lava_lurker.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Sulphur Spouter","lookType":1547,"lookColors":[85,1,85,105],"hp":19000,"xp":11517,"speed":180,"armor":84,"defense":110,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":25,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":-20,"DEATHDAMAGE":0},"loot":[{"id":39376,"name":"Sulphur Powder","chance":39440,"max":1},{"id":3043,"name":"Crystal Coin","chance":22310,"max":2},{"id":23373,"name":"Ultimate Mana Potion","chance":12890,"max":2},{"id":3037,"name":"Yellow Gem","chance":2820,"max":1},{"id":282,"name":"giant shimmering pearl","chance":2450,"max":1},{"id":8899,"name":"Slightly Rusted Legs","chance":2420,"max":1},{"id":3371,"name":"Knight Legs","chance":2360,"max":1},{"id":3039,"name":"red gem","chance":2190,"max":1},{"id":14042,"name":"Warrior's Shield","chance":1760,"max":1},{"id":23533,"name":"ring of red plasma","chance":1110,"max":1},{"id":3280,"name":"Fire Sword","chance":770,"max":1},{"id":16163,"name":"Crystal Crossbow","chance":510,"max":1}],"missing":0,"source":"data-otservbr-global/monster/elementals/sulphur_spouter.lua","originalBestiary":{"first":200,"second":2000,"total":5000,"stars":5},"referenceOnly":true},{"name":"Instable Breach Brood","lookType":878,"lookColors":null,"hp":2200,"xp":1100,"speed":135,"armor":43,"defense":35,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":75,"EARTHDAMAGE":-15,"FIREDAMAGE":40,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":30,"HOLYDAMAGE":0,"DEATHDAMAGE":10},"loot":[{"id":3031,"name":"gold coin","chance":100000,"max":100},{"id":3035,"name":"platinum coin","chance":20000,"max":2},{"id":23521,"name":"crystal bone","chance":10200,"max":1},{"id":23506,"name":"plasma pearls","chance":10100,"max":1},{"id":23545,"name":"energy drink","chance":4900,"max":1},{"id":7642,"name":"great spirit potion","chance":4800,"max":1},{"id":238,"name":"great mana potion","chance":4400,"max":1},{"id":23535,"name":"energy bar","chance":4200,"max":1},{"id":239,"name":"great health potion","chance":4200,"max":1},{"id":16121,"name":"green crystal shard","chance":3400,"max":1},{"id":16125,"name":"cyan crystal fragment","chance":3300,"max":1},{"id":16124,"name":"blue crystal splinter","chance":2600,"max":1},{"id":16119,"name":"blue crystal shard","chance":2100,"max":1}],"missing":0,"source":"data-otservbr-global/monster/extra_dimensional/instable_breach_brood.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Instable Sparkion","lookType":877,"lookColors":null,"hp":1900,"xp":1350,"speed":140,"armor":37,"defense":35,"elements":{"PHYSICALDAMAGE":5,"ENERGYDAMAGE":80,"EARTHDAMAGE":-15,"FIREDAMAGE":20,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":60,"HOLYDAMAGE":5,"DEATHDAMAGE":5},"loot":[{"id":3031,"name":"gold coin","chance":100000,"max":100},{"id":3035,"name":"platinum coin","chance":20000,"max":1},{"id":23502,"name":"sparkion claw","chance":6000,"max":1},{"id":23545,"name":"energy drink","chance":4900,"max":1},{"id":7642,"name":"great spirit potion","chance":4800,"max":1},{"id":238,"name":"great mana potion","chance":4400,"max":1},{"id":239,"name":"great health potion","chance":4200,"max":1},{"id":23535,"name":"energy bar","chance":4200,"max":1},{"id":23503,"name":"sparkion tail","chance":4000,"max":1},{"id":23504,"name":"sparkion legs","chance":4000,"max":1},{"id":23505,"name":"sparkion stings","chance":3500,"max":1},{"id":16124,"name":"blue crystal splinter","chance":2600,"max":1},{"id":16119,"name":"blue crystal shard","chance":2100,"max":1}],"missing":0,"source":"data-otservbr-global/monster/extra_dimensional/instable_sparkion.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Stabilizing Dread Intruder","lookType":882,"lookColors":null,"hp":2800,"xp":1900,"speed":145,"armor":46,"defense":50,"elements":{"PHYSICALDAMAGE":-5,"ENERGYDAMAGE":80,"EARTHDAMAGE":0,"FIREDAMAGE":20,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":5,"HOLYDAMAGE":-5,"DEATHDAMAGE":70},"loot":[{"id":3031,"name":"gold coin","chance":100000,"max":100},{"id":3035,"name":"platinum coin","chance":20000,"max":5},{"id":23535,"name":"energy bar","chance":12200,"max":1},{"id":238,"name":"great mana potion","chance":10800,"max":1},{"id":23513,"name":"strange proto matter","chance":9800,"max":1},{"id":23517,"name":"solid rage","chance":9400,"max":1},{"id":23522,"name":"glistening bone","chance":9000,"max":1},{"id":7643,"name":"ultimate health potion","chance":8700,"max":1},{"id":23545,"name":"energy drink","chance":8700,"max":1},{"id":7642,"name":"great spirit potion","chance":8700,"max":1},{"id":3033,"name":"small amethyst","chance":5000,"max":2},{"id":16124,"name":"blue crystal splinter","chance":4800,"max":1},{"id":3029,"name":"small sapphire","chance":4400,"max":2},{"id":16120,"name":"violet crystal shard","chance":4200,"max":1},{"id":3030,"name":"small ruby","chance":3400,"max":2},{"id":16125,"name":"cyan crystal fragment","chance":3300,"max":1}],"missing":0,"source":"data-otservbr-global/monster/extra_dimensional/stabilizing_dread_intruder.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Stabilizing Reality Reaver","lookType":879,"lookColors":null,"hp":2500,"xp":1950,"speed":155,"armor":46,"defense":45,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":70,"EARTHDAMAGE":-10,"FIREDAMAGE":15,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":20,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":3031,"name":"gold coin","chance":100000,"max":100},{"id":3035,"name":"platinum coin","chance":100000,"max":4},{"id":239,"name":"great health potion","chance":14200,"max":1},{"id":7642,"name":"great spirit potion","chance":14000,"max":1},{"id":238,"name":"great mana potion","chance":12700,"max":1},{"id":23545,"name":"energy drink","chance":11200,"max":1},{"id":23535,"name":"energy bar","chance":10900,"max":1},{"id":23501,"name":"condensed energy","chance":9900,"max":1},{"id":23524,"name":"small energy ball","chance":8300,"max":1},{"id":23506,"name":"plasma pearls","chance":8000,"max":1},{"id":16126,"name":"red crystal fragment","chance":3400,"max":1},{"id":16120,"name":"violet crystal shard","chance":3400,"max":1},{"id":16124,"name":"blue crystal splinter","chance":2700,"max":2},{"id":16119,"name":"blue crystal shard","chance":1900,"max":1},{"id":3039,"name":"red gem","chance":1500,"max":1},{"id":8092,"name":"wand of starstorm","chance":1100,"max":1}],"missing":0,"source":"data-otservbr-global/monster/extra_dimensional/stabilizing_reality_reaver.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Angry Sugar Fairy","lookType":1747,"lookColors":[16,5,54,93],"hp":3000,"xp":3100,"speed":120,"armor":37,"defense":37,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":40,"EARTHDAMAGE":-10,"FIREDAMAGE":-5,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":10,"HOLYDAMAGE":10,"DEATHDAMAGE":40},"loot":[{"id":3035,"name":"platinum coin","chance":93020,"max":11},{"id":677,"name":"small enchanted emerald","chance":8830,"max":4},{"id":25691,"name":"wild flowers","chance":7410,"max":1},{"id":675,"name":"small enchanted sapphire","chance":5860,"max":4},{"id":16122,"name":"green crystal splinter","chance":5820,"max":1},{"id":16120,"name":"violet crystal shard","chance":4040,"max":1},{"id":676,"name":"small enchanted ruby","chance":3840,"max":3},{"id":3073,"name":"wand of cosmic energy","chance":3770,"max":1},{"id":3026,"name":"white pearl","chance":2710,"max":3},{"id":24962,"name":"prismatic quartz","chance":2320,"max":1},{"id":3016,"name":"ruby necklace","chance":1890,"max":1},{"id":48251,"name":"wafer paper flower","chance":1650,"max":1},{"id":8072,"name":"spellbook of enlightenment","chance":960,"max":1},{"id":25698,"name":"butterfly ring","chance":760,"max":1},{"id":48249,"name":"milk chocolate coin","chance":760,"max":10},{"id":3098,"name":"ring of healing","chance":730,"max":1},{"id":8045,"name":"hibiscus dress","chance":360,"max":1},{"id":3040,"name":"gold nugget","chance":230,"max":1}],"missing":0,"source":"data-otservbr-global/monster/fey/angry_sugar_fairy.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Arctic Faun","lookType":980,"lookColors":[85,0,0,85],"hp":300,"xp":300,"speed":105,"armor":30,"defense":30,"elements":{"PHYSICALDAMAGE":10,"ENERGYDAMAGE":-10,"EARTHDAMAGE":70,"FIREDAMAGE":-15,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":80,"HOLYDAMAGE":30,"DEATHDAMAGE":20},"loot":[{"id":3031,"name":"gold coin","chance":100000,"max":105},{"id":25695,"name":"dandelion seeds","chance":14870,"max":1},{"id":236,"name":"strong health potion","chance":11760,"max":1},{"id":25692,"name":"fresh fruit","chance":10290,"max":1},{"id":25693,"name":"shimmering beetles","chance":9330,"max":1},{"id":25735,"name":"leaf star","chance":8720,"max":3},{"id":3674,"name":"goat grass","chance":7280,"max":1},{"id":3598,"name":"cookie","chance":6150,"max":5},{"id":3592,"name":"grapes","chance":5400,"max":1},{"id":25737,"name":"rainbow quartz","chance":5260,"max":2},{"id":1781,"name":"small stone","chance":5260,"max":2},{"id":2953,"name":"panpipes","chance":4510,"max":1},{"id":239,"name":"great health potion","chance":3590,"max":1},{"id":3575,"name":"wood cape","chance":820,"max":1},{"id":9014,"name":"leaf legs","chance":340,"max":1},{"id":25699,"name":"wooden spellbook","chance":210,"max":1},{"id":5792,"name":"die","chance":140,"max":1}],"missing":0,"source":"data-otservbr-global/monster/fey/arctic_faun.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Cream Blob","lookType":1757,"lookColors":null,"hp":76,"xp":21,"speed":140,"armor":7,"defense":5,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":0,"EARTHDAMAGE":25,"FIREDAMAGE":-15,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":15,"HOLYDAMAGE":10,"DEATHDAMAGE":-10},"loot":[],"missing":0,"source":"data-otservbr-global/monster/fey/cream_blob.lua","originalBestiary":{"first":5,"second":10,"total":25,"stars":1},"referenceOnly":true},{"name":"Dryad","lookType":137,"lookColors":[99,41,5,102],"hp":310,"xp":190,"speed":115,"armor":15,"defense":10,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":30,"EARTHDAMAGE":100,"FIREDAMAGE":-20,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":20,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":3031,"name":"gold coin","chance":40000,"max":20}],"missing":0,"source":"data-otservbr-global/monster/fey/dryad.lua","originalBestiary":{"first":2,"second":3,"total":5,"stars":3},"referenceOnly":true},{"name":"Fruit Drop","lookType":1754,"lookColors":null,"hp":63,"xp":18,"speed":140,"armor":8,"defense":5,"elements":{"PHYSICALDAMAGE":20,"ENERGYDAMAGE":0,"EARTHDAMAGE":40,"FIREDAMAGE":-10,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":10,"DEATHDAMAGE":20},"loot":[],"missing":0,"source":"data-otservbr-global/monster/fey/fruit_drop.lua","originalBestiary":{"first":5,"second":10,"total":25,"stars":1},"referenceOnly":true},{"name":"Sugar Cube","lookType":1753,"lookColors":null,"hp":28,"xp":19,"speed":240,"armor":8,"defense":5,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":-10,"EARTHDAMAGE":20,"FIREDAMAGE":-10,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":5,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[],"missing":0,"source":"data-otservbr-global/monster/fey/sugar_cube.lua","originalBestiary":{"first":5,"second":10,"total":25,"stars":1},"referenceOnly":true},{"name":"Sugar Cube Worker","lookType":1756,"lookColors":null,"hp":65,"xp":20,"speed":240,"armor":8,"defense":5,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":-5,"EARTHDAMAGE":30,"FIREDAMAGE":-5,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":10,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[],"missing":0,"source":"data-otservbr-global/monster/fey/sugar_cube_worker.lua","originalBestiary":{"first":5,"second":10,"total":25,"stars":1},"referenceOnly":true},{"name":"Tainted Soul","lookType":712,"lookColors":null,"hp":250,"xp":0,"speed":85,"armor":10,"defense":10,"elements":{"PHYSICALDAMAGE":50,"ENERGYDAMAGE":20,"EARTHDAMAGE":0,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":-10,"DEATHDAMAGE":100},"loot":[{"id":3030,"name":"small ruby","chance":1000,"max":1}],"missing":0,"source":"data-otservbr-global/monster/fey/tainted_soul.lua","originalBestiary":{"first":25,"second":250,"total":500,"stars":2},"referenceOnly":true},{"name":"Truffle","lookType":1750,"lookColors":null,"hp":70,"xp":15,"speed":145,"armor":13,"defense":5,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":0,"EARTHDAMAGE":30,"FIREDAMAGE":-10,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":-5,"HOLYDAMAGE":-5,"DEATHDAMAGE":10},"loot":[],"missing":0,"source":"data-otservbr-global/monster/fey/truffle.lua","originalBestiary":{"first":5,"second":10,"total":25,"stars":1},"referenceOnly":true},{"name":"Truffle Cook","lookType":1751,"lookColors":null,"hp":54,"xp":13,"speed":160,"armor":13,"defense":5,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":0,"EARTHDAMAGE":25,"FIREDAMAGE":5,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":-5,"HOLYDAMAGE":-5,"DEATHDAMAGE":5},"loot":[],"missing":0,"source":"data-otservbr-global/monster/fey/truffle_cook.lua","originalBestiary":{"first":5,"second":10,"total":25,"stars":1},"referenceOnly":true},{"name":"Wisp","lookType":294,"lookColors":null,"hp":115,"xp":0,"speed":81,"armor":7,"defense":10,"elements":{"PHYSICALDAMAGE":60,"ENERGYDAMAGE":40,"EARTHDAMAGE":90,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":0,"DEATHDAMAGE":100},"loot":[{"id":9604,"name":"moon backpack","chance":220,"max":1}],"missing":0,"source":"data-otservbr-global/monster/fey/wisp.lua","originalBestiary":{"first":10,"second":100,"total":250,"stars":1},"referenceOnly":true},{"name":"Hulking Prehemoth","lookType":1553,"lookColors":[85,1,85,105],"hp":20700,"xp":12690,"speed":191,"armor":84,"defense":84,"elements":{"PHYSICALDAMAGE":5,"ENERGYDAMAGE":30,"EARTHDAMAGE":0,"FIREDAMAGE":40,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":-30,"HOLYDAMAGE":-30,"DEATHDAMAGE":0},"loot":[{"id":3043,"name":"Crystal Coin","chance":28240,"max":1},{"id":39382,"name":"Prehemoth Horns","chance":19870,"max":1},{"id":39383,"name":"Prehemoth Claw","chance":16149,"max":2},{"id":7643,"name":"Ultimate Health Potion","chance":16120,"max":1},{"id":7432,"name":"Furry Club","chance":7050,"max":1},{"id":3279,"name":"War Hammer","chance":4660,"max":1},{"id":3342,"name":"War Axe","chance":3040,"max":1},{"id":3379,"name":"Doublet","chance":2880,"max":1},{"id":3017,"name":"Silver Brooch","chance":1160,"max":1},{"id":3010,"name":"Emerald Bangle","chance":780,"max":1}],"missing":0,"source":"data-otservbr-global/monster/giants/hulking_prehemoth.lua","originalBestiary":{"first":200,"second":2000,"total":5000,"stars":5},"referenceOnly":true},{"name":"Ogre Brute","lookType":857,"lookColors":null,"hp":1000,"xp":800,"speed":102,"armor":41,"defense":20,"elements":{"PHYSICALDAMAGE":20,"ENERGYDAMAGE":-10,"EARTHDAMAGE":100,"FIREDAMAGE":20,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":20,"HOLYDAMAGE":20,"DEATHDAMAGE":10},"loot":[{"id":3031,"name":"gold coin","chance":92000,"max":130},{"id":3577,"name":"meat","chance":6200,"max":1},{"id":3030,"name":"small ruby","chance":4200,"max":1},{"id":3026,"name":"white pearl","chance":6200,"max":3},{"id":11447,"name":"battle stone","chance":6200,"max":1},{"id":3598,"name":"cookie","chance":6200,"max":7},{"id":22188,"name":"ogre ear stud","chance":5200,"max":1},{"id":22189,"name":"ogre nose ring","chance":1200,"max":1},{"id":22193,"name":"onyx chip","chance":3200,"max":2},{"id":22194,"name":"opal","chance":3200,"max":3},{"id":3050,"name":"power ring","chance":2200,"max":1},{"id":22191,"name":"skull fetish","chance":1200,"max":1},{"id":236,"name":"strong health potion","chance":6200,"max":3},{"id":7428,"name":"bonebreaker","chance":500,"max":1},{"id":22171,"name":"ogre klubba","chance":800,"max":1},{"id":3465,"name":"pot","chance":500,"max":1},{"id":8907,"name":"rusted helmet","chance":220,"max":1},{"id":22192,"name":"shamanic mask","chance":300,"max":1}],"missing":0,"source":"data-otservbr-global/monster/giants/ogre_brute.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Ogre Rowdy","lookType":1213,"lookColors":null,"hp":4500,"xp":4200,"speed":210,"armor":98,"defense":98,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":-10,"EARTHDAMAGE":100,"FIREDAMAGE":30,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":-30,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":3035,"name":"platinum coin","chance":100000,"max":6},{"id":763,"name":"flaming arrow","chance":22040,"max":19},{"id":22188,"name":"ogre ear stud","chance":12900,"max":1},{"id":22189,"name":"ogre nose ring","chance":20970,"max":1},{"id":22191,"name":"skull fetish","chance":12900,"max":1},{"id":3071,"name":"wand of inferno","chance":10000,"max":1},{"id":8016,"name":"jalapeno pepper","chance":3760,"max":3},{"id":8093,"name":"wand of draconia","chance":2150,"max":1},{"id":16115,"name":"wand of everblazing","chance":1080,"max":1},{"id":22172,"name":"ogre choppa","chance":540,"max":1}],"missing":0,"source":"data-otservbr-global/monster/giants/ogre_rowdy.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Ogre Ruffian","lookType":1212,"lookColors":null,"hp":5500,"xp":5000,"speed":215,"armor":102,"defense":102,"elements":{"PHYSICALDAMAGE":50,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":-20,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[{"id":3035,"name":"platinum coin","chance":100000,"max":5},{"id":22188,"name":"ogre ear stud","chance":17270,"max":1},{"id":22189,"name":"ogre nose ring","chance":15830,"max":1},{"id":17828,"name":"pair of iron fists","chance":2160,"max":1},{"id":3577,"name":"meat","chance":8630,"max":5},{"id":7387,"name":"diamond sceptre","chance":5760,"max":1},{"id":3279,"name":"war hammer","chance":2160,"max":1},{"id":21169,"name":"metal spats","chance":1440,"max":1},{"id":22191,"name":"skull fetish","chance":1440,"max":1},{"id":3081,"name":"stone skin amulet","chance":4320,"max":1}],"missing":0,"source":"data-otservbr-global/monster/giants/ogre_ruffian.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Ogre Sage","lookType":1214,"lookColors":null,"hp":4800,"xp":5500,"speed":230,"armor":93,"defense":93,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":-30,"EARTHDAMAGE":25,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":-10,"DEATHDAMAGE":100},"loot":[{"id":3035,"name":"platinum coin","chance":100000,"max":3},{"id":22188,"name":"ogre ear stud","chance":7950,"max":1},{"id":22189,"name":"ogre nose ring","chance":15830,"max":1},{"id":22184,"name":"shamanic talisman","chance":10230,"max":1},{"id":11452,"name":"broken shamanic staff","chance":12500,"max":1},{"id":22191,"name":"skull fetish","chance":9090,"max":1},{"id":813,"name":"terra boots","chance":4550,"max":1},{"id":17831,"name":"bone fetish","chance":2270,"max":1},{"id":9302,"name":"sacred tree amulet","chance":1140,"max":1}],"missing":0,"source":"data-otservbr-global/monster/giants/ogre_sage.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Ogre Savage","lookType":858,"lookColors":null,"hp":1400,"xp":950,"speed":110,"armor":32,"defense":20,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":-10,"EARTHDAMAGE":100,"FIREDAMAGE":20,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":20,"HOLYDAMAGE":50,"DEATHDAMAGE":10},"loot":[{"id":3031,"name":"gold coin","chance":92000,"max":130},{"id":22193,"name":"onyx chip","chance":3200,"max":2},{"id":22194,"name":"opal","chance":3200,"max":3},{"id":3598,"name":"cookie","chance":2200,"max":7},{"id":8016,"name":"jalapeno pepper","chance":1200,"max":2},{"id":9057,"name":"small topaz","chance":1200,"max":2},{"id":3030,"name":"small ruby","chance":1200,"max":2},{"id":7439,"name":"berserk potion","chance":1200,"max":1},{"id":3078,"name":"mysterious fetish","chance":2200,"max":1},{"id":22188,"name":"ogre ear stud","chance":1200,"max":1},{"id":22189,"name":"ogre nose ring","chance":1200,"max":1},{"id":22191,"name":"skull fetish","chance":1200,"max":1},{"id":236,"name":"strong health potion","chance":2200,"max":3},{"id":3279,"name":"war hammer","chance":600,"max":1},{"id":22192,"name":"shamanic mask","chance":300,"max":1}],"missing":0,"source":"data-otservbr-global/monster/giants/ogre_savage.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Ogre Shaman","lookType":859,"lookColors":null,"hp":800,"xp":625,"speed":105,"armor":30,"defense":20,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":20,"EARTHDAMAGE":100,"FIREDAMAGE":20,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":20,"HOLYDAMAGE":-10,"DEATHDAMAGE":100},"loot":[{"id":3031,"name":"gold coin","chance":92000,"max":130},{"id":22194,"name":"opal","chance":1200,"max":3},{"id":22185,"name":"prickly pear","chance":6200,"max":2},{"id":3030,"name":"small ruby","chance":2200,"max":2},{"id":3027,"name":"black pearl","chance":1200,"max":2},{"id":17831,"name":"bone fetish","chance":3200,"max":1},{"id":11452,"name":"broken shamanic staff","chance":1200,"max":1},{"id":3069,"name":"necrotic rod","chance":800,"max":1},{"id":22188,"name":"ogre ear stud","chance":3200,"max":1},{"id":22189,"name":"ogre nose ring","chance":2200,"max":1},{"id":22184,"name":"shamanic talisman","chance":1200,"max":1},{"id":3114,"name":"skull","chance":1200,"max":1},{"id":22191,"name":"skull fetish","chance":1200,"max":1},{"id":237,"name":"strong mana potion","chance":1000,"max":3},{"id":3072,"name":"wand of decay","chance":600,"max":1},{"id":2901,"name":"waterskin","chance":500,"max":1},{"id":22183,"name":"ogre scepta","chance":300,"max":1},{"id":22192,"name":"shamanic mask","chance":300,"max":1},{"id":3002,"name":"voodoo doll","chance":100,"max":1},{"id":2965,"name":"didgeridoo","chance":100,"max":2}],"missing":0,"source":"data-otservbr-global/monster/giants/ogre_shaman.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Orclops Doomhauler","lookType":934,"lookColors":null,"hp":1700,"xp":1450,"speed":120,"armor":35,"defense":25,"elements":{"PHYSICALDAMAGE":10,"ENERGYDAMAGE":-10,"EARTHDAMAGE":30,"FIREDAMAGE":15,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":-10,"HOLYDAMAGE":0,"DEATHDAMAGE":10},"loot":[{"id":3031,"name":"gold coin","chance":50320,"max":185},{"id":3724,"name":"red mushroom","chance":50320,"max":3},{"id":236,"name":"strong health potion","chance":50320,"max":1},{"id":3078,"name":"mysterious fetish","chance":20000,"max":1},{"id":3316,"name":"orcish axe","chance":50320,"max":1},{"id":24380,"name":"bone toothpick","chance":20000,"max":1},{"id":24381,"name":"beetle carapace","chance":4900,"max":1},{"id":24382,"name":"bug meat","chance":1800,"max":2},{"id":3027,"name":"black pearl","chance":12750,"max":2},{"id":3030,"name":"small ruby","chance":2510,"max":3},{"id":7452,"name":"spiked squelcher","chance":1940,"max":1},{"id":8015,"name":"onion","chance":1000,"max":2},{"id":9057,"name":"small topaz","chance":8870,"max":3},{"id":16123,"name":"brown crystal splinter","chance":9700,"max":1},{"id":17828,"name":"pair of iron fists","chance":15290,"max":3},{"id":2966,"name":"war drum","chance":910,"max":1},{"id":7439,"name":"berserk potion","chance":910,"max":1},{"id":10457,"name":"beetle necklace","chance":910,"max":1},{"id":23811,"name":"reinvigorating seeds","chance":300,"max":1}],"missing":0,"source":"data-otservbr-global/monster/giants/orclops_doomhauler.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Orclops Ravager","lookType":935,"lookColors":[94,1,80,94],"hp":1200,"xp":1100,"speed":130,"armor":35,"defense":25,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":-10,"EARTHDAMAGE":100,"FIREDAMAGE":20,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":20,"HOLYDAMAGE":50,"DEATHDAMAGE":10},"loot":[{"id":3031,"name":"gold coin","chance":50320,"max":120},{"id":3035,"name":"platinum coin","chance":50320,"max":1},{"id":236,"name":"strong health potion","chance":50320,"max":1},{"id":3078,"name":"mysterious fetish","chance":50320,"max":1},{"id":3316,"name":"orcish axe","chance":20000,"max":1},{"id":3724,"name":"red mushroom","chance":50320,"max":3},{"id":23811,"name":"reinvigorating seeds","chance":6000,"max":1},{"id":24380,"name":"bone toothpick","chance":4900,"max":1},{"id":24381,"name":"beetle carapace","chance":1800,"max":1},{"id":24382,"name":"bug meat","chance":12750,"max":1},{"id":3027,"name":"black pearl","chance":2510,"max":2},{"id":3030,"name":"small ruby","chance":1940,"max":2},{"id":7452,"name":"spiked squelcher","chance":1000,"max":1},{"id":8015,"name":"onion","chance":8870,"max":1},{"id":9057,"name":"small topaz","chance":9700,"max":1},{"id":16123,"name":"brown crystal splinter","chance":15290,"max":3},{"id":17828,"name":"pair of iron fists","chance":910,"max":1},{"id":2966,"name":"war drum","chance":910,"max":1},{"id":7439,"name":"berserk potion","chance":910,"max":1},{"id":7419,"name":"dreaded cleaver","chance":300,"max":1}],"missing":0,"source":"data-otservbr-global/monster/giants/orclops_ravager.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Broken Shaper","lookType":932,"lookColors":[94,76,0,82],"hp":2200,"xp":1800,"speed":155,"armor":37,"defense":25,"elements":{"PHYSICALDAMAGE":10,"ENERGYDAMAGE":-15,"EARTHDAMAGE":30,"FIREDAMAGE":-15,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":20,"HOLYDAMAGE":20,"DEATHDAMAGE":0},"loot":[{"id":3035,"name":"platinum coin","chance":70320,"max":2},{"id":24383,"name":"cave turnip","chance":20000,"max":2},{"id":24384,"name":"ancient belt buckle","chance":17000,"max":1},{"id":24385,"name":"cracked alabaster vase","chance":20000,"max":1},{"id":24386,"name":"rhino horn carving","chance":13000,"max":1},{"id":24390,"name":"ancient coin","chance":4000,"max":1},{"id":3147,"name":"blank rune","chance":15000,"max":1},{"id":3577,"name":"meat","chance":50320,"max":2},{"id":5021,"name":"orichalcum pearl","chance":5000,"max":2},{"id":5912,"name":"blue piece of cloth","chance":1000,"max":2},{"id":5913,"name":"brown piece of cloth","chance":5000,"max":2},{"id":5914,"name":"yellow piece of cloth","chance":2000,"max":2},{"id":3079,"name":"boots of haste","chance":230,"max":1},{"id":239,"name":"great health potion","chance":7000,"max":1},{"id":3284,"name":"ice rapier","chance":1000,"max":1},{"id":3046,"name":"magic light wand","chance":1000,"max":1},{"id":22193,"name":"onyx chip","chance":4200,"max":1},{"id":3098,"name":"ring of healing","chance":2000,"max":1},{"id":3030,"name":"small ruby","chance":3000,"max":1},{"id":3029,"name":"small sapphire","chance":5000,"max":1},{"id":3725,"name":"brown mushroom","chance":6500,"max":5}],"missing":1,"missingLoot":[{"name":null,"id":3031,"chance":100320,"reason":"unresolved item or chance"}],"source":"data-otservbr-global/monster/humanoids/broken_shaper.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Bulltaur Alchemist","lookType":1718,"lookColors":null,"hp":5690,"xp":4500,"speed":160,"armor":67,"defense":67,"elements":{"PHYSICALDAMAGE":30,"ENERGYDAMAGE":0,"EARTHDAMAGE":-20,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":15,"HOLYDAMAGE":-5,"DEATHDAMAGE":-5},"loot":[{"id":3035,"name":"platinum coin","chance":51528,"max":30},{"id":239,"name":"great health potion","chance":5540,"max":1},{"id":9058,"name":"gold ingot","chance":3534,"max":1},{"id":7643,"name":"ultimate health potion","chance":2722,"max":1},{"id":238,"name":"great mana potion","chance":2006,"max":1},{"id":3036,"name":"violet gem","chance":1862,"max":1},{"id":23373,"name":"ultimate mana potion","chance":1385,"max":1},{"id":3041,"name":"blue gem","chance":1003,"max":1},{"id":3063,"name":"gold ring","chance":1003,"max":1},{"id":21168,"name":"alloy legs","chance":1003,"max":1},{"id":32769,"name":"white gem","chance":669,"max":1},{"id":10438,"name":"spellweaver's robe","chance":621,"max":1}],"missing":3,"missingLoot":[{"name":null,"id":44736,"chance":15234,"reason":"unresolved item or chance"},{"name":null,"id":44739,"chance":9169,"reason":"unresolved item or chance"},{"name":null,"id":44740,"chance":6256,"reason":"unresolved item or chance"}],"source":"data-otservbr-global/monster/humanoids/bulltaur_alchemist.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Bulltaur Brute","lookType":1717,"lookColors":null,"hp":6560,"xp":4700,"speed":170,"armor":78,"defense":100,"elements":{"PHYSICALDAMAGE":30,"ENERGYDAMAGE":-5,"EARTHDAMAGE":-20,"FIREDAMAGE":10,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":10,"HOLYDAMAGE":-10,"DEATHDAMAGE":0},"loot":[{"id":3035,"name":"platinum coin","chance":53709,"max":33},{"id":9057,"name":"small topaz","chance":10239,"max":3},{"id":21175,"name":"mino shield","chance":2950,"max":1},{"id":3097,"name":"dwarven ring","chance":2516,"max":1},{"id":3048,"name":"might ring","chance":1432,"max":1},{"id":3036,"name":"violet gem","chance":1258,"max":1},{"id":3041,"name":"blue gem","chance":954,"max":1},{"id":3040,"name":"gold nugget","chance":824,"max":1},{"id":3322,"name":"dragon hammer","chance":694,"max":1},{"id":32769,"name":"white gem","chance":607,"max":1}],"missing":3,"missingLoot":[{"name":null,"id":44736,"chance":16095,"reason":"unresolved item or chance"},{"name":null,"id":44738,"chance":13883,"reason":"unresolved item or chance"},{"name":null,"id":44737,"chance":9718,"reason":"unresolved item or chance"}],"source":"data-otservbr-global/monster/humanoids/bulltaur_brute.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Bulltaur Forgepriest","lookType":1719,"lookColors":null,"hp":6840,"xp":6400,"speed":73,"armor":73,"defense":73,"elements":{"PHYSICALDAMAGE":20,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":15,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":-10,"HOLYDAMAGE":0,"DEATHDAMAGE":-10},"loot":[{"id":3035,"name":"platinum coin","chance":52410,"max":45},{"id":9057,"name":"small topaz","chance":9889,"max":3},{"id":9058,"name":"gold ingot","chance":2719,"max":1},{"id":5944,"name":"soul orb","chance":1669,"max":1},{"id":3041,"name":"blue gem","chance":1236,"max":1},{"id":16096,"name":"wand of defiance","chance":1236,"max":1},{"id":825,"name":"lightning robe","chance":989,"max":1},{"id":3040,"name":"gold nugget","chance":803,"max":1},{"id":8074,"name":"spellbook of mind control","chance":742,"max":1},{"id":32769,"name":"white gem","chance":618,"max":1},{"id":3081,"name":"stone skin amulet","chance":556,"max":1},{"id":3036,"name":"violet gem","chance":433,"max":1}],"missing":3,"missingLoot":[{"name":null,"id":44736,"chance":16131,"reason":"unresolved item or chance"},{"name":null,"id":44741,"chance":8035,"reason":"unresolved item or chance"},{"name":null,"id":44742,"chance":3832,"reason":"unresolved item or chance"}],"source":"data-otservbr-global/monster/humanoids/bulltaur_forgepriest.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Chakoya Toolshaper","lookType":259,"lookColors":null,"hp":80,"xp":40,"speed":68,"armor":7,"defense":10,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":-15,"EARTHDAMAGE":0,"FIREDAMAGE":40,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":100,"HOLYDAMAGE":10,"DEATHDAMAGE":-5},"loot":[{"id":3031,"name":"gold coin","chance":77810,"max":20},{"id":3286,"name":"mace","chance":5300,"max":1},{"id":3441,"name":"bone shield","chance":720,"max":1},{"id":3456,"name":"pick","chance":1100,"max":1},{"id":3578,"name":"fish","chance":25060,"max":2},{"id":3580,"name":"northern pike","chance":70,"max":1},{"id":7158,"name":"rainbow trout","chance":140,"max":1},{"id":7159,"name":"green perch","chance":70,"max":1},{"id":7381,"name":"mammoth whopper","chance":160,"max":1},{"id":7441,"name":"ice cube","chance":450,"max":1},{"id":20356,"name":"fireproof horn","chance":390,"max":1}],"missing":0,"source":"data-otservbr-global/monster/humanoids/chakoya_toolshaper.lua","originalBestiary":{"first":25,"second":250,"total":500,"stars":2},"referenceOnly":true},{"name":"Chakoya Tribewarden","lookType":249,"lookColors":null,"hp":68,"xp":40,"speed":62,"armor":9,"defense":10,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":-15,"EARTHDAMAGE":0,"FIREDAMAGE":25,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":100,"HOLYDAMAGE":10,"DEATHDAMAGE":-5},"loot":[{"id":3031,"name":"gold coin","chance":79590,"max":20},{"id":3294,"name":"short sword","chance":4810,"max":1},{"id":3441,"name":"bone shield","chance":1030,"max":1},{"id":3578,"name":"fish","chance":19370,"max":1},{"id":3580,"name":"northern pike","chance":60,"max":1},{"id":7158,"name":"rainbow trout","chance":50,"max":1},{"id":7159,"name":"green perch","chance":100,"max":1},{"id":7381,"name":"mammoth whopper","chance":130,"max":1},{"id":20356,"name":"fireproof horn","chance":350,"max":1}],"missing":0,"source":"data-otservbr-global/monster/humanoids/chakoya_tribewarden.lua","originalBestiary":{"first":25,"second":250,"total":500,"stars":2},"referenceOnly":true},{"name":"Chakoya Windcaller","lookType":260,"lookColors":null,"hp":84,"xp":48,"speed":71,"armor":7,"defense":10,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":-15,"EARTHDAMAGE":0,"FIREDAMAGE":50,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":100,"HOLYDAMAGE":20,"DEATHDAMAGE":-8},"loot":[{"id":3031,"name":"gold coin","chance":71170,"max":27},{"id":3354,"name":"brass helmet","chance":4390,"max":1},{"id":3441,"name":"bone shield","chance":960,"max":1},{"id":3578,"name":"fish","chance":30790,"max":3},{"id":3580,"name":"northern pike","chance":40,"max":1},{"id":7158,"name":"rainbow trout","chance":40,"max":1},{"id":7159,"name":"green perch","chance":110,"max":1},{"id":20356,"name":"fireproof horn","chance":410,"max":1}],"missing":0,"source":"data-otservbr-global/monster/humanoids/chakoya_windcaller.lua","originalBestiary":{"first":25,"second":250,"total":500,"stars":2},"referenceOnly":true},{"name":"Crazed Summer Rearguard","lookType":1136,"lookColors":[114,94,3,121],"hp":5300,"xp":4700,"speed":200,"armor":76,"defense":20,"elements":{"PHYSICALDAMAGE":-10,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":40,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":-25,"HOLYDAMAGE":20,"DEATHDAMAGE":0},"loot":[{"id":675,"name":"small enchanted sapphire","chance":790,"max":2},{"id":3035,"name":"platinum coin","chance":85000,"max":11},{"id":5921,"name":"heaven blossom","chance":10500,"max":1},{"id":30005,"name":"dream essence egg","chance":8500,"max":1},{"id":9635,"name":"elvish talisman","chance":7200,"max":1},{"id":16120,"name":"violet crystal shard","chance":4500,"max":1},{"id":676,"name":"small enchanted ruby","chance":6000,"max":1},{"id":16126,"name":"red crystal fragment","chance":4500,"max":1},{"id":25735,"name":"leaf star","chance":4000,"max":8},{"id":23529,"name":"ring of blue plasma","chance":2500,"max":1},{"id":29995,"name":"sun fruit","chance":890,"max":1},{"id":23542,"name":"collar of blue plasma","chance":900,"max":1},{"id":3575,"name":"wood cape","chance":1300,"max":1},{"id":3028,"name":"small diamond","chance":600,"max":1},{"id":3037,"name":"yellow gem","chance":1000,"max":1},{"id":16163,"name":"crystal crossbow","chance":500,"max":1}],"missing":1,"missingLoot":[{"name":"power bolt","id":null,"chance":1000000,"reason":"unresolved item or chance"}],"source":"data-otservbr-global/monster/humanoids/crazed_summer_rearguard.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Crazed Summer Vanguard","lookType":1137,"lookColors":[114,93,3,83],"hp":5500,"xp":5000,"speed":195,"armor":77,"defense":20,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":50,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":-30,"HOLYDAMAGE":20,"DEATHDAMAGE":0},"loot":[{"id":3035,"name":"platinum coin","chance":85000,"max":13},{"id":11465,"name":"elven astral observer","chance":30000,"max":2},{"id":30005,"name":"dream essence egg","chance":8600,"max":1},{"id":8044,"name":"belted cape","chance":9500,"max":1},{"id":3265,"name":"two handed sword","chance":7400,"max":1},{"id":647,"name":"seeds","chance":8600,"max":1},{"id":3307,"name":"scimitar","chance":6800,"max":1},{"id":3291,"name":"knife","chance":6600,"max":1},{"id":3085,"name":"dragon necklace","chance":7150,"max":1},{"id":817,"name":"magma amulet","chance":5500,"max":1},{"id":3075,"name":"wand of dragonbreath","chance":4800,"max":1},{"id":8093,"name":"wand of draconia","chance":4800,"max":1},{"id":818,"name":"magma boots","chance":2900,"max":1},{"id":29995,"name":"sun fruit","chance":900,"max":1},{"id":7443,"name":"bullseye potion","chance":300,"max":1}],"missing":0,"source":"data-otservbr-global/monster/humanoids/crazed_summer_vanguard.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Crazed Winter Rearguard","lookType":1136,"lookColors":[47,7,0,85],"hp":5200,"xp":4700,"speed":200,"armor":76,"defense":20,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":-15,"EARTHDAMAGE":-20,"FIREDAMAGE":-20,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":40,"HOLYDAMAGE":0,"DEATHDAMAGE":20},"loot":[{"id":3035,"name":"platinum coin","chance":86000,"max":5},{"id":16126,"name":"red crystal fragment","chance":2000,"max":1},{"id":3039,"name":"red gem","chance":330,"max":1},{"id":3284,"name":"ice rapier","chance":17200,"max":1},{"id":7643,"name":"ultimate health potion","chance":16850,"max":1},{"id":7642,"name":"great spirit potion","chance":15780,"max":1},{"id":30058,"name":"ice flower","chance":9000,"max":2},{"id":3061,"name":"life crystal","chance":7900,"max":1},{"id":30005,"name":"dream essence egg","chance":8750,"max":1},{"id":11465,"name":"elven astral observer","chance":7600,"max":1},{"id":829,"name":"glacier mask","chance":6000,"max":1},{"id":3070,"name":"moonlight rod","chance":5400,"max":1},{"id":675,"name":"small enchanted sapphire","chance":4700,"max":7},{"id":8083,"name":"northwind rod","chance":2360,"max":1},{"id":815,"name":"glacier amulet","chance":2930,"max":1},{"id":3067,"name":"hailstorm rod","chance":2660,"max":1},{"id":824,"name":"glacier robe","chance":1930,"max":1},{"id":16125,"name":"cyan crystal fragment","chance":2100,"max":1},{"id":3082,"name":"elven amulet","chance":1260,"max":1},{"id":3041,"name":"blue gem","chance":330,"max":1}],"missing":0,"source":"data-otservbr-global/monster/humanoids/crazed_winter_rearguard.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Crazed Winter Vanguard","lookType":1137,"lookColors":[8,67,8,1],"hp":5800,"xp":5400,"speed":190,"armor":77,"defense":20,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":-20,"EARTHDAMAGE":-15,"FIREDAMAGE":-30,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":50,"HOLYDAMAGE":0,"DEATHDAMAGE":15},"loot":[{"id":3035,"name":"platinum coin","chance":85000,"max":13},{"id":30058,"name":"ice flower","chance":13000,"max":1},{"id":676,"name":"small enchanted ruby","chance":13300,"max":1},{"id":11474,"name":"miraculum","chance":10100,"max":1},{"id":7643,"name":"ultimate health potion","chance":9300,"max":1},{"id":30005,"name":"dream essence egg","chance":8500,"max":1},{"id":24961,"name":"tiger eye","chance":6900,"max":1},{"id":8083,"name":"northwind rod","chance":6000,"max":1},{"id":815,"name":"glacier amulet","chance":5000,"max":1},{"id":3284,"name":"ice rapier","chance":6250,"max":1},{"id":824,"name":"glacier robe","chance":2500,"max":1},{"id":3082,"name":"elven amulet","chance":720,"max":1},{"id":3041,"name":"blue gem","chance":200,"max":1}],"missing":0,"source":"data-otservbr-global/monster/humanoids/crazed_winter_vanguard.lua","originalBestiary":{"first":100,"second":1000,"total":2500,"stars":4},"referenceOnly":true},{"name":"Dwarf Henchman","lookType":160,"lookColors":[115,77,93,114],"hp":350,"xp":15,"speed":105,"armor":16,"defense":10,"elements":{"PHYSICALDAMAGE":0,"ENERGYDAMAGE":0,"EARTHDAMAGE":0,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":0,"HOLYDAMAGE":0,"DEATHDAMAGE":0},"loot":[],"missing":0,"source":"data-otservbr-global/monster/humanoids/dwarf_henchman.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Enslaved Dwarf","lookType":494,"lookColors":null,"hp":3800,"xp":2700,"speed":135,"armor":60,"defense":30,"elements":{"PHYSICALDAMAGE":-3,"ENERGYDAMAGE":5,"EARTHDAMAGE":30,"FIREDAMAGE":100,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":10,"HOLYDAMAGE":0,"DEATHDAMAGE":15},"loot":[{"id":3031,"name":"gold coin","chance":50000,"max":99},{"id":3031,"name":"gold coin","chance":50000,"max":50},{"id":3032,"name":"small emerald","chance":10290,"max":2},{"id":3033,"name":"small amethyst","chance":10680,"max":2},{"id":3035,"name":"platinum coin","chance":100000,"max":6},{"id":3092,"name":"axe ring","chance":1550,"max":1},{"id":3279,"name":"war hammer","chance":5050,"max":1},{"id":3369,"name":"warrior helmet","chance":580,"max":1},{"id":3415,"name":"guardian shield","chance":2300,"max":1},{"id":3428,"name":"tower shield","chance":190,"max":1},{"id":3432,"name":"ancient shield","chance":3690,"max":1},{"id":3725,"name":"brown mushroom","chance":15150,"max":2},{"id":5880,"name":"iron ore","chance":11070,"max":1},{"id":7413,"name":"titan axe","chance":1170,"max":1},{"id":7437,"name":"sapphire hammer","chance":80,"max":1},{"id":7452,"name":"spiked squelcher","chance":80,"max":1},{"id":7454,"name":"glorious axe","chance":1940,"max":1},{"id":238,"name":"great mana potion","chance":6660,"max":2},{"id":239,"name":"great health potion","chance":7960,"max":1},{"id":10310,"name":"shiny stone","chance":4660,"max":1},{"id":12600,"name":"coal","chance":780,"max":1},{"id":16121,"name":"green crystal shard","chance":1750,"max":1},{"id":16122,"name":"green crystal splinter","chance":3110,"max":1},{"id":16123,"name":"brown crystal splinter","chance":5630,"max":2},{"id":16126,"name":"red crystal fragment","chance":3690,"max":1},{"id":16142,"name":"drill bolt","chance":3690,"max":5}],"missing":0,"source":"data-otservbr-global/monster/humanoids/enslaved_dwarf.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true},{"name":"Execowtioner","lookType":609,"lookColors":null,"hp":3500,"xp":2400,"speed":135,"armor":40,"defense":40,"elements":{"PHYSICALDAMAGE":10,"ENERGYDAMAGE":10,"EARTHDAMAGE":15,"FIREDAMAGE":0,"LIFEDRAIN":0,"MANADRAIN":0,"DROWNDAMAGE":0,"ICEDAMAGE":10,"HOLYDAMAGE":0,"DEATHDAMAGE":15},"loot":[{"id":3031,"name":"gold coin","chance":100000,"max":198},{"id":3035,"name":"platinum coin","chance":67610,"max":3},{"id":9058,"name":"gold ingot","chance":390,"max":1},{"id":5911,"name":"red piece of cloth","chance":3230,"max":1},{"id":5878,"name":"minotaur leather","chance":14710,"max":1},{"id":11472,"name":"minotaur horn","chance":6580,"max":2},{"id":21201,"name":"execowtioner mask","chance":13160,"max":1},{"id":239,"name":"great health potion","chance":11480,"max":1},{"id":238,"name":"great mana potion","chance":10060,"max":1},{"id":3577,"name":"meat","chance":7230,"max":1},{"id":9057,"name":"small topaz","chance":5810,"max":2},{"id":3030,"name":"small ruby","chance":4520,"max":2},{"id":7412,"name":"butcher's axe","chance":900,"max":1},{"id":3381,"name":"crown armor","chance":770,"max":1},{"id":21176,"name":"execowtioner axe","chance":1420,"max":1},{"id":3318,"name":"knight axe","chance":770,"max":1},{"id":7413,"name":"titan axe","chance":390,"max":1},{"id":7401,"name":"minotaur trophy","chance":520,"max":1}],"missing":0,"source":"data-otservbr-global/monster/humanoids/execowtioner.lua","originalBestiary":{"first":50,"second":500,"total":1000,"stars":3},"referenceOnly":true}]
VORVIK_DATA_BESTIARY_B_END */

/* VORVIK_DATA_BESTIARY_REVIEW_BEGIN
[{"path":"data-otservbr-global/monster/amphibics/deathspawn.lua","reason":"no native Bestiary table","name":"Deathspawn"},{"path":"data-otservbr-global/monster/birds/agressive_chicken.lua","reason":"no native Bestiary table","name":"Agressive Chicken"},{"path":"data-otservbr-global/monster/birds/tame_terror_bird.lua","reason":"no native Bestiary table","name":"Tame Terror Bird"},{"path":"data-otservbr-global/monster/giants/beast_hulking_prehemoth.lua","reason":"no native Bestiary table","name":"Beast Hulking Prehemoth"},{"path":"data-otservbr-global/monster/giants/cyclops.lua","reason":"already catalogued","name":"Cyclops"},{"path":"data-otservbr-global/monster/humanoids/cheese_thief.lua","reason":"no native Bestiary table","name":"Cheese Thief"},{"path":"data-otservbr-global/monster/humanoids/dwarf.lua","reason":"already catalogued","name":"Dwarf"},{"path":"data-otservbr-global/monster/humanoids/dwarf_miner.lua","reason":"no native Bestiary table","name":"Dwarf Miner"},{"path":"data-otservbr-global/monster/humanoids/dwarf_soldier.lua","reason":"already catalogued","name":"Dwarf Soldier"},{"path":"data-otservbr-global/monster/humanoids/elf.lua","reason":"already catalogued","name":"Elf"},{"path":"data-otservbr-global/monster/humanoids/elf_scout.lua","reason":"already catalogued","name":"Elf Scout"},{"path":"data-otservbr-global/monster/humanoids/elite_pirat.lua","reason":"no native Bestiary table","name":"Elite Pirat"},{"path":"data-otservbr-global/monster/humanoids/furious_orc_berserker.lua","reason":"no native Bestiary table","name":"Furious Orc Berserker"},{"path":"data-otservbr-global/monster/humanoids/glooth_powered_minotaur.lua","reason":"no native Bestiary table","name":"Glooth Powered Minotaur"},{"path":"data-otservbr-global/monster/humanoids/minotaur_bruiser.lua","reason":"no native Bestiary table","name":"Minotaur Bruiser"},{"path":"data-otservbr-global/monster/humanoids/minotaur_occultist.lua","reason":"no native Bestiary table","name":"Minotaur Occultist"},{"path":"data-otservbr-global/monster/humanoids/minotaur_poacher.lua","reason":"no native Bestiary table","name":"Minotaur Poacher"},{"path":"data-otservbr-global/monster/humanoids/minotaur_totem.lua","reason":"no native Bestiary table","name":"Minotaur Totem"},{"path":"data-otservbr-global/monster/humanoids/orc.lua","reason":"already catalogued","name":"Orc"},{"path":"data-otservbr-global/monster/humanoids/orc_warrior.lua","reason":"already catalogued","name":"Orc Warrior"},{"path":"data-otservbr-global/monster/humanoids/pirat_artillerist.lua","reason":"no native Bestiary table","name":"Pirat Artillerist"},{"path":"data-otservbr-global/monster/humanoids/running_elite_orc_guard.lua","reason":"no native Bestiary table","name":"Running Elite Orc Guard"},{"path":"data-otservbr-global/monster/humanoids/troll.lua","reason":"already catalogued","name":"Troll"},{"path":"data-otservbr-global/monster/humanoids/young_troll.lua","reason":"no native Bestiary table","name":"Young Troll"},{"path":"data-otservbr-global/monster/humans/amazon.lua","reason":"already catalogued","name":"Amazon"},{"path":"data-otservbr-global/monster/humans/angry_adventurer.lua","reason":"no native Bestiary table","name":"Angry Adventurer"},{"path":"data-otservbr-global/monster/humans/carnisylvan_sapling.lua","reason":"no native Bestiary table","name":"Carnisylvan Sapling"},{"path":"data-otservbr-global/monster/humans/hardened_usurper_archer.lua","reason":"no native Bestiary table","name":"Hardened Usurper Archer"},{"path":"data-otservbr-global/monster/humans/hardened_usurper_knight.lua","reason":"no native Bestiary table","name":"Hardened Usurper Knight"},{"path":"data-otservbr-global/monster/humans/hardened_usurper_warlock.lua","reason":"no native Bestiary table","name":"Hardened Usurper Warlock"},{"path":"data-otservbr-global/monster/humans/lion_archer.lua","reason":"no native Bestiary table","name":"Lion Archer"},{"path":"data-otservbr-global/monster/humans/lion_knight.lua","reason":"no native Bestiary table","name":"Lion Knight"},{"path":"data-otservbr-global/monster/humans/lion_warlock.lua","reason":"no native Bestiary table","name":"Lion Warlock"},{"path":"data-otservbr-global/monster/humans/monk_of_the_order.lua","reason":"no native Bestiary table","name":"Monk of the Order"},{"path":"data-otservbr-global/monster/humans/necromancer_servant.lua","reason":"no native Bestiary table","name":"Necromancer Servant"},{"path":"data-otservbr-global/monster/humans/nomad.lua","reason":"already catalogued","name":"Nomad"},{"path":"data-otservbr-global/monster/magicals/fahim_the_wise.lua","reason":"no native Bestiary table","name":"Fahim the Wise"},{"path":"data-otservbr-global/monster/magicals/merikh_the_slaughterer.lua","reason":"no native Bestiary table","name":"Merikh the Slaughterer"},{"path":"data-otservbr-global/monster/magicals/phantasm_summon.lua","reason":"no native Bestiary table","name":"Phantasm Summon"},{"path":"data-otservbr-global/monster/magicals/shiversleep.lua","reason":"no native Bestiary table","name":"Shiversleep"},{"path":"data-otservbr-global/monster/mammals/bear.lua","reason":"already catalogued","name":"Bear"},{"path":"data-otservbr-global/monster/mammals/boar.lua","reason":"already catalogued","name":"Boar"},{"path":"data-otservbr-global/monster/mammals/cave_rat.lua","reason":"already catalogued","name":"Cave Rat"},{"path":"data-otservbr-global/monster/mammals/desperate_white_deer.lua","reason":"no native Bestiary table","name":"Desperate White Deer"},{"path":"data-otservbr-global/monster/mammals/donkey.lua","reason":"no native Bestiary table","name":"Donkey"},{"path":"data-otservbr-global/monster/mammals/enraged_squirrel.lua","reason":"no native Bestiary table","name":"Enraged Squirrel"},{"path":"data-otservbr-global/monster/mammals/enraged_white_deer.lua","reason":"no native Bestiary table","name":"Enraged White Deer"},{"path":"data-otservbr-global/monster/mammals/giant_beaver.lua","reason":"no native Bestiary table","name":"Giant Beaver"},{"path":"data-otservbr-global/monster/mammals/lion.lua","reason":"already catalogued","name":"Lion"},{"path":"data-otservbr-global/monster/mammals/poodle.lua","reason":"no native Bestiary table","name":"Poodle"},{"path":"data-otservbr-global/monster/mammals/thieving_squirrel.lua","reason":"no native Bestiary table","name":"Thieving Squirrel"},{"path":"data-otservbr-global/monster/mammals/wild_dog.lua","reason":"no native Bestiary table","name":"Wild Dog"},{"path":"data-otservbr-global/monster/mammals/wolf.lua","reason":"already catalogued","name":"Wolf"},{"path":"data-otservbr-global/monster/reptiles/corrupt_naga.lua","reason":"no native Bestiary table","name":"Corrupt Naga"},{"path":"data-otservbr-global/monster/reptiles/dreadmaw.lua","reason":"no native Bestiary table","name":"Dreadmaw"},{"path":"data-otservbr-global/monster/reptiles/fungosaurus.lua","reason":"no native Bestiary table","name":"Fungosaurus"},{"path":"data-otservbr-global/monster/reptiles/rogue_naga.lua","reason":"no native Bestiary table","name":"Rogue Naga"},{"path":"data-otservbr-global/monster/slimes/slime.lua","reason":"already catalogued","name":"Slime"},{"path":"data-otservbr-global/monster/undeads/ahau.lua","reason":"no native Bestiary table","name":"Ahau"},{"path":"data-otservbr-global/monster/undeads/hazardous_phantom.lua","reason":"no native Bestiary table","name":"Hazardous Phantom"},{"path":"data-otservbr-global/monster/vermins/burrowing_beetle.lua","reason":"no native Bestiary table","name":"Burrowing Beetle"},{"path":"data-otservbr-global/monster/vermins/carrion_worm.lua","reason":"already catalogued","name":"Carrion Worm"},{"path":"data-otservbr-global/monster/vermins/cockroach.lua","reason":"no native Bestiary table","name":"Cockroach"},{"path":"data-otservbr-global/monster/vermins/enpa_yolo.lua","reason":"no native Bestiary table","name":"Enpa Yolo"},{"path":"data-otservbr-global/monster/vermins/lesser_swarmer.lua","reason":"no native Bestiary table","name":"Lesser Swarmer"},{"path":"data-otservbr-global/monster/vermins/parasite.lua","reason":"no native Bestiary table","name":"Parasite"},{"path":"data-otservbr-global/monster/vermins/rotworm.lua","reason":"already catalogued","name":"Rotworm"},{"path":"data-otservbr-global/monster/vermins/spider.lua","reason":"already catalogued","name":"Spider"},{"path":"data-otservbr-global/monster/vermins/swarmer_hatchling.lua","reason":"no native Bestiary table","name":"Swarmer Hatchling"},{"path":"data-otservbr-global/monster/wild_magics/wild_fire_magic.lua","reason":"no native Bestiary table","name":"Wild Fire Magic"},{"path":"data-otservbr-global/monster/wild_magics/wild_fury_magic.lua","reason":"no native Bestiary table","name":"Wild Fury Magic"},{"path":"data-otservbr-global/monster/wild_magics/wild_nature_magic.lua","reason":"no native Bestiary table","name":"Wild Nature Magic"},{"path":"data-otservbr-global/monster/wild_magics/wild_water_magic.lua","reason":"no native Bestiary table","name":"Wild Water Magic"}]
VORVIK_DATA_BESTIARY_REVIEW_END */
