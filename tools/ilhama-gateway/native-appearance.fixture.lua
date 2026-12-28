-- Executes the actual Lua adapter with controlled native-API fixtures.
-- Not a live login or evidence of pixel equivalence.
local function typeInfo(nx,ny,nz,layers,phases,first,dx,dy)
    local t={}
    local sprites={}
    for i=1,nx*ny*nz*layers*phases do sprites[i]=first+i-1 end
    function t:getNumPatternX() return nx end
    function t:getNumPatternY() return ny end
    function t:getNumPatternZ() return nz end
    function t:getLayers() return layers end
    function t:getAnimationPhases() return phases end
    function t:getSprites() return sprites end
    function t:getDisplacementX() return dx end
    function t:getDisplacementY() return dy end
    return t
end
local rider=typeInfo(4,3,2,2,4,100,8,8)
local mount=typeInfo(4,1,1,1,4,900,3,5)
g_things={getThingType=function(id,cat)
    assert(cat==1)
    return id==128 and rider or id==9 and mount or nil
end}
getOutfitColor=function(id) return {r=id,g=2,b=3,a=255} end
local creature={getDirection=function() return 5 end,isWalking=function() return false end}
local v=ilhamaCreatureSprite(creature,{type=128,mount=9,addons=2,head=21,body=22,legs=23,feet=24})
assert(v.pose=='stationary-phase0' and #v.parts==3)
assert(v.parts[1].frames[1]==901 and v.parts[1].dx==6 and v.parts[1].dy==10)
assert(v.parts[2].frames[1]==126 and v.parts[2].frames[2]==127)
assert(v.parts[3].frames[1]==142 and v.parts[3].frames[2]==143)
assert(v.parts[2].dx==3 and v.parts[2].dy==5 and v.parts[2].palette[4][1]==24)
assert(ilhamaSpriteQueue[901] and ilhamaSpriteQueue[143])
creature.isWalking=function() return true end
assert(ilhamaCreatureSprite(creature,{type=128})==nil)
print('Native appearance fixture passed')

-- Real-phase API fixture: verify distinct native rider/mount phase and offset.
creature.ilhamaCreaturePhase=function(self,mounted) return mounted and 2 or 1 end
creature.ilhamaPatternX=function() return 1 end
creature.ilhamaPatternZ=function() return 1 end
creature.ilhamaDrawOffset=function() return {x=-12,y=4} end
local moving=ilhamaCreatureSprite(creature,{type=128,mount=9,addons=2,head=21,body=22,legs=23,feet=24})
assert(moving.pose=='native-phase' and moving.ox==-12 and moving.oy==4)
assert(moving.parts[1].frames[1]==909)
assert(moving.parts[2].frames[1]==174 and moving.parts[2].frames[2]==175)
assert(moving.parts[3].frames[1]==190 and moving.parts[3].frames[2]==191)
g_things.getThingType=function(id,cat) assert(cat==0);return typeInfo(2,2,1,1,3,500,0,0) end
local item={getId=function() return 101 end,ilhamaItemPhase=function() return 2 end,
    ilhamaPatternX=function() return 1 end,ilhamaPatternY=function() return 1 end,ilhamaPatternZ=function() return 0 end}
assert(ilhamaStaticSprite(item).frames[1]==511)
print('Native movement and item phase fixture passed')

-- Native effect frame and projectile offset fixtures; never synthesize damage.
g_things.getThingType=function(id,cat)
    if cat==2 then return typeInfo(2,2,1,1,3,600,0,0) end
    assert(cat==3);return typeInfo(3,3,1,1,1,700,0,0)
end
local effect={getId=function() return 5 end,ilhamaEffectFrame=function() return {1,0,2} end}
assert(ilhamaEffectSprite(effect).frames[1]==609)
effect.ilhamaEffectFrame=function() return {} end
assert(ilhamaEffectSprite(effect)==nil)
local missile={getId=function() return 9 end,ilhamaMissileOffset=function() return {40.5,-16} end,
    ilhamaPatternX=function() return 2 end,ilhamaPatternY=function() return 1 end,
    getPosition=function() return {x=100,y=200,z=7} end}
local m=ilhamaMissileSprite(missile)
assert(m.visual.frames[1]==705 and m.ox==40.5 and m.oy==-16 and m.x==100)
print('Native combat appearance fixture passed')

-- Combat text values, RGB and motion are native, never derived from a health delta.
local text={getText=function() return '125' end,
    getColor=function() return {r=255,g=0,b=0} end,
    ilhamaTextPosition=function() return {x=100,y=200,z=7} end,
    ilhamaTextMotion=function() return {24,-12,0.75} end}
local p={x=100,y=200,z=7}
local result=ilhamaCombatText(text,p)
assert(result.text=='125' and result.color[1]==255 and result.oy==-12 and result.alpha==0.75)
text.getText=function() return '+42' end
assert(ilhamaCombatText(text,p).text=='+42')
assert(ilhamaCombatText(text,{x=100,y=200,z=8})==nil)
text.getText=function() return 'not combat text' end
assert(ilhamaCombatText(text,p)==nil)
print('Native combat text fixture passed')
