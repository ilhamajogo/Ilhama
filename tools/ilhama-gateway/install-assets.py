#!/usr/bin/env python3
"""Install an authorized 15.25 assets ZIP from the repository or Releases."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import tempfile
import urllib.request
import zipfile

root = Path(__file__).resolve().parent / "client-dist"
url = os.environ.get("CLIENT_ASSETS_URL", "")
digest = os.environ.get("CLIENT_ASSETS_SHA256", "")
target = root / "assets-1525"
local = root.parent / "bundle" / "ilhama-assets-1525.zip"
local_digest = local.with_suffix(".zip.sha256")
use_local = not url and not digest and (local.exists() or local_digest.exists())
if use_local:
    if not local.is_file() or not local_digest.is_file():
        raise ValueError("Incomplete repository asset package")
    digest = local_digest.read_text(encoding="utf-8").split()[0]
if not url and not digest:
    print("No central assets configured; client shell only.")
    (root / "ilhama-assets-manifest.json").write_text('{"ready":false,"files":[]}')
    raise SystemExit(0)
upstream = "https://github.com/dudantas/tibia-client/releases/download/15.25.0a00a0/tibia-client-15.25.0a00a0.zip"
upstream_digest = "264361a161a7f7261fa08c4c3558939d209ae0cf14c860d456a4b90d4c49c943"
if url == upstream and digest.lower() != upstream_digest:
    raise ValueError("Pinned upstream archive checksum mismatch")
if not use_local and url != upstream and not re.fullmatch(r"https://github\.com/ilhamajogo/Ilhama/releases/download/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+\.zip", url):
    raise ValueError("Expected an explicitly authorized Ilhama asset release ZIP.")
if not re.fullmatch(r"[0-9a-fA-F]{64}", digest):
    raise ValueError("Expected an assets SHA-256 digest.")
limit = 1024 * 1024 * 1024
with tempfile.TemporaryDirectory(dir=root.parent) as temp:
    archive = Path(temp) / "assets.zip"
    sha = hashlib.sha256()
    size = 0
    with (local.open("rb") if use_local else urllib.request.urlopen(url, timeout=90)) as response, archive.open("wb") as output:
        if not use_local and not response.geturl().startswith("https://"):
            raise ValueError("Insecure redirect")
        while chunk := response.read(1024 * 1024):
            size += len(chunk)
            if size > limit:
                raise ValueError("Compressed assets exceed test limit")
            sha.update(chunk)
            output.write(chunk)
    if sha.hexdigest() != digest.lower():
        raise ValueError("Asset archive checksum mismatch")
    with zipfile.ZipFile(archive) as bundle:
        entries = bundle.infolist()
        if len(entries) > 15000 or sum(e.file_size for e in entries) > limit:
            raise ValueError("Expanded assets exceed test limit")
        catalogs = [e for e in entries if e.filename.rsplit("/",1)[-1] == "catalog-content.json"]
        if len(catalogs) != 1:
            raise ValueError("Expected exactly one catalog")
        catalog_entry = catalogs[0]
        if catalog_entry.file_size > 8 * 1024 * 1024:
            raise ValueError("Catalog exceeds limit")
        prefix = catalog_entry.filename[:-len("catalog-content.json")]
        selected = {}
        for e in entries:
            if e.is_dir() or not e.filename.startswith(prefix):
                continue
            name = e.filename[len(prefix):]
            if not re.fullmatch(r"[A-Za-z0-9_.-]+",name) or name in (".","..") or stat.S_ISLNK(e.external_attr >> 16):
                raise ValueError("Unexpected asset path or type")
            if name in selected:
                raise ValueError("Duplicate asset")
            selected[name] = e
        catalog = json.loads(bundle.read(catalog_entry))
        if not isinstance(catalog,list) or not all(isinstance(e,dict) for e in catalog):
            raise ValueError("Invalid catalog")
        types = {e.get("type") for e in catalog}
        if not {"appearances","staticdata","sprite"}.issubset(types):
            raise ValueError("Missing appearances/staticdata/sprite entries")
        if any(not isinstance(e.get("file"),str) or not e["file"] for e in catalog if e.get("type") in {"appearances","staticdata","sprite"}):
            raise ValueError("Missing catalog file name")
        names = {e["file"] for e in catalog if isinstance(e.get("file"),str)}
        # The upstream release places the manifest hash beside the assets directory.
        if "assets.json.sha256" not in selected:
            parent_prefix = prefix.rstrip("/").rsplit("/",1)[0] + "/" if "/" in prefix.rstrip("/") else ""
            candidates = [e for e in entries if e.filename == parent_prefix + "assets.json.sha256" and not e.is_dir()]
            if len(candidates) == 1 and not stat.S_ISLNK(candidates[0].external_attr >> 16):
                selected["assets.json.sha256"] = candidates[0]
        if not names.issubset(selected) or "assets.json.sha256" not in selected:
            raise ValueError("Missing catalog files or asset manifest")
        if any(selected[name].file_size == 0 for name in names):
            raise ValueError("Empty catalog resource")
        names.update(("catalog-content.json","assets.json.sha256"))
        target.mkdir()
        manifest = []
        packs = []
        packed = bytearray()
        pack_limit = 8 * 1024 * 1024
        def flush_pack():
            if not packed:
                return
            name = f"ilhama-pack-{len(packs):03d}.bin"
            (target / name).write_bytes(packed)
            packs.append({"name":name,"bytes":len(packed),"sha256":hashlib.sha256(packed).hexdigest()})
            packed.clear()
        for name in sorted(names):
            if selected[name].file_size > pack_limit:
                raise ValueError("Resource exceeds browser pack limit")
            data = bundle.read(selected[name])
            if len(packed) + len(data) > pack_limit:
                flush_pack()
            manifest.append({"name":name,"bytes":len(data),"sha256":hashlib.sha256(data).hexdigest(),"pack":len(packs),"offset":len(packed)})
            packed.extend(data)
        flush_pack()
        (root / "ilhama-assets-manifest.json").write_text(json.dumps({"ready":True,"version":1525,"files":manifest,"packs":packs}))
        print(f"Prepared {len(manifest)} files in {len(packs)} browser packs ({sum(p['bytes'] for p in packs)} bytes).")
print("Verified central 15.25 assets installed.")
