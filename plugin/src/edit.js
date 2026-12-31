// SPDX-FileCopyrightText: 2026 the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Writing on the page. A cursor sits at a time (in ticks) and a row: a string of the tab, or a line or space of the staff, counted down from the top line.
// Every change goes straight to Pan's MIDI, with Pan's undo; the page is then drawn again from it.
const STEPS = [0, 2, 4, 5, 7, 9, 11], LEN = [[1, '\uE1D2'], [2, '\uE1D3'], [4, '\uE1D5'], [8, '\uE1D7'], [16, '\uE1D9'], [32, '\uE1DB']], SHARPS = [3, 0, 4, 1, 5, 2, 6];
class Editor {
  constructor(view) { this.V = view; this.len = 4; this.dot = false; this.trip = false; this.cur = null; this.spots = []; this.layer = document.createElement('div'); this.layer.className = 'sc-over'; this.layer.innerHTML = '<i class="sc-play"></i><i class="sc-cur"></i>'; [this.head, this.box] = this.layer.children; }
  get step() { return TPQ * 4 / this.len * (this.dot ? 1.5 : 1) * (this.trip ? 2 / 3 : 1); }
  get c() { return this.V.cur; }
  get open() { return this.c.open; }
  // ---- where things are
  /** After a drawing: every beat on the page, with its time, place and notes. */
  index(R, box) {
    const L = R.boundsLookup, { times, links } = this.c; this.spots = []; box.append(this.layer); for (const sys of L?.staffSystems || []) for (const mb of sys.bars) { const seen = {}; for (const b of mb.bars) { const kind = b.staffId === 'tab' ? 'tab' : 'score', st = seen[kind] = (seen[kind] ?? -1) + 1; for (const e of b.beats) { const t = times.get(e.beat); if (!t) continue; this.spots.push({ kind, st, a: t[0], len: t[1], x: e.onNotesX, bar: b, sys, notes: (e.notes || []).map(q => ({ x: links.get(q.note), q: q.note, y: q.noteHeadBounds.y + q.noteHeadBounds.h / 2, hx: q.noteHeadBounds.x + q.noteHeadBounds.w / 2 })).filter(q => q.x) }); } } }
    this.spots.sort((p, q) => p.a - q.a); const c = this.cur; if (c) { c.kind = this.V.mode.view === 'piano' || (c.kind === 'score' && this.V.mode.staff) ? 'score' : 'tab'; if (c.kind === 'tab') c.st = 0; if (this.V.mode.view !== 'piano') c.st = 0; const top = this.spots.reduce((m, s) => Math.max(m, s.a), 0), had = c.n; c.a = Math.min(c.a, top); const hit = c.n && this.find(c.n); if (hit) { c.a = hit.s.a; c.st = hit.s.st; c.row = this.rowOf(hit.s, hit.q); } else { c.row = c.kind === 'tab' ? Math.min(c.row, this.open.length - 1) : c.row; let q = this.under(); if (!q && had) { const s = this.spot(), l = s && Math.abs(s.a - c.a) <= 1 ? s.notes.filter(w => !w.q.isTieDestination) : []; q = l.sort((v, w) => Math.abs(this.rowOf(s, v) - c.row) - Math.abs(this.rowOf(s, w) - c.row))[0]; if (q) c.row = this.rowOf(s, q); } c.n = q?.x.n || null; } } this.show();
  }
  rowOf(s, q) { return Math.round((q.y - s.bar.firstLineY) / this.gap(s)); }
  gap(s) { return s.kind === 'tab' ? s.bar.lineSpacing : s.bar.lineSpacing / 2; }
  line() { const c = this.cur; return this.spots.filter(s => s.kind === c.kind && s.st === c.st); }
  find(n) { const c = this.cur; let any = null; for (const s of this.spots) if (s.kind === c.kind) for (const q of s.notes) if (q.x.n === n && !q.q.isTieDestination) { if (s.a === c.a) return { s, q }; any ||= { s, q }; } return any; }
  spot(a = this.cur.a) { const l = this.line(); let r = null; for (const s of l) if (s.a <= a + 1) r = s; return r; }
  /** The note at the cursor. */
  under() { const s = this.spot(), c = this.cur; if (!s || Math.abs(s.a - c.a) > 1) return null; return s.notes.find(q => this.rowOf(s, q) === c.row && !q.q.isTieDestination) || null; }
  struck() { const out = new Map(); for (const s of this.spots) if (Math.abs(s.a - this.cur.a) <= 1) for (const q of s.notes) if (!q.q.isTieDestination) out.set(q.x.n, q.x); return [...out.values()]; }
  /** Runs evenly from beat to beat, through the barlines too; only a new line of the page makes it jump. */
  xAt(a, l = this.line()) { let i = -1; l.forEach((s, k) => { if (s.a <= a + 1) i = k; }); const s = l[i]; if (!s) return null; const n = l[i + 1], on = n && n.sys === s.sys, end = on ? n.x : s.bar.realBounds.x + s.bar.realBounds.w, len = on ? n.a - s.a : s.len, f = len > 0 ? Math.min(1, Math.max(0, (a - s.a) / len)) : 0; return { s, x: s.x + (end - s.x) * f }; }
  show() {
    const c = this.cur, p = c && this.xAt(c.a); this.box.style.display = p ? '' : 'none'; if (!p) return; const g = this.gap(p.s), y = p.s.bar.firstLineY + c.row * g, h = c.kind === 'tab' ? g : g * 2; this.box.className = 'sc-cur' + (c.n ? ' on' : ''); this.box.style.cssText = `left:${p.x - 8}px;top:${y - h / 2}px;width:16px;height:${h}px`; this.y = y; this.V.lengths();
  }
  reveal() { const pg = this.V.page, box = this.layer.parentElement; if (!box || this.y === undefined) return; const y = box.offsetTop + this.y; if (y < pg.scrollTop + 60 || y > pg.scrollTop + pg.clientHeight - 80) pg.scrollTop = Math.max(0, y - pg.clientHeight / 2); }
  /** Move the cursor; the length buttons follow the note it lands on, and Pan's playhead waits there. */
  go(c, follow = true) { this.cur = { ...this.cur, ...c }; const q = this.under(); this.cur.n = q?.x.n || null; if (follow && q) this.take(q.q.beat); this.typed = null; this.show(); this.V.seek(this.cur.a / TPQ); }
  take(b) { this.len = Math.max(1, Math.min(32, b.duration)); this.dot = b.dots > 0; this.trip = b.tupletNumerator > 1; }
  click(x, y) {
    let best = null, d = 1e9; for (const s of this.spots) { const r = s.bar.realBounds; if (x < r.x - 30 || x > r.x + r.w + 30) continue; const top = s.bar.firstLineY, mid = top + r.h / 2, e = Math.abs(y - mid) + (x < r.x || x > r.x + r.w ? 50 : 0); if (e < d) { d = e; best = s.bar; } } if (!best || d > best.realBounds.h / 2 + 60) return false;
    const l = this.spots.filter(s => s.bar === best), near = l.flatMap(s => s.notes.map(q => ({ s, q, d: Math.hypot(q.hx - x, q.y - y) }))).sort((p, q) => p.d - q.d)[0], kind = l[0].kind, st = l[0].st;
    if (near && near.d < 9) { this.cur = { kind, st, a: near.q.x.a, row: this.rowOf(near.s, near.q), n: near.q.x.n }; const h = this.find(near.q.x.n); this.take((h?.q || near.q).q.beat); this.typed = null; this.show(); this.V.seek(this.cur.a / TPQ); this.V.hear(near.q.x.p); return true; }
    let i = 0; l.forEach((s, k) => { if (s.x - 9 <= x) i = k; }); const s = l[i], n = l[i + 1], end = n ? n.x : best.realBounds.x + best.realBounds.w, f = Math.max(0, (x - s.x) / (end - s.x)), k = Math.floor(f * s.len / this.step + 0.35) * this.step, a = s.a + (k < s.len - 1 ? k : 0), rows = kind === 'tab' ? [0, this.open.length - 1] : [-10, 18], row = Math.max(rows[0], Math.min(rows[1], Math.round((y - best.firstLineY) / this.gap(s)))); this.go({ kind, st, a, row }, false); return true;
  }
  // ---- pitch and staff
  get clef() { const s = this.spot(); return s?.bar.bar.clef === AT.model.Clef.F4 ? 5 + 3 * 7 : 3 + 5 * 7; }      // the note on the top line: A3 or F5, counted in white keys
  get shift() { return this.V.mode.view === 'piano' ? 0 : -12; }      // guitar and bass are written an octave higher than they sound
  pitch(row) { const w = this.clef - row, l = ((w % 7) + 7) % 7, k = this.c.key, acc = k > 0 && SHARPS.indexOf(l) < k ? 1 : k < 0 && 6 - SHARPS.indexOf(l) < -k ? -1 : 0; return (Math.floor(w / 7) + 1) * 12 + STEPS[l] + acc + this.shift; }
  // ---- changes
  /** The notes under the cursor are read before this; menus can stay open while the project changes, so stale ones are left alone. */
  change(fn) { if (this.V.midis !== M.proj.P.doc.midis) return this.V.fresh(); M.proj.checkpoint(); fn(); M.proj.markDirty(); this.V.draw(true); this.reveal(); }
  part(n) { return Object.values(M.proj.P.doc.midis).find(m => m.notes.includes(n)); }
  /** The MIDI part under a time, and the time inside it. Past the end of a part it grows by whole bars; where there is nothing, a new part begins. */
  place(beat, len) {
    const d = M.proj.P.doc, src = this.V.src, sig = d.mixer.sig || 4, end = Math.ceil((beat + len) / sig - 1e-6) * sig; if (src.part) { src.part.beats = Math.max(src.part.beats, end); return { m: src.part, t: beat }; }
    const spb = 60 / d.mixer.bpm, cs = src.track.clips.map(c => ({ c, m: d.midis[c.midi], from: c.start / spb, to: (c.start + c.len) / spb, base: (c.start - (c.offset || 0)) / spb })).filter(q => q.m).sort((p, q) => p.from - q.from), i = cs.findLastIndex(q => q.from <= beat + 1e-4), q = cs[i], next = cs[i + 1]?.from ?? Infinity, alone = q && !q.c.loop && d.mixer.tracks.every(t => t.clips.every(c => c === q.c || c.midi !== q.c.midi)), inside = q && beat < q.to - 1e-4;
    if (q && alone && (inside ? beat + len > q.to + 1e-4 : beat - q.to < sig * 4)) { const to = Math.max(q.to, Math.min(next, end)); if (to > beat + 1e-4) { q.c.len = (to - q.from) * spb; q.m.beats = Math.max(q.m.beats, to - q.base); return { m: q.m, t: beat - q.base }; } }
    if (inside) return { m: q.m, t: q.c.loop ? (beat - q.base) % q.m.beats : beat - q.base }; const from = Math.max(Math.floor(beat / sig + 1e-6) * sig, q ? q.to : 0), id = M.proj.newId('m'), to = Math.min(next, end), m = d.midis[id] = { id, name: src.name, beats: to - from, notes: [], instrument: JSON.parse(JSON.stringify(src.track.instrument || null)) }; src.track.clips.push({ id: M.proj.newId('c'), midi: id, start: from * spb, offset: 0, len: (to - from) * spb, loop: false }); return { m, t: beat - from };
  }
  add(p, extra = {}) { const c = this.cur; if (!(p >= 0 && p <= 127)) return; this.change(() => { const { m, t } = this.place(c.a / TPQ, this.step / TPQ), n = { p, t: +t.toFixed(4), d: +(this.step / TPQ).toFixed(4), v: this.struck()[0]?.v ?? 0.8, ...extra }; m.notes.push(n); c.n = n; }); this.V.hear(p); }
  remove() { const n = this.cur?.n; if (!n) return; this.change(() => { const m = this.part(n); m.notes = m.notes.filter(x => x !== n); this.cur.n = null; }); }
  /** A fret on the string under the cursor. */
  fret(f) {
    const c = this.cur, s = c.row, p = this.open[s] + f, q = this.under(); if (f > FRETS) return; const twin = this.struck().find(x => x.p === p && x.n !== q?.x.n); if (twin) return this.change(() => { if (q) { const m = this.part(q.x.n); m.notes = m.notes.filter(x => x !== q.x.n); } twin.n.gs = s; c.n = twin.n; });
    if (q) { this.change(() => { q.x.n.p = p; q.x.n.gs = s; c.n = q.x.n; }); return this.V.hear(p); } this.add(p, { gs: s });
  }
  digit(k) { const c = this.cur, t = performance.now(), o = this.typed, two = o && t - o.t < 1200 && o.a === c.a && o.row === c.row ? o.f * 10 + k : -1, f = two >= 0 && two <= FRETS ? two : k; this.fret(f); this.typed = { t, f, a: c.a, row: c.row }; }
  semitone(k) { const n = this.cur?.n; if (!n || n.p + k < 0 || n.p + k > 127) return; if (this.c.fingers && !this.open.some(o => n.p + k >= o && n.p + k - o <= FRETS)) return M.ui.toast(T('outOfRange'), 'warn'); this.change(() => { n.p += k; if (n.gs !== undefined && this.open && !(n.p - this.open[n.gs] >= 0 && n.p - this.open[n.gs] <= FRETS)) delete n.gs; }); this.V.hear(n.p); }
  strings(n = this.cur?.n) { if (!n || !this.open) return []; const busy = new Set(); for (const s of this.spots) if (s.kind === 'tab' && Math.abs(s.a - this.cur.a) <= 1) for (const q of s.notes) if (q.x.n !== n) busy.add(this.open.length - q.q.string); return this.open.map((o, s) => ({ s, f: n.p - o, free: !busy.has(s) })).filter(q => q.f >= 0 && q.f <= FRETS); }
  toString(s) { const n = this.cur?.n; if (n) this.change(() => { n.gs = s; }); }
  otherString(dir) { const c = this.cur, t = this.spots.filter(s => s.kind === 'tab').flatMap(s => s.notes).find(q => q.x.n === c.n); if (!t) return; const at = this.open.length - t.q.string, l = this.strings().filter(q => q.free && (dir < 0 ? q.s < at : q.s > at)), q = dir < 0 ? l.at(-1) : l[0]; if (q) this.toString(q.s); else M.ui.toast(T('noString'), 'warn'); }
  /** Lengths belong to the whole chord, as on paper. */
  length() { const l = this.cur ? this.struck() : []; if (l.length) this.change(() => { this.place(this.cur.a / TPQ, this.step / TPQ); for (const x of l) x.n.d = +(this.step / TPQ).toFixed(4); }); else this.V.lengths(); }
  letter(k, more) { const c = this.cur, l = 'cdefgab'.indexOf(k), w = this.clef - c.row, o = Math.round((w - l) / 7) * 7 + l, row = this.clef - o, p = this.pitch(row), old = c.n; c.row = row; if (old && !more) { this.change(() => { old.p = p; delete old.gs; }); return this.V.hear(p); } c.n = null; if (this.struck().some(x => x.p === p)) return this.go({}); this.add(p, this.hand); }
  get hand() { return this.V.mode.view === 'piano' ? { gh: this.cur.st } : {}; }      // on the piano, a note stays on the staff where it was written
  move(dir) { const c = this.cur, l = this.line(), s = this.spot(), i = l.indexOf(s), here = s && Math.abs(s.a - c.a) <= 1; let a; if (dir > 0) { let j = i + 1; if (here && s.notes.length) while (l[j]?.notes.length && l[j].notes.every(q => q.q.isTieDestination)) j++; const next = l[j]?.a ?? s.a + s.len; a = here && s.notes.length ? next : Math.min(next, c.a + this.step); if (a > l.at(-1).a + l.at(-1).len - 1) return; } else a = here ? (() => { const p = l[i - 1]; if (!p) return 0; return p.notes.length ? p.a : Math.max(p.a, p.a + Math.floor((p.len - 1) / this.step) * this.step); })() : Math.max(s?.a ?? 0, c.a - this.step); const row = c.row; this.go({ a, row }); if (!this.cur.n) { const t = this.spot(); if (t && Math.abs(t.a - a) <= 1 && t.notes.length === 1 && c.n) this.go({ row: this.rowOf(t, t.notes[0]) }); } this.reveal(); }
  key(e, k) {
    this.V.fresh();    if (!this.spots.length) return false;
    if (!this.cur) { if (!/^arrow|^[a-g0-9]$/.test(k)) return false; const s = this.spots.find(q => q.kind === (this.open ? 'tab' : 'score')); this.go({ kind: s.kind, st: 0, a: 0, row: s.kind === 'tab' ? this.open.length - 1 : 4 }); if (/^arrow/.test(k)) return true; }
    const c = this.cur, tab = c.kind === 'tab', up = k === 'arrowup' ? -1 : k === 'arrowdown' ? 1 : 0; if (k === 'arrowleft' || k === 'arrowright') { this.move(k === 'arrowright' ? 1 : -1); return true; }
    if (up) { if (e.altKey && this.open) this.otherString(up); else if (e.shiftKey && tab) this.semitone(-up); else if (tab) { this.go({ row: Math.max(0, Math.min(this.open.length - 1, c.row + up)) }); this.reveal(); } else if (c.n) this.semitone(-up * (e.shiftKey ? 12 : 1)); else this.go({ row: Math.max(-10, Math.min(18, c.row + up)) }); return true; } if (e.altKey) return false;
    if (tab && /^[0-9]$/.test(k)) { this.digit(+k); return true; } if (!tab && /^[a-g]$/.test(k)) { this.letter(k, e.shiftKey); return true; } if (k === 'enter' && !tab) { if (!c.n) this.add(this.pitch(c.row), this.hand); return true; } if (k === 'delete' || k === 'backspace') { this.remove(); return true; }
    if (k === '+' || k === '-') { const i = LEN.findIndex(l => l[0] === this.len) + (k === '+' ? -1 : 1); if (LEN[i]) { this.len = LEN[i][0]; this.length(); } return true; } if (k === '.') { this.dot = !this.dot; this.trip = false; this.length(); return true; } if (k === '/') { this.trip = !this.trip; this.dot = false; this.length(); return true; }
    if (k === 'home') { this.go({ a: 0 }); this.reveal(); return true; } if (k === 'end') { const l = this.line().filter(s => s.notes.length).at(-1); if (l) this.go({ a: l.a }); this.reveal(); return true; } return false;
  }
  context(e) {
    const c = this.cur, n = c?.n; if (!n) return; const now = this.strings().find(q => q.s === c.row)?.s, items = this.open ? [...this.strings().map(q => [T('onString', { s: q.s + 1, f: q.f }), () => this.toString(q.s), '', !q.free, c.kind === 'tab' && q.s === now]), null] : []; M.ui.menu(e, [...items, [T('semiUp'), () => this.semitone(1)], [T('semiDown'), () => this.semitone(-1)], [T('octUp'), () => this.semitone(12)], [T('octDown'), () => this.semitone(-12)], null, [T('delete'), () => this.remove(), 'Del']]);
  }
  /** Called every frame while the page is open. */
  // the playhead: xAt evened out over half a beat each way, so it eases across barlines and wide gaps instead of rushing (less near a line's ends, where it must be exact)
  glide(a, l) { const p = this.xAt(a, l); if (!p) return p; const q = l.filter(s => s.sys === p.s.sys), e = q[q.length - 1], w = Math.min(TPQ / 2, a - q[0].a, e.a + e.len - a); if (!(w > 1)) return p; let x = 0; for (let k = -8; k <= 8; k++) x += this.xAt(a + w * k / 8.01, l).x; return { s: p.s, x: x / 17 }; }
  frame(beat) { const l = beat === null ? null : this.spots.filter(s => s.st === 0 && s.kind === this.spots[0]?.kind), p = l?.length ? this.glide(beat * TPQ, l) : null; this.head.style.display = p ? '' : 'none'; if (!p) { this.on = null; return; } const b = p.s.sys.visualBounds; this.head.style.transform = `translate(${p.x}px,${b.y}px)`; this.head.style.height = b.h + 'px'; if (this.on !== p.s.sys) { this.on = p.s.sys; const pg = this.V.page, y = this.layer.parentElement.offsetTop + b.y; if (y < pg.scrollTop || y + b.h > pg.scrollTop + pg.clientHeight) pg.scrollTop = Math.max(0, y - 40); } }
}
