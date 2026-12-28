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
print("Native visual-state bindings added.")
