import tempfile
import unittest
from pathlib import Path
from struct import pack
from inspect_assets import inspect


def escape(data):
    return b''.join((b'\xfd' if n in (253,254,255) else b'')+bytes([n]) for n in data)


class HeaderTests(unittest.TestCase):
    def fixture(self, major, minor):
        with tempfile.TemporaryDirectory() as folder:
            items, world = Path(folder)/'items.otb', Path(folder)/'map.otbm'
            items.write_bytes(bytes(4)+b'\xfe\x00'+escape(pack('<IBHIII',0,1,140,major,minor,2)+bytes(128))+b'\xff')
            world.write_bytes(bytes(4)+b'\xfe\x00'+escape(pack('<IHHII',1,100,100,major,minor))+b'\xff')
            return inspect(items, world)

    def test_old_archive_rejected(self):
        self.assertFalse(self.fixture(2,7)['compatible_headers'])

    def test_reference_headers(self):
        self.assertTrue(self.fixture(3,20)['compatible_headers'])


if __name__ == '__main__':
    unittest.main()
