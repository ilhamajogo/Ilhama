"""Read-only check of houses and spawn positions against the sorted tile index."""
import argparse
import mmap
import struct
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

def key(x,y,z):
    if not (0<=x<=65535 and 0<=y<=65535 and 0<=z<=15): return None
    return (z<<32)|(y<<16)|x

def run(prefix,houses,spawns):
    ids={};towns=set()
    for line in Path(str(prefix)+'.tsv').read_text().splitlines():
        kind,i,n=line.split('\t');i,n=int(i),int(n)
        if kind=='house':ids[i]=n
        elif kind=='town':towns.add(i)
    stats=Counter()
    with open(str(prefix)+'.tiles','rb') as f,mmap.mmap(f.fileno(),0,access=mmap.ACCESS_READ) as data:
        if len(data)%8: raise ValueError('Invalid index')
        def has(k):
            if k is None:return False
            lo,hi=0,len(data)//8
            while lo<hi:
                m=(lo+hi)//2
                if struct.unpack_from('<Q',data,m*8)[0]<k:lo=m+1
                else:hi=m
            return lo<len(data)//8 and struct.unpack_from('<Q',data,lo*8)[0]==k
        h=ET.parse(houses).getroot();s=ET.parse(spawns).getroot()
        if h.tag!='houses' or s.tag!='spawns':raise ValueError('Unexpected XML roots')
        xml_ids=set()
        for elem in h:
            if elem.tag!='house':raise ValueError('Unexpected house tag')
            a=elem.attrib;hid=int(a['houseid']);stats['house_records']+=1
            if hid in xml_ids:stats['house_duplicates']+=1
            xml_ids.add(hid)
            if hid not in ids:stats['houses_without_tiles']+=1
            if int(a['townid']) not in towns:stats['house_unknown_town']+=1
            pos=key(*(int(a['entry'+c]) for c in 'xyz'))
            if pos==0:stats['house_entry_unset']+=1
            elif not has(pos):stats['house_entry_missing']+=1
            if hid in ids and ids[hid]!=int(a['size']):stats['house_size_difference']+=1
        stats['map_houses_without_xml']=len(set(ids)-xml_ids)
        for elem in s:
            if elem.tag!='spawn':raise ValueError('Unexpected spawn tag')
            a=elem.attrib;cx,cy,cz=(int(a['center'+c]) for c in 'xyz');stats['spawn_areas']+=1
            for child in elem:
                kind=child.tag
                if kind not in ('npc','monster'):raise ValueError('Unexpected spawn entry')
                b=child.attrib;stats[kind+'_records']+=1
                x,y=cx+int(b['x']),cy+int(b['y'])
                if not has(key(x,y,cz)):stats[kind+'_tile_missing']+=1
                if 'z' in b and int(b['z'])!=cz:stats[kind+'_child_z_differs']+=1
                if int(b['spawntime'])<=1:stats[kind+'_interval_le_1']+=1
    return stats
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('prefix');p.add_argument('houses',type=Path);p.add_argument('spawns',type=Path);a=p.parse_args();print(dict(run(a.prefix,a.houses,a.spawns)))
