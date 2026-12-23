-- CI-only bridge, installed into a disposable TFS checkout by smoke.sh.
-- Never install in a public or persistent server. No network listener.
local event = GlobalEvent("IlhamaLabMovement")
local lastId = -1
local function same(a,b)
    return a.x == b.x and a.y == b.y and a.z == b.z
end
local town = Position(280,280,7)
local entry = Position(515,259,7)
local function inForest(p)
    return p.z == 7 and p.x >= 515 and p.x <= 532 and p.y >= 259 and p.y <= 276
end
local function ack(id, ok, p)
    local f = assert(io.open("ilhama-lab-ack.tmp","w"))
    f:write(string.format("%d %d %d %d %d\n",id,ok and 1 or 0,p.x,p.y,p.z))
    f:close()
    assert(os.rename("ilhama-lab-ack.tmp","ilhama-lab-ack.txt"))
end

-- One encounter in the disposable fixture. All rewards come from TFS.
local fight = nil
local encounter = 0
local deathPosition = nil
local deathEvent = CreatureEvent("IlhamaLabMosslingDeath")
function deathEvent.onDeath(creature, corpse, killer, mostDamageKiller)
    if fight and creature:getId() == fight.id and
       mostDamageKiller and mostDamageKiller:getId() == fight.playerId then
        deathPosition = creature:getPosition()
    end
    return true
end
deathEvent:register()

local function reportFight(status, p, gold)
    local f = assert(io.open("ilhama-lab-fight.tmp","w"))
    f:write(string.format("%s %d %d %d %d %d %d %d\n",status,encounter,p:getStamina(),
        p:getHealth(),p:getMana(),p:getExperience()-fight.xp,
        p:getItemCount(2148)-fight.gold,gold or 0))
    f:close()
    assert(os.rename("ilhama-lab-fight.tmp","ilhama-lab-fight.txt"))
end

local function startFight(p)
    if fight and not fight.done then return end
    encounter=encounter+1
    assert(encounter<=2)
    deathPosition=nil
    if encounter==2 then assert(p:setStamina(0)) end
    local bag = p:getSlotItem(CONST_SLOT_BACKPACK)
    if not bag then bag = p:addItem(1987,1,false,CONST_SLOT_BACKPACK) end
    assert(bag and bag:isContainer(),"fixture backpack unavailable")
    local m = assert(Game.createMonster("Ilhama Lab Mossling",Position(encounter==1 and 519 or 523,259,7),false,false))
    fight = {id=m:getId(),playerId=p:getId(),xp=p:getExperience(),
        gold=p:getItemCount(2148),done=false}
    assert(m:registerEvent("IlhamaLabMosslingDeath"))
    assert(p:setTarget(m))
    reportFight("busy",p,0)
end

local function pollFight(p)
    if not fight or fight.done then return end
    if Creature(fight.id) then
        reportFight("busy",p,0)
        return
    end
    assert(deathPosition,"monster removed without credited kill")
    local tile = assert(Tile(deathPosition))
    local corpse
    for _,item in ipairs(tile:getItems() or {}) do
        if item:getId()==5964 and item:isContainer() and
           item:getCorpseOwner()==p:getId() then
            corpse=item
            break
        end
    end
    assert(corpse,"native loot container unavailable")
    local bag=assert(p:getSlotItem(CONST_SLOT_BACKPACK))
    local gold=0
    for _,item in ipairs(corpse:getItems()) do
        if item:getId()==2148 then
            local count=item:getCount()
            assert(item:moveTo(bag,0),"native loot transfer refused")
            gold=gold+count
        end
    end
    if encounter==1 then
        assert(p:getStamina()==720 and gold==1 and p:getExperience()>fight.xp,"positive stamina rewards missing")
    else
        assert(p:getStamina()==0 and gold==0 and p:getExperience()==fight.xp,"zero stamina granted rewards")
    end
    assert(p:getItemCount(2148)==fight.gold+gold,"loot not in inventory")
    fight.done=true
    reportFight("done",p,gold)
end


-- Single original, fixed-cost healing action for CI only. Not a spell API.
local actionId = 0
local actionReady = 0
local function publishActionState(p)
    local f=assert(io.open("ilhama-lab-action-state.tmp","w"))
    f:write(string.format("%d %d %d %d %d %d\n",p:getHealth(),
        p:getMaxHealth(),p:getMana(),p:getMaxMana(),p:getLevel(),p:getMagicLevel()))
    f:close()
    assert(os.rename("ilhama-lab-action-state.tmp","ilhama-lab-action-state.txt"))
