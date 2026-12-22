"""Read-only report comparing two OTB catalogs for item IDs used by a map.
Input inventory comes from map_audit.cpp. Never edits catalogs or the map.
Matching binary fields are candidates, not proof of sprite/semantic equivalence.
"""
import argparse
import csv
import struct
from collections import Counter, defaultdict
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'runtime'))
from generate_lab import read_node

def load(path):
    data=path.read_bytes()
    if data[:4] not in (b'OTBI',bytes(4)) or len(data)>20_000_000:
        raise ValueError('Unsupported catalog')
    (_,root,children),end=read_node(data,4)
    if end!=len(data) or len(root)<147 or root[4]!=1 or struct.unpack_from('<H',root,5)[0]!=140:
        raise ValueError('Invalid catalog header')
    version=struct.unpack_from('<III',root,7)
    result={}
    for kind,p,_ in children:
        if len(p)<4: raise ValueError('Short item')
        flags,=struct.unpack_from('<I',p)
        attrs={}
        i=4
        while i<len(p):
            if i+3>len(p): raise ValueError('Short attribute')
            key,size=struct.unpack_from('<BH',p,i)
            i+=3
            if i+size>len(p): raise ValueError('Short attribute value')
            attrs[key]=p[i:i+size]
            i+=size
        if len(attrs.get(16,b''))!=2 or len(attrs.get(17,b''))!=2: continue
        sid,=struct.unpack('<H',attrs[16])
        cid,=struct.unpack('<H',attrs[17])
        signature=(kind,flags,cid)
        if sid in result and result[sid]!=signature: raise ValueError('Conflicting server ID')
        result[sid]=signature
    return version,result

def inventory(path):
    used={}
    for line in path.read_text().splitlines():
        p=line.split()
        if len(p)==3 and p[0]=='item_id':
            i,n=map(int,p[1:])
            if i in used or n<=0: raise ValueError('Invalid inventory')
            used[i]=n
    if not used: raise ValueError('Empty inventory')
    return used

def compare(old,new,used):
    reverse=defaultdict(list)
    for sid,sig in new.items(): reverse[sig].append(sid)
    for sid,count in sorted(used.items()):
        a,b=old.get(sid),new.get(sid)
        candidates=sorted(reverse.get(a,[]))
        if a is None: state='missing_source'
        elif b is None: state='missing_target'
        elif a==b: state='same_binary_fields'
        else: state='changed_binary_fields'
        yield [sid,count,state,a or '',b or '',','.join(map(str,candidates))]

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for arg in ('source','target','inventory','output'): p.add_argument(arg,type=Path)
    a=p.parse_args()
    ov,old=load(a.source); nv,new=load(a.target)
    used=inventory(a.inventory)
    totals,weighted=Counter(),Counter()
    with a.output.open('x',newline='',encoding='utf-8') as f:
        w=csv.writer(f)
        w.writerow(['source_id','map_references','state','old_group_flags_client','new_group_flags_client','candidate_target_ids'])
        for row in compare(old,new,used):
            w.writerow(row)
            totals[row[2]]+=1;weighted[row[2]]+=row[1]
    print('Catalog versions:',ov,nv)
    print('Distinct IDs:',dict(totals))
    print('Map references:',dict(weighted))
    print('All candidates require semantic and visual review. No changes made.')

if __name__=='__main__':main()
