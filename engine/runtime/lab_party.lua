-- Isolated multiplayer fixture for CI only. No production network entry point.
local event=GlobalEvent("IlhamaLabParty")
local phase=0
local monsterId
local xpA,xpB
local function same(p,x,y)
    return p.x==x and p.y==y and p.z==7
end
local function report(status,a,b,shared)
    local f=assert(io.open("ilhama-lab-party-ack.tmp","w"))
    f:write(string.format("%s %d %d %d\n",status,a,b,shared))
    f:close()
    assert(os.rename("ilhama-lab-party-ack.tmp","ilhama-lab-party-ack.txt"))
end
function event.onThink(interval)
    if phase==2 then return true end
    local a=Player("Ilhama Lab Adventurer")
    local b=Player("Ilhama Lab Partner")
    if not a or not b or a:getGuid()~=1 or b:getGuid()~=2 then return true end
    if phase==0 then
        local f=io.open("ilhama-lab-party-start.txt","r")
        if not f then return true end
        local command=f:read("*l")
        f:close()
        if command~="start" then return true end
        assert(same(a:getPosition(),280,280) and same(b:getPosition(),281,280))
        assert(not a:getParty() and not b:getParty())
        local group=assert(Party(a))
        assert(group:addInvite(b))
        assert(group:addMember(b))
        assert(group:getMemberCount()==1 and group:getLeader():getId()==a:getId())
        assert(a:setStamina(720) and b:setStamina(720))
        assert(a:teleportTo(Position(772,260,7),false))
        assert(b:teleportTo(Position(774,260,7),false))
        assert(same(a:getPosition(),772,260) and same(b:getPosition(),774,260))
        assert(group:setSharedExperience(true))
        xpA,xpB=a:getExperience(),b:getExperience()
        local m=assert(Game.createMonster("Ilhama Lab Mossling",Position(773,260,7),false,false))
        monsterId=m:getId()
        -- Small fixed game-combat contributions exercise native participation tracking.
        -- No direct XP grant, manual party shareExperience call or synthetic tick injection.
        assert(doTargetCombat(a,m,COMBAT_PHYSICALDAMAGE,-2,-2,CONST_ME_NONE))
        assert(doTargetCombat(b,m,COMBAT_PHYSICALDAMAGE,-2,-2,CONST_ME_NONE))
        assert(m:getHealth()==8,"native damage contribution not recorded")
        assert(group:isSharedExperienceActive() and group:isSharedExperienceEnabled(),
            "native shared experience not enabled")
        assert(doTargetCombat(a,m,COMBAT_PHYSICALDAMAGE,-8,-8,CONST_ME_NONE))
        phase=1
    elseif phase==1 then
        if Creature(monsterId) then return true end
        local group=assert(a:getParty())
        assert(b:getParty()==group and group:isSharedExperienceEnabled())
        local da,db=a:getExperience()-xpA,b:getExperience()-xpB
        assert(da>0 and da==db,"native party XP not equally awarded")
        assert(group:disband())
        assert(not a:getParty() and not b:getParty())
        assert(a:teleportTo(Position(280,280,7),false))
        assert(b:teleportTo(Position(281,280,7),false))
        assert(a:save() and b:save())
        phase=2
        report("done",da,db,1)
    end
    return true
end
event:interval(1000)
event:register()
