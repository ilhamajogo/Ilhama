#!/usr/bin/env python3
"""Expose existing OTClient visual state, pinned-source integration only."""
from pathlib import Path
import sys

root = Path(sys.argv[1])
def insert(relative, anchor, addition):
    path = root / relative
    source = path.read_text(encoding="utf-8")
    if source.count(anchor) != 1:
        raise RuntimeError(f"Unexpected upstream source: {relative}: {anchor}")
    if addition in source:
        raise RuntimeError(f"Already patched: {relative}")
    path.write_text(source.replace(anchor, anchor + "\n" + addition, 1), encoding="utf-8")

insert("src/client/creature.h",
       "    Point getWalkOffset() { return m_walkOffset; }",
       "    uint16_t ilhamaCreaturePhase(bool mount) { return getCurrentAnimationPhase(mount); }")
insert("src/client/luafunctions.cpp",
       '    g_lua.bindClassMemberFunction<Creature>("isWalking", &Creature::isWalking);',
       '''    g_lua.bindClassMemberFunction<Creature>("ilhamaCreaturePhase", &Creature::ilhamaCreaturePhase);
    g_lua.bindClassMemberFunction<Creature>("ilhamaWalkOffset", &Creature::getWalkOffset);
    g_lua.bindClassMemberFunction<Creature>("ilhamaDrawOffset", &Creature::getDrawOffset);''')
insert("src/client/luafunctions.cpp",
       '    g_lua.bindClassMemberFunction<Thing>("getId", &Thing::getId);',
       '''    g_lua.bindClassMemberFunction<Thing>("ilhamaPatternX", &Thing::getPatternX);
    g_lua.bindClassMemberFunction<Thing>("ilhamaPatternY", &Thing::getPatternY);
    g_lua.bindClassMemberFunction<Thing>("ilhamaPatternZ", &Thing::getPatternZ);''')
insert("src/client/luafunctions.cpp",
       '    g_lua.bindClassMemberFunction<Item>("getId", &Item::getId);',
       '    g_lua.bindClassMemberFunction<Item>("ilhamaItemPhase", &Item::calculateAnimationPhase);')
# Refactor the existing effect frame calculation into a shared helper.
# No duplicate animation clock, duration or pattern logic.
effect_path = root / "src/client/effect.cpp"
effect_source = effect_path.read_text(encoding="utf-8")
draw_start = effect_source.index("void Effect::draw(")
frame_start = effect_source.index("    if (!canDraw() || isHided())", draw_start)
frame_end = effect_source.index("    // Check if the effect can actually be drawn", frame_start)
original_frame = effect_source[frame_start:frame_end]
# Validate the type before divisions; the original draw also checks it below.
frame_body = original_frame.replace("return;", "return {};")
helper = ("std::vector<int> Effect::ilhamaEffectFrame()\n{\n"
          "    auto* info = getThingType();\n"
          "    if (!info || info->isNull() || info->getAnimationPhases() == 0 || "
          "getNumPatternX() == 0 || getNumPatternY() == 0) return {};\n"
          + frame_body + "    return {xPattern, yPattern, animationPhase};\n}\n\n")
replacement = ("    const auto frame = ilhamaEffectFrame();\n"
               "    if (frame.size() != 3) return;\n"
               "    const int xPattern = frame[0], yPattern = frame[1], animationPhase = frame[2];\n\n")
effect_path.write_text(effect_source[:draw_start] + helper + effect_source[draw_start:frame_start] +
                       replacement + effect_source[frame_end:], encoding="utf-8")
insert("src/client/effect.h",
       "    bool isEffect() const override { return true; }",
       "    std::vector<int> ilhamaEffectFrame();")
insert("src/client/tile.h",
       "    const std::vector<ThingPtr>& getThings() { return m_things; }",
       "    std::vector<EffectPtr> ilhamaEffects() { return m_effects ? *m_effects : std::vector<EffectPtr>{}; }")
# Share the projectile's original time fraction with the diagnostic reader.
insert("src/client/missile.h",
       "    bool isMissile() const override { return true; }",
       """    float ilhamaFlightFraction() { return m_duration > 0 ? m_animationTimer.ticksElapsed() / m_duration : 1; }
    std::vector<float> ilhamaMissileOffset() {
        if (!canDraw() || isHided()) return {};
        const float fraction = ilhamaFlightFraction();
        return {m_delta.x * fraction, m_delta.y * fraction};
    }""")
missile_path = root / "src/client/missile.cpp"
missile_source = missile_path.read_text(encoding="utf-8")
original = "const float fraction = m_duration > 0 ? m_animationTimer.ticksElapsed() / m_duration : 1;"
if missile_source.count(original) != 1:
    raise RuntimeError("Unexpected projectile calculation")
missile_path.write_text(missile_source.replace(original, "const float fraction = ilhamaFlightFraction();", 1), encoding="utf-8")
insert("src/client/luafunctions.cpp",
       '    g_lua.bindClassMemberFunction<Effect>("setId", &Effect::setId);',
       '    g_lua.bindClassMemberFunction<Effect>("ilhamaEffectFrame", &Effect::ilhamaEffectFrame);')
insert("src/client/luafunctions.cpp",
       '    g_lua.bindClassMemberFunction<Missile>("setId", &Missile::setId);',
       '    g_lua.bindClassMemberFunction<Missile>("ilhamaMissileOffset", &Missile::ilhamaMissileOffset);')
insert("src/client/luafunctions.cpp",
       '    g_lua.bindClassMemberFunction<Tile>("getThings", &Tile::getThings);',
       '    g_lua.bindClassMemberFunction<Tile>("ilhamaEffects", &Tile::ilhamaEffects);')
insert("src/client/luafunctions.cpp",
       '    g_lua.bindSingletonFunction("g_map", "getTile", &Map::getTile, &g_map);',
       '    g_lua.bindSingletonFunction("g_map", "ilhamaFloorMissiles", &Map::getFloorMissiles, &g_map);')
print("Native visual-state and combat-appearance bindings added.")
