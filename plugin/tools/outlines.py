# SPDX-FileCopyrightText: 2026 the Kitchen Suite contributors
# SPDX-License-Identifier: GPL-3.0-or-later
# Writes vendor/music-outlines.json: the outlines of the music symbols alphaTab uses, for PDF files.   python tools/outlines.py   (needs fonttools, brotli and node)
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
import json, pathlib, subprocess
V = pathlib.Path(__file__).resolve().parent.parent / 'vendor'
syms=json.loads(subprocess.check_output(['node','-e',"import(process.argv[1]).then(a=>console.log(JSON.stringify([...new Set(Object.values(a.model.MusicFontSymbol).filter(v=>typeof v==='number'&&v>0))])))", (V / 'alphaTab.core.min.mjs').as_uri()]))
f=TTFont(V / 'Bravura.woff2'); gs=f.getGlyphSet(); cm=f.getBestCmap(); print(f['head'].unitsPerEm,len(syms))
class P(BasePen):
    def __init__(s,g): super().__init__(g); s.o=[]
    def n(s,*pts): return ' '.join(f"{round(x)} {round(y)}" for x,y in pts)
    def _moveTo(s,p): s.o.append(s.n(p)+' m')
    def _lineTo(s,p): s.o.append(s.n(p)+' l')
    def _curveToOne(s,a,b,c): s.o.append(s.n(a,b,c)+' c')
    def _closePath(s): s.o.append('h')
    def _endPath(s): s.o.append('h')
out={}
for c in sorted(syms):
    if c not in cm: print('missing',hex(c)); continue
    g=cm[c]; p=P(gs); gs[g].draw(p); out[format(c,'x')]=[round(gs[g].width),' '.join(p.o)]
s=json.dumps(out,separators=(',',':')); print(len(s)); (V / 'music-outlines.json').write_text(s)
