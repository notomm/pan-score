# SPDX-FileCopyrightText: 2026 the Kitchen Suite contributors
# SPDX-License-Identifier: GPL-3.0-or-later
"""Prints the manuals to PDF (needs Playwright with Chromium).   python docs/print.py"""
from pathlib import Path
from playwright.sync_api import sync_playwright
here = Path(__file__).resolve().parent
CSS = "body{font:11pt/1.5 'Segoe UI',Inter,Arial,sans-serif;color:#222}h1{font-size:24pt;margin:0 0 8pt}h2{font-size:16pt;margin:22pt 0 6pt;break-after:avoid}h3{font-size:12pt;margin:14pt 0 4pt;break-after:avoid}figure{margin:8pt 0 12pt;break-inside:avoid}img{width:100%;border-radius:5pt}table{border-collapse:collapse;margin:8pt 0;break-inside:avoid}td,th{text-align:left;vertical-align:top;padding:4pt 14pt 4pt 0;border-bottom:.5pt solid #ccc}kbd{font:9.5pt monospace;border:.5pt solid #aaa;border-radius:3pt;padding:0 4pt}a{color:#2f7d28}li{margin:3pt 0}"
with sync_playwright() as pw:
    b = pw.chromium.launch(); p = b.new_page()
    for lang, name in (("en", "Score Manual.pdf"), ("it", "Score Manuale.pdf")):
        tmp = here / f"_{lang}.html"; tmp.write_text(f"<!doctype html><html lang={lang}><meta charset=utf-8><style>{CSS}</style><body>" + (here / f"manual.{lang}.html").read_text("utf-8"), "utf-8"); p.goto(tmp.as_uri()); p.wait_for_load_state("networkidle")
        p.pdf(path=str(here / name), format="A4", margin={"top": "18mm", "bottom": "18mm", "left": "18mm", "right": "18mm"}, display_header_footer=True, header_template="<i></i>", footer_template="<div style='font-size:8pt;width:100%;text-align:center;color:#777'><span class=pageNumber></span></div>"); tmp.unlink()
    b.close()
