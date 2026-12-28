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
if not use_local and not re.fullmatch(r"https://github\.com/ilhamajogo/Ilhama/releases/download/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+\.zip", url):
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
        if not names.issubset(selected) or "assets.json.sha256" not in selected:
            raise ValueError("Missing catalog files or asset manifest")
        if any(selected[name].file_size == 0 for name in names):
            raise ValueError("Empty catalog resource")
        names.update(("catalog-content.json","assets.json.sha256"))
        target.mkdir()
        manifest = []
        for name in sorted(names):
            path = target / name
            with bundle.open(selected[name]) as source, path.open("xb") as output:
                shutil.copyfileobj(source,output)
            with path.open("rb") as file:
                checksum = hashlib.file_digest(file,"sha256").hexdigest()
            manifest.append({"name":name,"bytes":path.stat().st_size,"sha256":checksum})
        (root / "ilhama-assets-manifest.json").write_text(json.dumps({"ready":True,"version":1525,"files":manifest}))
print("Verified central 15.25 assets installed.")
