# Full original map catalog audit — 22/12/2026

Read-only comparison completed for every distinct server item ID referenced by global.otbm from the provided archive. Source map SHA-256: 97bb4585251b378b819cf628acfd8995b4120178cbf83329bcc1406a6b1e68b6. Target: public TFS 8.60 reference commit fc9157b919405ecde6f30e471255be4e2746884e, items.otb blob d08e302cde18cf16d13a2c8139f4ac443a512508.

Source catalog: 7,386 IDs; target: 11,827 IDs. The comparison used exact numeric item group, complete 32-bit OTB flags and client ID for all 5,185 referenced IDs. Source numeric metadata was transferred in compressed form and checked against CRC32 e71f5a2f before comparing. Map occurrence totals were independently aggregated using the local scanner's inventory.

| Classification | Distinct IDs | Map references |
|---|---:|---:|
| Same server ID and same three binary fields | 4,803 | 10,329,038 |
| Same server ID, different binary fields | 376 | 1,106,036 |
| Server ID absent in target | 6 | 355 |
| Total | 5,185 | 11,435,429 |

Of 382 IDs requiring binary-field review, 46 have exactly one candidate with all three fields equal under another server ID, 20 have multiple candidates, and 316 have no exact candidate. These are not approved mappings.

The six missing IDs are 107, 4567–4569 and 4756–4757. None has an exact match of all three fields. Among the previously proposed shallow-water remaps, the XML review identified differences in item attributes, including decay behavior for target IDs 4617–4619. Do not automatically substitute those items merely because their OTB signatures match.

Identical fields do not guarantee identical sprites, scripts, XML properties, item decay, collisions, doors, containers or teleport behavior. Require semantic review before migration, use an explicit reviewed mapping, generate a separate copy and validate map geometry, house records, towns, spawns, teleports and item attributes. No map header or item ID has been modified; no old map or third-party asset is uploaded to this repository. A full local CSV of classifications was generated separately. This supersedes the incomplete comparison in CATALOG-COMPARISON.md.

The TFS reference laboratory initialization previously passed. The global map is not yet loaded into TFS; no Render deployment was performed.
