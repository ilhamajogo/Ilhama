"""Opt-in legacy reader experiment for a pinned TFS revision. Never use for production."""
import sys
from pathlib import Path
src=Path(sys.argv[1])
def replace(path, old, new):
    p=src/path
    s=p.read_text()
    if s.count(old)!=1: raise RuntimeError('Unexpected source: '+str(p))
    p.write_text(s.replace(old,new))
replace('src/items.cpp','if (majorVersion == 0xFFFFFFFF) {','''#ifdef ILHAMA_LEGACY_MAP_LAB
	if (majorVersion == 2 && minorVersion == CLIENT_VERSION_800) {
		std::cout << "[LAB ONLY] Reading original OTB 2.7 catalog." << std::endl;
	} else
#endif
	if (majorVersion == 0xFFFFFFFF) {''')
replace('src/iomap.cpp','if (root_header.majorVersionItems < 3) {','''bool legacyPair = false;
#ifdef ILHAMA_LEGACY_MAP_LAB
		const bool legacyCatalog = Item::items.majorVersion == 2 && Item::items.minorVersion == CLIENT_VERSION_800;
		legacyPair = legacyCatalog && headerVersion == 1 && root_header.majorVersionItems == 2 && root_header.minorVersionItems == CLIENT_VERSION_800;
		if (legacyCatalog && !legacyPair) {
			setLastErrorString("LAB: legacy catalog requires exact OTBM 1 / 2.7.");
			return false;
		}
		if (legacyPair) std::cout << "[LAB ONLY] Reading original OTBM 1 / 2.7." << std::endl;
#endif
		if (!legacyPair && root_header.majorVersionItems < 3) {''')
replace('src/iomap.cpp','if (root_header.minorVersionItems < CLIENT_VERSION_810) {','if (!legacyPair && root_header.minorVersionItems < CLIENT_VERSION_810) {')
