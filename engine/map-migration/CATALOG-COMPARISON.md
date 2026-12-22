# Preliminary comparison, 8.00 -> 8.60

Source: user-provided global+8.0.rar, read-only extraction. Target: public TFS reference commit fc9157b919405ecde6f30e471255be4e2746884e, items.otb blob d08e302cde18cf16d13a2c8139f4ac443a512508.

- Source catalog: 7,386 distinct server IDs. Target: 11,827.
- Map uses 5,185 distinct IDs; 5,179 exist by number in target.
- Missing target IDs: 107 (180 uses), 4567 (1), 4568 (2), 4569 (2), 4756 (1), 4757 (169): 355 references total.
- Of the 30 most frequently used IDs, 18 have identical group, flags and client ID; 12 differ. This sample covers 7,801,740 references. In particular 4614–4619 have changed client IDs, while 4620–4625 have changed flags and client IDs. The old XML identifies them as shallow water. Blind reuse can alter walkability.
- Same numeric ID or matching binary fields does not establish sprite or gameplay equivalence.

compare_catalogs.py generates a full candidate CSV from the two catalogs and the map inventory. It is a read-only tool; full report execution against both local files is pending. Review names, flags, client IDs, XML attributes and visuals before authorizing any conversion. Preserve original coordinates, house and town records, and item attributes. Do not alter map headers alone or publish proprietary content without authorization.

Usage:
python3 engine/map-migration/compare_catalogs.py /path/old/items.otb /path/new/items.otb /path/map-inventory.txt /path/review.csv

No map data or converted map was published. Reference engine test previously passed; Render remains offline.
