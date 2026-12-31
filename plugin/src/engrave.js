// SPDX-FileCopyrightText: 2026 the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Written music as an alphaTab score, and the drawing itself.
let AT = null, ready = null;
function library() { return ready ||= (async () => { const f = new FontFace('alphaTab', Uint8Array.from(atob(BRAVURA), c => c.charCodeAt(0))); await f.load(); document.fonts.add(f); return AT = alphaTabLibrary(); })().catch((e) => { ready = null; throw e; }); }
const guess = (src, notes) => { const n = (src.name + ' ' + src.inst).toLowerCase(), ps = notes.map(x => x.p).sort((a, b) => a - b), mid = ps[ps.length >> 1] ?? 60; if (/bass|basso/.test(n) && (mid < 55 || !ps.length)) return 'bass'; if (/guit|chit|gtr/.test(n)) return 'tab'; return mid < 43 ? 'bass' : 'piano'; };
const strung = (o) => (o.tuning === 'own' && o.open) || (TUNINGS[o.view].find(t => t[0] === o.tuning) || TUNINGS[o.view][0])[1];
/** opt: { view: 'tab' | 'bass' | 'piano', tuning, capo, key: 'auto' | -7..7, fine: 8 | 16 | 32, staff: notation above the tab, spare: empty bars to write in, open: the strings when tuning is 'own' }
    into: { score, bars } adds the track to a score that is finished later. */
function compose(src, opt, settings, into = null) {
  const { model } = AT, doc = M.proj.P.doc, sig = doc.mixer.sig || 4, bar = sig * TPQ, raw = heard(src), { notes, triplet } = quantize(raw, opt.fine), tab = opt.view !== 'piano', used = Math.ceil(Math.max(0, ...notes.map(x => x.b)) / bar - 1e-6), bars = Math.max(opt.spare ? 4 : 1, into?.bars || 0, used + (opt.spare ? 1 : 0)), end = bars * bar, key = opt.key === 'auto' ? findKey(raw) : opt.key;
  const s = into?.score || new model.Score(); if (!into) { s.title = src.name; s.stylesheet.singleTrackTrackNamePolicy = model.TrackNamePolicy.Hidden; } const tr = new model.Track(); tr.name = src.name; tr.shortName = ''; s.addTrack(tr); for (let i = s.masterBars.length; i < bars; i++) { const mb = new model.MasterBar(); mb.timeSignatureNumerator = sig; mb.timeSignatureDenominator = 4; if (!i) mb.tempoAutomations.push(model.Automation.buildTempoAutomation(false, 0, doc.mixer.bpm || 120, 2)); s.addMasterBar(mb); }
  const open = tab ? strung(opt).map(p => p + (opt.capo || 0)) : null; FRETS = 24 - (opt.capo || 0); let missed = 0, any = null; const links = new Map(), times = new Map();
  const staff = (list, clef) => {
    const st = new model.Staff(); tr.addStaff(st); st.showStandardNotation = !tab || opt.staff; st.showTablature = tab; const v = voice(list, end, !tab); let fingers = null;
    if (tab) { st.stringTuning = new model.Tuning('', open.map(p => p - (opt.capo || 0)), false); st.capo = opt.capo || 0; st.displayTranspositionPitch = -12; const f = finger(v.filter(c => c.notes.length).map(c => c.notes.map(q => q.x)), open); any = fingers = f.fingers; missed += f.missed; }
    const vs = []; for (let i = 0; i < bars; i++) { const b = new model.Bar(); b.clef = clef; b.keySignature = key; st.addBar(b); const q = new model.Voice(); b.addVoice(q); vs.push(q); }
    for (const c of v) { const can = c.notes.filter(q => !tab || fingers.has(q.x)); cut(c.a, c.b, bar, triplet, !can.length).forEach(([a, len, dur, dots, trip], k) => {
      const e = new model.Beat(); e.duration = dur; e.dots = dots; if (trip) { e.tupletNumerator = 3; e.tupletDenominator = 2; } vs[Math.floor(a / bar)].addBeat(e); times.set(e, [a, len]);
      for (const { x, tie } of can) { const n = new model.Note(); if (tab) { const [str, fret] = fingers.get(x); n.string = open.length - str; n.fret = fret; } else { n.octave = Math.floor(x.p / 12); n.tone = x.p % 12; } if (k || tie) n.isTieDestination = true; n.dynamics = Math.max(0, Math.min(7, Math.round(x.v * 7))); e.addNote(n); links.set(n, x); }
    }); } };
  const C = model.Clef; if (tab) staff(notes, opt.view === 'bass' ? C.F4 : C.G2); else { const [hi, lo] = hands(notes); staff(hi, C.G2); staff(lo, C.F4); } if (!into) s.finish(settings); return { score: s, links, times, open, fingers: any, missed, key, bars, count: raw.length };
}
/** Two hands: split at middle C, but keep each chord together when one hand can hold it, and let the split follow the music. */
function hands(notes) {
  const hi = [], lo = [], at = new Map(); for (const x of notes) { if (!at.has(x.a)) at.set(x.a, []); at.get(x.a).push(x); } let split = 60;
  for (const [, c] of [...at].sort((a, b) => a[0] - b[0])) { const ps = c.map(x => x.p).sort((a, b) => a - b), span = ps.at(-1) - ps[0]; let cutAt = split; if (span > 12) { let gap = -1; for (let i = 1; i < ps.length; i++) { const g = ps[i] - ps[i - 1] - Math.abs((ps[i] + ps[i - 1]) / 2 - 60) * 0.3; if (g > gap) { gap = g; cutAt = (ps[i] + ps[i - 1]) / 2; } } } else { const mid = (ps[0] + ps.at(-1)) / 2; cutAt = mid >= split ? -1 : 128; } for (const x of c) ((x.n.gh !== undefined ? !x.n.gh : x.p > cutAt || (x.p === cutAt && x.p >= 60)) ? hi : lo).push(x); split += (60 - split) * 0.2; } return [hi, lo];
}
function engraving(zoom) {
  const s = new AT.Settings(), css = getComputedStyle(document.documentElement), col = (k, d) => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = d; c.fillStyle = css.getPropertyValue(k).trim() || d; const m = /^#(..)(..)(..)$/.exec(c.fillStyle); return m ? new AT.model.Color(parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16), 255) : new AT.model.Color(0, 0, 0, 255); }, r = s.display.resources, text = col('--text', '#e5e5e5'), dim = col('--muted', '#a0a0a0');
  s.core.engine = 'svg'; s.core.useWorkers = false; s.core.enableLazyLoading = true; s.core.includeNoteBounds = true; s.display.scale = zoom; s.display.layoutMode = AT.LayoutMode.Page; r.mainGlyphColor = r.scoreInfoColor = text; r.secondaryGlyphColor = r.staffLineColor = r.barSeparatorColor = r.barNumberColor = dim; r.mainGlyphColor = text; r.barSeparatorColor = text; return s;
}
