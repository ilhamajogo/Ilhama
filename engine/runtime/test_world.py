import copy
import struct
import unittest
from generate_lab import read_node
from generate_world import load_layout,world

class WorldTest(unittest.TestCase):
    def test_world(self):
        layout=load_layout()
        data=world(3,19,106,layout)
        root,end=read_node(data,4)
        self.assertEqual(end,len(data))
        self.assertEqual(data[:4],b"OTBM")
        self.assertEqual(struct.unpack("<IHHII",root[1]),(2,1536,768,3,19))
        areas=root[2][0][2]
        self.assertEqual(len(areas),5)
        self.assertEqual([len(a[2]) for a in areas[:4]],[2304,576,576,576])
        positions=set()
        for i,(kind,props,tiles) in enumerate(areas[:4]):
            self.assertEqual(kind,4)
            ox,oy,z=struct.unpack("<HHB",props)
            for typ,p,_ in tiles:
                x,y,attr,flags,itemattr,ground=struct.unpack("<BBBIBH",p)
                self.assertEqual((typ,attr,itemattr,ground),(5,3,9,106))
                self.assertEqual(flags,1 if i==0 else 0)
                pos=(ox+x,oy+y,z)
                self.assertNotIn(pos,positions)
                positions.add(pos)
        self.assertEqual(len(positions),4032)
        town=areas[4][2][0][1]
        self.assertEqual(struct.unpack("<HHB",town[-5:]),(280,280,7))
        self.assertTrue(all(abs(a["origin"][0]-b["origin"][0])>=256
                            for i,a in enumerate([layout["city"],*layout["hunts"]])
                            for b in [layout["city"],*layout["hunts"]][i+1:]))
    def test_overlap_rejected(self):
        layout=copy.deepcopy(load_layout())
        layout["hunts"][0]["origin"]=layout["city"]["origin"]
        with self.assertRaises(ValueError): world(3,19,106,layout)
    def test_invalid_route_rejected(self):
        layout=load_layout()
        layout["hunts"][0]["route"].append([99,99])
        with self.assertRaises(ValueError): world(3,19,106,layout)

if __name__=="__main__":
    unittest.main()
