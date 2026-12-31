// SPDX-FileCopyrightText: 2026 the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// From Pan's MIDI to written music. Pan's notes are { p, t, d, v, m } with t and d in beats; a note may also carry `gs`, the string the player chose
// (Pan keeps extra fields, so it survives editing, saving and undo). Written time is in ticks, 960 to a quarter note.
const ID = 'pan-score', TPQ = 960;
let M = null, T = (k) => k;

/** Everything that can be shown: the MIDI tracks, then the parts that are not on a track. */
function sources() {
  const d = M.proj.P.doc; if (!d) return []; const used = new Set(), list = d.mixer.tracks.filter(t => t.type === 'midi').map(t => { for (const c of t.clips) used.add(c.midi); return { id: t.id, name: t.name, color: t.color, track: t, drums: t.instrument?.type === 'drums', inst: t.instrument?.name || '' }; });
  for (const m of Object.values(d.midis || {})) if (!used.has(m.id)) list.push({ id: 'm:' + m.id, name: m.name, part: m, drums: m.instrument?.type === 'drums', inst: m.instrument?.name || '' }); return list;
}
/** A source's notes as they are heard, in beats from the start of the project. `n` is Pan's own note. */
function heard(src) {
  const d = M.proj.P.doc, spb = 60 / (d.mixer.bpm || 120), out = []; if (src.part) { for (const n of src.part.notes) if (!n.m) out.push({ n, midi: src.part.id, p: n.p, t: n.t, d: n.d, v: n.v ?? 0.8 }); return out.sort((a, b) => a.t - b.t || a.p - b.p); }
  for (const c of src.track.clips) {
    const m = d.midis?.[c.midi]; if (!m || c.mute) continue; const from = c.start / spb, to = (c.start + c.len) / spb, span = m.beats || 4, base = from - (c.offset || 0) / spb, reps = c.loop ? Math.ceil((to - base) / span) : 1;
    for (let r = 0; r < reps; r++) for (const n of m.notes) { if (n.m) continue; const t = base + r * span + n.t; if (t < from - 1e-6 || t >= to - 1e-6) continue; out.push({ n, midi: m.id, p: n.p, t, d: Math.min(n.d, to - t), v: n.v ?? 0.8 }); }
  }
  return out.sort((a, b) => a.t - b.t || a.p - b.p);
}
/** Changes whenever something that is drawn changes. Cheap enough to ask several times a second. */
function mark(src) { let h = 7; const mix = (v) => { h = (Math.imul(h, 31) + Math.round(v * 1000)) | 0; }; const mx = M.proj.P.doc.mixer; mix(mx.bpm); mix(mx.sig || 4); for (const x of heard(src)) { mix(x.p); mix(x.t); mix(x.d); mix(x.n.gs ?? -1); mix(x.n.gh ?? -1); } return h + '|' + src.name; }

