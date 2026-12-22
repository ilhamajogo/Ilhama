"""Generate an original city and three isolated hunt test areas.
No original global map, monsters, NPCs or third-party graphics are copied.
"""
import argparse
import json
from pathlib import Path
import struct
from generate_lab import catalog, node, string, read_node

LAYOUT = Path(__file__).with_name("world-layout.json")
MAP = "ilhama-world"

def load_layout():
    return json.loads(LAYOUT.read_text(encoding="utf-8"))

def world(major, minor, ground, layout):
    w, h, z = (layout["world"][k] for k in ("width", "height", "z"))
    city = layout["city"]
    areas = []
    occupied = set()
    for a in [city, *layout["hunts"]]:
        ox, oy = a["origin"]
        sx, sy = a["size"]
        if ox % 256 or oy % 256 or not (0 < sx <= 256 and 0 < sy <= 256):
            raise ValueError("Invalid OTBM area")
        if not (0 <= ox < ox+sx <= w and 0 <= oy < oy+sy <= h):
            raise ValueError("Area outside world")
        tiles = []
        flags = 1 if a is city else 0
        for y in range(sy):
            for x in range(sx):
                pos = (ox+x, oy+y, z)
                if pos in occupied:
                    raise ValueError("Overlapping areas")
                occupied.add(pos)
                tiles.append(node(5, struct.pack("<BBBI", x, y, 3, flags)
                                  + struct.pack("<BH", 9, ground)))
        for x, y in [*a.get("services", {}).values(), *a.get("route", []),
                     a.get("entry", a.get("temple"))]:
            if not (0 <= x < sx and 0 <= y < sy):
                raise ValueError("Anchor outside area")
        areas.append(node(4, struct.pack("<HHB", ox, oy, z), *tiles))
    tx, ty = city["temple"]
    ox, oy = city["origin"]
    town = node(13, struct.pack("<I", 1)+string(city["name"])
                +struct.pack("<HHB", ox+tx, oy+ty, z))
    meta = (bytes((1,))+string("Ilhama original test world")
            +bytes((11,))+string(MAP+"-spawn.xml")
            +bytes((13,))+string(MAP+"-house.xml"))
    return b"OTBM"+node(0, struct.pack("<IHHII", 2,w,h,major,minor),
                         node(2, meta,*areas,node(12,b"",town)))

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("items", type=Path)
    p.add_argument("output", type=Path)
    args = p.parse_args()
    major,minor,ground = catalog(args.items)
    data = world(major,minor,ground,load_layout())
    _,end = read_node(data,4)
    if end != len(data):
        raise ValueError("Invalid serialized world")
    args.output.mkdir(parents=True,exist_ok=True)
    (args.output/(MAP+".otbm")).write_bytes(data)
    for suffix,root in [("spawn","spawns"),("house","houses")]:
        (args.output/(MAP+"-"+suffix+".xml")).write_text(
            '<?xml version="1.0"?><'+root+'/>',encoding="utf-8")
    print("Generated Ilhama: one protected city and three separated test hunts.")

if __name__ == "__main__":
    main()
