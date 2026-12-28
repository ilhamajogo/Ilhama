#!/usr/bin/env python3
"""Install a verified, authorized client bundle during the Render build."""
import hashlib
from html.parser import HTMLParser
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import urllib.request
import zipfile

url = os.environ.get("CLIENT_BUNDLE_URL", "")
digest = os.environ.get("CLIENT_BUNDLE_SHA256", "")
root = Path(__file__).resolve().parent / "client-dist"
local = root.parent / "bundle" / "ilhama-browser-test.zip"
local_digest = local.with_suffix(".zip.sha256")
use_local = not url and not digest and (local.exists() or local_digest.exists())
if use_local:
    if not local.is_file() or not local_digest.is_file():
        raise ValueError("Incomplete repository browser package")
    digest = local_digest.read_text(encoding="utf-8").split()[0]
if not url and not digest:
    print("No client bundle configured; gateway-only build.")
    raise SystemExit(0)
if not use_local and not re.fullmatch(r"https://github\.com/ilhamajogo/Ilhama/releases/download/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+\.zip", url):
    raise SystemExit("Expected an Ilhama GitHub release ZIP URL.")
if not re.fullmatch(r"[0-9a-fA-F]{64}", digest):
    raise SystemExit("Expected a SHA-256 digest.")
limit = 1024 * 1024 * 1024
with tempfile.TemporaryDirectory(dir=root.parent) as temp:
    archive = Path(temp) / "client.zip"
    unpack = Path(temp) / "unpacked"
    unpack.mkdir()
    sha = hashlib.sha256()
    size = 0
    with (local.open("rb") if use_local else urllib.request.urlopen(url, timeout=90)) as response, archive.open("wb") as output:
        if not use_local and not response.geturl().startswith("https://"):
            raise ValueError("Unexpected insecure download redirect")
        while chunk := response.read(1024 * 1024):
            size += len(chunk)
            if size > limit:
                raise ValueError("Bundle too large")
            sha.update(chunk)
            output.write(chunk)
    if sha.hexdigest() != digest.lower():
        raise ValueError("Bundle SHA-256 mismatch")
    seen = set()
    with zipfile.ZipFile(archive) as bundle:
        entries = bundle.infolist()
        if len(entries) > 15000 or sum(e.file_size for e in entries) > limit:
            raise ValueError("Expanded bundle too large")
        for entry in entries:
            name = entry.filename
            parts = PurePosixPath(name).parts
            if not parts or name.startswith("/") or "\\" in name or ".." in parts or ":" in name or stat.S_ISLNK(entry.external_attr >> 16):
                raise ValueError("Unsafe archive entry")
            if parts in seen:
                raise ValueError("Duplicate archive entry")
            seen.add(parts)
            if entry.is_dir():
                continue
            target = unpack.joinpath(*parts)
            target.parent.mkdir(parents=True, exist_ok=True)
            with bundle.open(entry) as source, target.open("xb") as output:
                shutil.copyfileobj(source, output)
    candidates = [p for p in unpack.rglob("*.html") if p.name in ("otclient.html", "index.html") and any(p.parent.glob("*.wasm")) and any(p.parent.glob("*.js"))]
    if len(candidates) != 1:
        raise ValueError("Expected exactly one browser bundle entry")
    candidate = candidates[0].parent
    if not any(candidate.glob("*.data")):
        raise ValueError("Expected preloaded client data")
    if root.exists():
        shutil.rmtree(root)
    shutil.copytree(candidate, root)
    entry = root / candidates[0].name
    html = entry.read_text(encoding="utf-8")
    class ShellParser(HTMLParser):
        start_found = False
        def handle_starttag(self, tag, attrs):
            if dict(attrs).get("id") == "start":
                self.start_found = True
    parser = ShellParser()
    parser.feed(html)
    if not parser.start_found:
        raise ValueError("Unexpected upstream browser shell: missing start control")
    script = '<script defer src="ilhama-central-assets.js"></script>'
    # Emscripten's minifier may omit closing head tags and attribute quotes.
    if re.search(r"</head\s*>", html, re.I):
        html = re.sub(r"</head\s*>", lambda m: script + m.group(), html, count=1, flags=re.I)
    elif re.search(r"<body(?:\s[^>]*)?>", html, re.I):
        html = re.sub(r"<body(?:\s[^>]*)?>", lambda m: m.group() + script, html, count=1, flags=re.I)
    else:
        html += script
    entry.write_text(html, encoding="utf-8")
    shutil.copyfile(Path(__file__).with_name("central-assets.js"), root / "ilhama-central-assets.js")
subprocess.run([sys.executable, str(Path(__file__).with_name("install-assets.py"))], check=True)
print("Verified browser bundle installed.")
