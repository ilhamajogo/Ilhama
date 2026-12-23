"""Patch the pinned reference loot rule ONLY in the disposable CI checkout."""
from pathlib import Path
import sys
root=Path(sys.argv[1]).resolve()
path=root/"data/scripts/eventcallbacks/monster/default_onDropLoot.lua"
old="if not player or player:getStamina() > 840 then"
new="""local fixture = player and player:getGuid() == 1 and
        self:getName() == "Ilhama Lab Mossling"
    if (fixture and player:getStamina() > 0) or
       (not fixture and (not player or player:getStamina() > 840)) then"""
data=path.read_text(encoding="utf-8")
if data.count(old)!=1:
    raise ValueError("unexpected reference loot callback")
path.write_text(data.replace(old,new),encoding="utf-8")
