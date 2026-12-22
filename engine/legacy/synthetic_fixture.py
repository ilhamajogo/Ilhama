"""Synthetic compatibility fixture, not a conversion of the user's map."""
import sys
from pathlib import Path
import struct
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'runtime'))
from generate_lab import read_node,node
items,mapfile=map(Path,sys.argv[1:])
def reserialize(n): return node(n[0],n[1],*(reserialize(c) for c in n[2]))
d=items.read_bytes()
root,end=read_node(d,4)
assert end==len(d) and root[1][4]==1
assert struct.unpack_from('<II',root[1],7)==(3,20)
props=bytearray(root[1])
struct.pack_into('<II',props,7,2,7)
items.write_bytes(d[:4]+reserialize((root[0],bytes(props),root[2])))
d=mapfile.read_bytes()
root,end=read_node(d,4)
assert end==len(d)
props=bytearray(root[1])
struct.pack_into('<I',props,0,1)
struct.pack_into('<II',props,8,2,7)
mapfile.write_bytes(d[:4]+reserialize((root[0],bytes(props),root[2])))
print('Synthetic 2.7 fixtures created from reference catalog and generated laboratory floor; no real legacy data.')
