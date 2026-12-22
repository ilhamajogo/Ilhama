"""Read OTB/OTBM headers without loading or executing third-party content."""
from pathlib import Path
import argparse
import json
import struct


def properties(path, signatures, length):
    with Path(path).open("rb") as f:
        if f.read(4) not in signatures or f.read(1) != b'\xfe' or len(f.read(1)) != 1:
            raise ValueError("Invalid file signature or root")
        data = bytearray()
        while len(data) < length:
            b = f.read(1)
            if not b:
                raise ValueError("Truncated header")
            if b == b'\xfd':
                b = f.read(1)
                if not b:
                    raise ValueError("Truncated escape")
            elif b in (b'\xfe', b'\xff'):
                raise ValueError("Incomplete root properties")
            data.extend(b)
        return bytes(data)


def item_version(path):
    root = properties(path, (b'OTBI', bytes(4)), 19)
    if root[4] != 1 or struct.unpack_from('<H', root, 5)[0] != 140:
        raise ValueError("Missing OTB version attribute")
    major, minor, build = struct.unpack_from('<III', root, 7)
    return dict(major=major, minor=minor, build=build)


def map_version(path):
    version, width, height, major, minor = struct.unpack(
        '<IHHII', properties(path, (b'OTBM', bytes(4)), 16))
    return dict(version=version, width=width, height=height,
                items_major=major, items_minor=minor)


def inspect(items, world):
    i, m = item_version(items), map_version(world)
    errors = []
    if i['major'] != 3 or i['minor'] < 19:
        errors.append('Item catalog is not compatible with the 8.60 source requirements.')
    if m['version'] not in (1, 2):
        errors.append('Unsupported map format.')
    if m['items_major'] < 3 or m['items_major'] > i['major']:
        errors.append('Map item major version does not match a supported catalog.')
    if m['items_minor'] < 8 or m['items_minor'] > i['minor']:
        errors.append('Map item minor version is outside the compatible range.')
    return dict(items=i, world=m, errors=errors, compatible_headers=not errors)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('items', type=Path)
    p.add_argument('world', type=Path)
    args = p.parse_args()
    result = inspect(args.items, args.world)
    print(json.dumps(result, indent=2))
    raise SystemExit(0 if result['compatible_headers'] else 1)
