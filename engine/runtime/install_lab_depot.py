"""Attach the private fixture depot to its native locker in disposable CI only."""
from pathlib import Path
import sys
p=Path(sys.argv[1])/"src/luascript.cpp"
s=p.read_text(encoding="utf-8")
old="DepotChest* depotChest = player->getDepotChest(depotId, autoCreate);"
new="""// Ilhama CI fixture: mirror the native depot-open parent chain.
	// Do not expose this temporary integration in production.
	if (autoCreate && depotId == 1 && player->getGUID() == 1 &&
			player->getName() == "Ilhama Lab Adventurer") {
		Tile* town = g_game.map.getTile(280, 280, 7);
		if (!town) {
			pushBoolean(L, false);
			return 1;
		}
		player->getDepotLocker(depotId)->setParent(town);
	}
	DepotChest* depotChest = player->getDepotChest(depotId, autoCreate);"""
assert s.count(old)==1, "unexpected pinned source"
assert s.count('#include "player.h"')==1
s=s.replace('#include "player.h"','#include "player.h"\n#include "depotlocker.h"')
p.write_text(s.replace(old,new),encoding="utf-8")
