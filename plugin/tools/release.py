# SPDX-FileCopyrightText: 2026 the Kitchen Suite contributors
# SPDX-License-Identifier: GPL-3.0-or-later
"""Makes the zip for a GitHub Release, next to the plug-in's folder, and prints the entry for kitchen-suite's plugins-registry.json.   python tools/release.py"""
import hashlib, json, zipfile
from pathlib import Path
here = Path(__file__).resolve().parent.parent; p = json.loads((here / "plugin.json").read_text("utf-8")); out = here.parent.parent / f"{p['id']}.zip"
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for f in ["plugin.json", "main.js", "README.md", "THIRD_PARTY.md", "LICENSE", "vendor/alphaTab-LICENSE.txt", "vendor/Bravura-OFL.txt", "docs/Score Manual.pdf", "docs/Score Manuale.pdf"]: z.write((here if (here / f).exists() else here.parent) / f, f)
e = {k: p[k] for k in ("id", "name", "description", "author", "version", "repository", "min_app_version")}; e["app"] = "pan"; e["download"] = f"https://github.com/{p['repository']}/releases/download/v{p['version']}/{out.name}"; e["sha256"] = hashlib.sha256(out.read_bytes()).hexdigest()
print(out, f"{out.stat().st_size / 1e6:.1f} MB"); print(json.dumps(e, indent=2, ensure_ascii=False))
