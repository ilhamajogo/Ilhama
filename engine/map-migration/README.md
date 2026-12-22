# Original map migration — stage 1
The 94,354,267-byte global.otbm in the user-provided archive was extracted locally and scanned read-only. No map or third-party assets were committed.

Results:
- 9,915,064 tiles, including 56,374 house tiles.
- 11,435,429 item references (inline and nested), 5,185 unique server item IDs.
- 13 town nodes; 574,691 tile areas; max node depth 7.
- No unknown tile-level attributes encountered by the inventory parser.
- All 5,185 referenced IDs exist in the archive's 8.00 items.otb catalog (7,386 distinct catalog IDs); zero missing references.

The parser inventories IDs and first item attributes, not full item semantics or all nested attributes. It cannot prove 8.60 compatibility. Next compare with the actual 8.60 catalog using server/client IDs, group, flags and XML attributes; review ambiguous matches manually, preserving tile flags, houses, town positions, teleports and other attributes. Never blindly replace headers or publish the old map without confirming permissions.

The separate reference runtime test passed (run 51170858419): original lab map of 576 tiles, MariaDB, TFS online, HTTP gateway returned 8.60 and 0/20 players. That does not establish that the 8.00 global map loads. The CI process has stopped; no production world is online.

Run the read-only scanner locally with:
g++ -O2 -std=c++17 engine/map-migration/map_audit.cpp -o /tmp/map_audit
/tmp/map_audit /path/to/global.otbm > /tmp/map-inventory.txt

Do not commit the user map, catalog, account data or private keys.