end
local function pollAction(p)
    local position=p:getPosition()
    if not same(position,entry) or fight then return end
    publishActionState(p)
    local f=io.open("ilhama-lab-action.txt","r")
    if not f then return end
    local line=f:read("*l") or ""
    f:close()
    local id,kind=line:match("^(%d+) (%a+)$")
    id=tonumber(id)
    if not id or id<=actionId then return end
    actionId=id
    local hp,mana=p:getHealth(),p:getMana()
    local accepted=false
    if kind=="heal" and hp>0 and hp*100<=p:getMaxHealth()*75 and
       p:getLevel()>=8 and mana>=20 and os.time()>=actionReady then
        if p:addHealth(30) and p:getHealth()>hp then
            p:addMana(-20)
            actionReady=os.time()+2
            accepted=true
        end
    end
    local result=assert(io.open("ilhama-lab-action-ack.tmp","w"))
    result:write(string.format("%d %d %d %d %d %d\n",id,accepted and 1 or 0,
        hp,p:getHealth(),mana,p:getMana()))
    result:close()
    assert(os.rename("ilhama-lab-action-ack.tmp","ilhama-lab-action-ack.txt"))
    publishActionState(p)
end


-- CI-only messenger/depot fixture. Transfers one genuine earned coin.
-- No browser input, arbitrary item IDs, SQL writes or production entry point.
local storageId = 0
local dispatched = false
local function pollStorage(p)
    if not fight or not fight.done then return end
    local f=io.open("ilhama-lab-storage.txt","r")
    if not f then return end
    local line=f:read("*l") or ""
    f:close()
    local id,kind=line:match("^(%d+) (%a+)$")
    id=tonumber(id)
    if not id or id<=storageId then return end
    storageId=id
    local bag=assert(p:getSlotItem(CONST_SLOT_BACKPACK))
    local depot=assert(p:getDepotChest(1,true))
    local position=p:getPosition()
    local beforeBag=bag:getItemCountById(2148)
    local beforeDepot=depot:getItemCountById(2148)
    local accepted=false
    local source,dest
    if kind=="dispatch" and not dispatched and inForest(position) and encounter==1 then
        source,dest=bag,depot
    elseif kind=="deposit" and same(position,town) then
        source,dest=bag,depot
    elseif kind=="withdraw" and same(position,town) then
        source,dest=depot,bag
    end
    if source then
        for _,item in ipairs(source:getItems()) do
            if item:getId()==2148 and item:getCount()==1 then
                accepted=item:moveTo(dest,0)
                break
            end
        end
    end
    local afterBag=bag:getItemCountById(2148)
    local afterDepot=depot:getItemCountById(2148)
    assert(beforeBag+beforeDepot==afterBag+afterDepot,"coin conservation failed")
    if accepted then
        local delta=kind=="withdraw" and 1 or -1
        assert(afterBag==beforeBag+delta and afterDepot==beforeDepot-delta,
            "unexpected item transfer")
        if kind=="dispatch" then dispatched=true end
    else
        assert(afterBag==beforeBag and afterDepot==beforeDepot,"rejected transfer changed items")
    end
    assert(p:save(),"native player save failed")
    local out=assert(io.open("ilhama-lab-storage-ack.tmp","w"))
    out:write(string.format("%d %d %d %d\n",id,accepted and 1 or 0,afterBag,afterDepot))
    out:close()
    assert(os.rename("ilhama-lab-storage-ack.tmp","ilhama-lab-storage-ack.txt"))
end

function event.onThink(interval)
    local p = Player("Ilhama Lab Adventurer")
    if not p or p:getGuid() ~= 1 then return true end
    pollFight(p)
    pollAction(p)
    pollStorage(p)
    local f = io.open("ilhama-lab-command.txt","r")
    if not f then return true end
    local line = f:read("*l") or ""
    f:close()
    local id,kind,x,y,z = line:match("^(%d+) (%a+) (%d+) (%d+) (%d+)$")
    id,x,y,z = tonumber(id),tonumber(x),tonumber(y),tonumber(z)
    if not id or id <= lastId then return true end
    lastId = id
    local before = p:getPosition()
    local dest = Position(x,y,z)
    local allowed = false
    if fight and not fight.done then
        ack(id,false,before)
        return true
    end
    if kind == "observe" then
        allowed = id == 0 and same(before,town) and same(dest,town)
    elseif kind == "transfer" then
        if (same(before,town) and same(dest,entry)) or
           (inForest(before) and same(dest,town)) then
            allowed = p:teleportTo(dest,false)
        end
    elseif kind == "walk" and inForest(before) and inForest(dest) and
           math.abs(before.x-x)+math.abs(before.y-y)==1 then
        local tile = Tile(dest)
        if tile then
            p:move(tile)
            allowed = same(p:getPosition(),dest)
        end
    end
    local actual = p:getPosition()
    if allowed and kind=="walk" and (same(actual,Position(518,259,7)) or same(actual,Position(522,259,7))) then
        startFight(p)
    end
    ack(id,allowed and same(actual,dest),actual)
    return true
end
event:interval(1000)
event:register()
