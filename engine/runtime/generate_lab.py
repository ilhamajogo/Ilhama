"""Generate an original flat 24x24 laboratory map using a compatible reference catalog."""
import argparse
from pathlib import Path
import struct

def read_node(data, i, depth=0):
    if depth > 8 or i+2 > len(data) or data[i] != 254:
        raise ValueError("Invalid node")
    kind = data[i+1]
    i += 2
    props, children = bytearray(), []
    while i < len(data):
        c = data[i]
        i += 1
        if c == 253:
            if i >= len(data): raise ValueError("Truncated escape")
            props.append(data[i])
            i += 1
        elif c == 254:
            child, i = read_node(data,i-1,depth+1)
            children.append(child)
        elif c == 255:
            return (kind,bytes(props),children),i
        else:
            if children: raise ValueError("Unexpected property")
            props.append(c)
    raise ValueError("Truncated node")

def catalog(path):
    data = path.read_bytes()
    if data[:4] not in (b'OTBI',bytes(4)) or len(data)>20000000:
        raise ValueError("Invalid catalog")
    (_,root,items),end = read_node(data,4)
    if end!=len(data) or len(root)<147 or root[4]!=1:
        raise ValueError("Invalid catalog header")
    major,minor,_ = struct.unpack_from('<III',root,7)
    if major!=3 or minor<19: raise ValueError("Requires 8.60 catalog")
    valid=set()
    for kind,p,_ in items:
        if kind!=1 or len(p)<4: continue
        flags,=struct.unpack_from('<I',p)
        if flags & ((1<<0)|(1<<2)|(1<<5)|(1<<6)|(1<<7)): continue
        attrs,i={},4
        while i<len(p):
            if i+3>len(p): raise ValueError("Truncated attribute")
            a,n=struct.unpack_from('<BH',p,i)
            i+=3
            if i+n>len(p): raise ValueError("Truncated data")
            attrs[a]=p[i:i+n]
            i+=n
        if len(attrs.get(16,b''))==2 and len(attrs.get(17,b''))==2:
            sid,=struct.unpack('<H',attrs[16])
            cid,=struct.unpack('<H',attrs[17])
            if sid>=100 and cid>0: valid.add(sid)
    ground=next((i for i in (106,351,352,353,4526,104,231) if i in valid),None)
    if ground is None: raise ValueError("No selected walkable ground")
    return major,minor,ground

def escape(data):
    return bytes(v for b in data for v in ((253,b) if b>=253 else (b,)))

def node(kind,props,*children):
    return bytes((254,kind))+escape(props)+b''.join(children)+bytes((255,))

def string(s):
    b=s.encode('utf-8')
    return struct.pack('<H',len(b))+b

def world(major,minor,ground):
    tiles=[]
    for y in range(24):
        for x in range(24):
            flags=1 if 9<=x<15 and 9<=y<15 else 0
            tiles.append(node(5,struct.pack('<BBBI',x,y,3,flags)+struct.pack('<BH',9,ground)))
    area=node(4,struct.pack('<HHB',256,256,7),*tiles)
    town=node(13,struct.pack('<I',1)+string('Ilhama Lab')+struct.pack('<HHB',268,268,7))
    metadata=bytes((1,))+string('Ilhama original laboratory')+bytes((11,))+string('ilhama-lab-spawn.xml')+bytes((13,))+string('ilhama-lab-house.xml')
    return b'OTBM'+node(0,struct.pack('<IHHII',2,512,512,major,minor),node(2,metadata,area,node(12,b'',town)))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('items',type=Path)
    p.add_argument('output',type=Path)
    args=p.parse_args()
    major,minor,ground=catalog(args.items)
    data=world(major,minor,ground)
    (_,header,children),end=read_node(data,4)
    assert end==len(data) and len(header)==16
    area=children[0][2][0]
    assert len(area[2])==576 and len({t[1][:2] for t in area[2]})==576
    args.output.mkdir(parents=True,exist_ok=True)
    (args.output/'ilhama-lab.otbm').write_bytes(data)
    (args.output/'ilhama-lab-spawn.xml').write_text('<?xml version="1.0"?><spawns/>')
    (args.output/'ilhama-lab-house.xml').write_text('<?xml version="1.0"?><houses/>')
    print(f'Generated original 576-tile lab map; ground {ground}, catalog {major}.{minor}.')

if __name__=='__main__': main()
