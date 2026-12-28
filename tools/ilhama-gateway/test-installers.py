#!/usr/bin/env python3
"""Test the production installers with synthetic archives, without network or game assets."""
import hashlib
import io
import json
import os
from pathlib import Path
import runpy
import shutil
import tempfile
import unittest
from unittest.mock import patch
import zipfile

HERE = Path(__file__).resolve().parent

def zip_bytes(files):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for name, data in files.items():
            archive.writestr(name, data)
    return buffer.getvalue()

def checksum(data):
    return hashlib.sha256(data).hexdigest()

class Response(io.BytesIO):
    def geturl(self):
        return "https://release-assets.githubusercontent.com/test.zip"

class InstallerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        for name in ("install-client.py", "install-assets.py", "central-assets.js", "native-world.js"):
            shutil.copyfile(HERE / name, self.root / name)
        self.client = zip_bytes({
            "otclient.html": '<html><head></head><body><button id="start">Start</button></body></html>',
            "otclient.js": "/* synthetic */",
            "otclient.wasm": b"\0asm\x01\0\0\0",
            "otclient.data": b"synthetic client data",
        })
        self.catalog = [
            {"type":"appearances","file":"appearances.bin"},
            {"type":"staticdata","file":"static.bin"},
            {"type":"sprite","file":"sprite.lzma"}
        ]
        self.assets = zip_bytes({
            "assets/catalog-content.json": json.dumps(self.catalog),
            "assets/assets.json.sha256": "fixture",
            "assets/appearances.bin": b"fixture-a",
            "assets/static.bin": b"fixture-b",
            "assets/sprite.lzma": b"fixture-c"
        })
        self.env = {
            "CLIENT_BUNDLE_URL":"https://github.com/ilhamajogo/Ilhama/releases/download/test/client.zip",
            "CLIENT_BUNDLE_SHA256":checksum(self.client),
            "CLIENT_ASSETS_URL":"https://github.com/ilhamajogo/Ilhama/releases/download/test/assets.zip",
            "CLIENT_ASSETS_SHA256":checksum(self.assets),
        }

    def run_client(self, client=None, assets=None, env=None):
        client = self.client if client is None else client
        assets = self.assets if assets is None else assets
        config = self.env | (env or {})
        def download(url, **kwargs):
            return Response(assets if url.endswith("/assets.zip") else client)
        def execute(args, **kwargs):
            try:
                runpy.run_path(args[1],run_name="__main__")
            except SystemExit as exc:
                if exc.code not in (0,None):
                    raise
        with patch.dict(os.environ,config,clear=True), patch("urllib.request.urlopen",side_effect=download), patch("subprocess.run",side_effect=execute):
            runpy.run_path(str(self.root / "install-client.py"),run_name="__main__")

    def test_complete_install(self):
        self.run_client()
        dist = self.root / "client-dist"
        self.assertIn("ilhama-central-assets.js",(dist / "otclient.html").read_text())
        self.assertTrue((dist / "ilhama-central-assets.js").is_file())
        self.assertEqual((dist / "otclient.wasm").read_bytes(),b"\0asm\x01\0\0\0")
        manifest = json.loads((dist / "ilhama-assets-manifest.json").read_text())
        self.assertTrue(manifest["ready"])
        self.assertEqual(manifest["version"],1525)
        self.assertEqual(len(manifest["files"]),5)
        for item in manifest["files"]:
            pack = manifest["packs"][item["pack"]]
            contents=(dist / "assets-1525" / pack["name"]).read_bytes()
            self.assertEqual(checksum(contents),pack["sha256"])
            data=contents[item["offset"]:item["offset"]+item["bytes"]]
            self.assertEqual(len(data),item["bytes"])
            self.assertEqual(checksum(data),item["sha256"])

    def test_shell_only(self):
        self.run_client(env={"CLIENT_ASSETS_URL":"","CLIENT_ASSETS_SHA256":""})
        manifest=json.loads((self.root / "client-dist" / "ilhama-assets-manifest.json").read_text())
        self.assertFalse(manifest["ready"])

    def test_minified_shell_in_repository(self):
        client = zip_bytes({
            "otclient.html": "<!doctype html><html><head><title>Test</title><body><button id=start>Start</button>",
            "otclient.js": "/* synthetic */",
            "otclient.wasm": b"\0asm\x01\0\0\0",
            "otclient.data": b"fixture",
        })
        bundle = self.root / "bundle"
        bundle.mkdir()
        (bundle / "ilhama-browser-test.zip").write_bytes(client)
        (bundle / "ilhama-browser-test.zip.sha256").write_text(checksum(client))
        self.run_client(env={"CLIENT_BUNDLE_URL":"","CLIENT_BUNDLE_SHA256":"","CLIENT_ASSETS_URL":"","CLIENT_ASSETS_SHA256":""})
        self.assertIn("ilhama-central-assets.js", (self.root / "client-dist" / "otclient.html").read_text())

    def test_local_assets_package(self):
        bundle = self.root / "bundle"
        bundle.mkdir()
        (bundle / "ilhama-assets-1525.zip").write_bytes(self.assets)
        (bundle / "ilhama-assets-1525.zip.sha256").write_text(checksum(self.assets))
        self.run_client(env={"CLIENT_ASSETS_URL":"","CLIENT_ASSETS_SHA256":""})
        manifest=json.loads((self.root / "client-dist" / "ilhama-assets-manifest.json").read_text())
        self.assertTrue(manifest["ready"])

    def test_catalog_without_sprites_rejected(self):
        assets = zip_bytes({
            "catalog-content.json":json.dumps(self.catalog[:2]),
            "assets.json.sha256":"fixture",
            "appearances.bin":b"a",
            "static.bin":b"b"
        })
        with self.assertRaisesRegex(ValueError,"Missing appearances/staticdata/sprite"):
            self.run_client(assets=assets,env={"CLIENT_ASSETS_SHA256":checksum(assets)})

    def test_parent_hash_manifest(self):
        assets = zip_bytes({
            "client/assets/catalog-content.json":json.dumps(self.catalog),
            "client/assets.json.sha256":"fixture",
            "client/assets/appearances.bin":b"a",
            "client/assets/static.bin":b"b",
            "client/assets/sprite.lzma":b"c",
        })
        self.run_client(assets=assets,env={"CLIENT_ASSETS_SHA256":checksum(assets)})
        manifest=json.loads((self.root / "client-dist" / "ilhama-assets-manifest.json").read_text())
        self.assertTrue(manifest["ready"])
        self.assertEqual(len(manifest["files"]),5)

    def test_paid_origin_preserves_data_offsets(self):
        original = b'prefix\n["https://ilhama-gateway-test.onrender.com/login"] = {}\nsuffix'
        client = zip_bytes({
            "otclient.html": '<html><head></head><body><button id="start">Start</button></body></html>',
            "otclient.js": "fixture",
            "otclient.wasm": b"fixture",
            "otclient.data": original,
        })
        self.run_client(client=client,env={"CLIENT_BUNDLE_SHA256":checksum(client),"ILHAMA_CLIENT_ORIGIN":"https://ilhama.onrender.com"})
        data=(self.root / "client-dist" / "otclient.data").read_bytes()
        self.assertEqual(len(data),len(original))
        self.assertIn(b'["https://ilhama.onrender.com/login"]',data)
        self.assertNotIn(b"ilhama-gateway-test",data)
        self.assertEqual(data.index(b"suffix"),original.index(b"suffix"))

    def test_explicit_vps_origin(self):
        original = b'prefix\n["https://ilhama-gateway-test.onrender.com/login"] = {}\nsuffix'
        client = zip_bytes({
            "otclient.html": '<html><head></head><body><button id="start">Start</button></body></html>',
            "otclient.js": "fixture", "otclient.wasm": b"fixture", "otclient.data": original,
        })
        env={"CLIENT_BUNDLE_SHA256":checksum(client),"ILHAMA_CLIENT_ORIGIN":"https://game.example.org"}
        with self.assertRaisesRegex(ValueError,"Unsupported Ilhama client origin"):
            self.run_client(client=client,env=env)
        self.run_client(client=client,env={**env,"ILHAMA_VPS_MODE":"1"})
        data=(self.root / "client-dist" / "otclient.data").read_bytes()
        self.assertEqual(len(data),len(original))
        self.assertIn(b'["https://game.example.org/login"]',data)
        self.assertEqual(data.index(b"suffix"),original.index(b"suffix"))

    def test_bad_client_digest(self):
        with self.assertRaisesRegex(ValueError,"SHA-256 mismatch"):
            self.run_client(env={"CLIENT_BUNDLE_SHA256":"0"*64})
        self.assertFalse((self.root / "client-dist").exists())

    def test_traversal_rejected(self):
        invalid=zip_bytes({"../escape.txt":"invalid"})
        with self.assertRaisesRegex(ValueError,"Unsafe archive entry"):
            self.run_client(client=invalid,env={"CLIENT_BUNDLE_SHA256":checksum(invalid)})
        self.assertFalse((self.root.parent / "escape.txt").exists())

    def test_incomplete_catalog_rejected(self):
        incomplete=zip_bytes({
            "catalog-content.json":json.dumps(self.catalog),
            "assets.json.sha256":"fixture",
            "appearances.bin":b"a",
            "static.bin":b"b"
        })
        with self.assertRaisesRegex(ValueError,"Missing catalog"):
            self.run_client(assets=incomplete,env={"CLIENT_ASSETS_SHA256":checksum(incomplete)})

if __name__ == "__main__":
    unittest.main(verbosity=2)