/** Played time to written time. Each beat gets the grid its notes fit best: straight, or triplets when they are clearly closer. */
function quantize(notes, fine) {
  const step = TPQ * 4 / fine, beats = new Map(); for (const x of notes) { const b = Math.floor(x.t + 0.06); if (!beats.has(b)) beats.set(b, []); beats.get(b).push(x.t - b); }
  // an end counts too when it was placed on a triplet on purpose: a triplet being written has only its first note yet
  for (const x of notes) { const e = x.t + x.d, b = Math.floor(e + 1e-3), f = e - b, k = f * 3; if (f > 0.1 && f < 0.9 && Math.abs(k - Math.round(k)) < 0.004 && Math.abs(x.t * 3 - Math.round(x.t * 3)) < 0.004) { if (!beats.has(b)) beats.set(b, []); beats.get(b).push(f); } }
  const grid = new Map(), miss = (list, g) => list.reduce((s, f) => { const q = f * TPQ; return s + Math.abs(q - Math.round(q / g) * g); }, 0) / list.length; for (const [b, list] of beats) { const inner = list.filter(f => f > 0.12 && f < 0.9), t = fine >= 16 ? [320, 160] : [320]; let g = step; if (inner.length) { const s = miss(inner, step); for (const k of t) if (miss(inner, k) < s * 0.45 - 4 && s > 18) { g = k; break; } } grid.set(b, g); }
  const at = (t) => { const b = Math.floor(t + 0.06), g = grid.get(b) || step; return b * TPQ + Math.round((t - b) * TPQ / g) * g; };
  const out = notes.map(x => { const a = at(x.t), g = grid.get(Math.floor(x.t + 0.06)) || step; return { ...x, a, b: Math.max(a + g, at(x.t + x.d)), g }; }); return { notes: out, triplet: (beat) => (grid.get(beat) || step) % 60 !== 0 || [320, 160].includes(grid.get(beat)) };
}
/** One voice: chords and rests that follow each other. hold = notes that ring under later ones are tied (piano); otherwise the next note ends them (tab). */
function voice(notes, end, hold) {
  const starts = [...new Set(notes.map(x => x.a))].sort((a, b) => a - b), out = []; let ringing = [], pos = 0;
  starts.forEach((s, i) => {
    if (s > pos) out.push({ a: pos, b: s, notes: [] }); const next = starts[i + 1] ?? end, fresh = notes.filter(x => x.a === s), low = new Map(); for (const x of fresh) if (!low.has(x.p) || low.get(x.p).b < x.b) low.set(x.p, x);
    const kept = hold ? ringing.filter(x => x.b > s + Math.max(x.g, TPQ / 4) && !low.has(x.p)) : [], all = [...low.values()], last = Math.max(...all.map(x => x.b), ...kept.map(x => x.b)), g = Math.max(...all.map(x => x.g));
    let stop = Math.min(next, last); if (next - stop <= Math.max(g, (next - s) * 0.34)) stop = next; if (hold && !kept.length) { const short = Math.min(...all.map(x => x.b)); if (last > stop && short < stop) stop = Math.max(short, s + g) >= stop ? stop : stop; }
    out.push({ a: s, b: stop, notes: [...all.map(x => ({ x, tie: false })), ...kept.map(x => ({ x, tie: true }))] }); ringing = [...all, ...kept].filter(x => x.b > stop + x.g / 2); pos = stop;
    // what still rings before the next note starts keeps its own length
    if (hold && ringing.length && next > stop) { const b = Math.min(next, Math.max(...ringing.map(x => x.b))); out.push({ a: stop, b, notes: ringing.map(x => ({ x, tie: true })) }); pos = b; }
  });
  if (pos < end) out.push({ a: pos, b: end, notes: [] }); return out;
}
/** Cut a stretch of time into lengths that can be written, bar by bar: [start, ticks, duration, dots, triplet]. Off-beat notes stop at the beat, except the usual syncopation. */
const LENGTHS = [[3840, 1, 0], [2880, 2, 1], [1920, 2, 0], [1440, 4, 1], [960, 4, 0], [720, 8, 1], [480, 8, 0], [360, 16, 1], [240, 16, 0], [120, 32, 0]];
function cut(a, b, bar, triplet, rest) {
  const out = []; while (a < b) {
    const end = Math.min(b, (Math.floor(a / bar) + 1) * bar), beat = Math.floor(a / TPQ), into = a - beat * TPQ, left = end - a, edge = (beat + 1) * TPQ;
    if (triplet(beat) && (into || end < edge)) { if (into === 640 && end - a === 640 && triplet(beat + 1) && beat % (bar / TPQ) % 2 === 0) { out.push([a, 640, 4, 0, true]); a = end; continue; }      // three quarters in the time of two
      const n = Math.min(end, edge) - a, k = n >= 640 ? [640, 4] : n >= 320 ? [320, 8] : [160, 16]; if (n < 160) { a = Math.min(end, edge); continue; } out.push([a, k[0], k[1], 0, true]); a += k[0]; continue; }
    let max = left; if (into) max = !rest && into === TPQ / 2 && left >= TPQ && !triplet(beat + 1) ? TPQ : Math.min(left, edge - a); else { let k = beat; while (k * TPQ < end && !(triplet(k) && end < (k + 1) * TPQ)) k++; if (k > beat) max = Math.min(left, end >= k * TPQ ? (k * TPQ === end || triplet(k) ? k * TPQ - a : left) : left); }
    const k = LENGTHS.find(([n, , dots]) => n <= max && !(rest && dots) && (!into || into % Math.min(n, 480) === 0 || n <= 240)) || LENGTHS.at(-1); out.push([a, k[0], k[1], k[2], false]); a += k[0];
  } return out;
}
/** The key that fits the notes best, from -7 flats to 7 sharps. */
function findKey(notes) {
  if (notes.length < 8 || new Set(notes.map(x => x.p % 12)).size < 5) return 0;      // too little to tell: no sharps or flats until there is more
  const h = new Array(12).fill(0); for (const x of notes) h[x.p % 12] += Math.min(2, x.d) + 0.2; const maj = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], min = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]; let best = -Infinity, key = 0;
  for (let r = 0; r < 12; r++) for (const [prof, shift] of [[maj, 0], [min, 3]]) { let s = 0, a = 0, b = 0; for (let i = 0; i < 12; i++) { s += h[(i + r) % 12] * prof[i]; a += h[i] * h[i]; b += prof[i] * prof[i]; } s /= Math.sqrt(a * b) || 1; if (s > best) { best = s; const major = (r + shift) % 12, f = (major * 7) % 12; key = f > 6 ? f - 12 : f; } } return key;
}
