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
function event.onThink(interval)
    local p = Player("Ilhama Lab Adventurer")
    if not p or p:getGuid() ~= 1 then return true end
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
    ack(id,allowed and same(actual,dest),actual)
    return true
end
event:interval(1000)
event:register()
