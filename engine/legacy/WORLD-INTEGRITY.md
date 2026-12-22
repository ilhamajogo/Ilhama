# Original world: geometry and sidecar integrity — 22/12/2026

Ran a local read-only coordinate index against the original map (SHA-256 97bb4585251b378b819cf628acfd8995b4120178cbf83329bcc1406a6b1e68b6) and cross-checked its house and spawn XML files. Results:

- 9,915,064 unique tiles; zero duplicate coordinates.
- All 13 town temple positions exist.
- 966 distinct houses, matching all 966 house XML records. Every entry position exists, and every town reference is valid.
- 56,374 house tiles; XML size fields sum to 35,421, and all 966 sizes differ from raw map tile counts. This may represent a difference in size semantics; do not overwrite automatically.
- 15,100 spawn areas; 31,711 monster and 449 NPC entries. All creature coordinates correspond to a tile and child z matches center z. This is not a walkability or creature-definition validation. One monster interval is <=1 second.
- 571 teleport destination attributes: 432 nonzero destinations present, 14 nonzero destinations absent, 125 zero destinations. Zero destinations may be intentional placeholders or script-driven. Do not change them automatically.
- Local index tool runtime ~2.4 seconds and peak RSS ~225,000 KiB; this is NOT the engine memory requirement. Full TFS memory use is unmeasured.

The adapted reference build passed synthetic legacy startup in GitHub Actions run 51177565656. Real archive data has not been loaded by TFS yet. The local source map hash remains unchanged. Render remains suspended.

Build and run locally:
g++ -O2 -std=c++17 engine/legacy/world_index.cpp -o /tmp/ilhama-world-index
/tmp/ilhama-world-index /path/global.otbm /tmp/ilhama-private-world-index
python3 engine/legacy/check_world_xml.py /tmp/ilhama-private-world-index /path/global-house.xml /path/global-spawn.xml

Keep the derived tile index and original data private. Only original analysis tools and aggregate results are committed.
