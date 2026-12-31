// SPDX-FileCopyrightText: 2026 the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// From a recording to notes, one note at a time. Pan's pitch tracker says what pitch sounds at each moment; here those moments become notes. Nothing learned or downloaded: only arithmetic.
const HOP = 256, EHOP = 128;
/** One channel, centred, at a known level (Pan's tracker ignores what is too quiet). */
function oneVoice(buffer) { const n = buffer.length, x = new Float32Array(n), C = buffer.numberOfChannels; let dc = 0, top = 0; for (let c = 0; c < C; c++) { const d = buffer.getChannelData(c); for (let i = 0; i < n; i++) x[i] += d[i] / C; } for (let i = 0; i < n; i++) dc += x[i]; dc /= n || 1; for (let i = 0; i < n; i++) { x[i] -= dc; top = Math.max(top, Math.abs(x[i])); } if (top > 1e-5) for (let i = 0; i < n; i++) x[i] *= 0.9 / top; return x; }
/** Every second sample, so the tracker hears it an octave up: that is how it reaches the low strings of a bass (Pan's own floor is 55 Hz). */
function octaveUp(x) { const K = 15, h = Array.from({ length: K * 2 + 1 }, (_, i) => { const t = i - K; return (t ? Math.sin(Math.PI * t * 0.48) / (Math.PI * t) : 0.48) * (0.54 + 0.46 * Math.cos(Math.PI * t / K)); }), y = new Float32Array(x.length >> 1); for (let i = 0; i < y.length; i++) { let s = 0; for (let k = -K; k <= K; k++) s += (x[i * 2 + k] || 0) * h[k + K]; y[i] = s; } return y; }
/** Twice the samples: an octave down, for flutes and whistles above the tracker's ceiling. */
function octaveDown(x) { const y = new Float32Array(x.length * 2); for (let i = 0; i < x.length; i++) { const a = x[i - 1] || 0, b = x[i], c = x[i + 1] || 0, d = x[i + 2] || 0; y[i * 2] = b; y[i * 2 + 1] = (9 * (b + c) - a - d) / 16; } return y; }
/** The two readings as one line of pitches (in semitones, NaN = none). mid is Pan's own reading, other the one made an octave up (k = 2) or down (k = 0.5). */
function pitchLine(mid, other, k, sr) {
  const out = new Float32Array(mid.length).fill(NaN), st = (hz) => 69 + 12 * Math.log2(hz / 440); for (let f = 0; f < mid.length; f++) { const g = Math.round((f * HOP + 512 - 512 * k) / (HOP * k)), a = mid[f], b = (other[g] || 0) / k; let hz = 0; if (k === 0.5) hz = b || (a < 600 ? a : 0); else if (a && b) hz = a / b > 1.9 && a / b < 2.1 && b < 56 ? b : a; else hz = a || (b < 520 ? b : 0); if (hz) out[f] = st(hz); }
  const s = Float32Array.from(out); for (let f = 2; f < s.length - 2; f++) { const w = [out[f - 2], out[f - 1], out[f], out[f + 1], out[f + 2]].filter(v => v === v).sort((p, q) => p - q); if (out[f] === out[f] && w.length > 2) s[f] = w[w.length >> 1]; } return s;
}
/** Loudness in dB, and how suddenly it rises: overall, and in the bright part where a pick or a finger is heard. */
function loudness(x) {
  // 23 ms at a time: shorter, and every swing of a bass string would look like a new note
  const n = Math.ceil(x.length / EHOP), H = 512, lo = new Float32Array(n), hi = new Float32Array(n), A = new Float64Array(x.length + 1), B = new Float64Array(x.length + 1); for (let i = 0; i < x.length; i++) { const d = x[i] - 2 * (x[i - 1] || 0) + (x[i - 2] || 0); A[i + 1] = A[i] + x[i] * x[i]; B[i + 1] = B[i] + d * d; } const sum = (Q, c, w) => Math.max(0, Q[Math.min(x.length, c + w)] - Q[Math.max(0, c - w)]);
  for (let f = 0; f < n; f++) { const c = f * EHOP; lo[f] = 10 * Math.log10((sum(A, c, H) + sum(A, c, H >> 1)) / H / 3 + 1e-7); hi[f] = 10 * Math.log10((sum(B, c, H) + sum(B, c, H >> 1)) / H / 3 + 1e-8); }
  const rise = new Float32Array(n), back = 12; for (let f = 1; f < n; f++) { let a = 1e9, b = 1e9; for (let k = 1; k <= back; k++) { const j = Math.max(0, f - k); a = Math.min(a, lo[j]); b = Math.min(b, hi[j]); } rise[f] = lo[f] > -45 ? Math.max(lo[f] - a, (hi[f] - b) * 0.7) : 0; }
  return { lo, rise };
}
/** o: { split: 0..1 how easily a repeated note is told apart, shortest: seconds } → [{ p, a, b, v }] in seconds, with the tuning of the recording in cents. */
function notesFrom(line, loud, sr, o) {
  const F = line.length, at = (f) => (f * HOP + 512) / sr, e = (t) => Math.max(0, Math.min(loud.lo.length - 1, Math.round(t * sr / EHOP))), base = 14 - o.split * 12, hits = [];
  { const r = loud.rise, w = Math.round(0.045 * sr / EHOP), R = Math.round(0.6 * sr / EHOP), usual = []; for (let f = 0; f < r.length; f += 32) { const l = r.slice(Math.max(0, f - R), f + R).sort(); usual.push(l[l.length >> 1]); }      // a steady tremolo is not a row of new notes
    for (let f = 1; f < r.length - 1; f++) { const need = base * (0.55 + Math.min(1.2, usual[f >> 5] / 4)); if (r[f] < need) continue; let top = f, end = f; while (end < r.length && r[end] >= need * 0.6 && end - f < w * 2) { if (r[end] > r[top]) top = end; end++; } let s = f; for (let k = Math.max(0, f - 10); k <= f; k++) if (loud.lo[k] <= loud.lo[s]) s = k; const t = (s * EHOP + 300) / sr; if (!hits.length || t - hits.at(-1) > 0.05) hits.push(t); f = Math.max(end, top + 6); } }
  // a guitar tuned a little flat is still in tune with itself
  let cs = 0, sn = 0; for (const m of line) if (m === m) { cs += Math.cos(2 * Math.PI * m); sn += Math.sin(2 * Math.PI * m); } const off = Math.hypot(cs, sn) > 0.15 * F ? Math.atan2(sn, cs) / (2 * Math.PI) : 0;
  // the cheapest story: stay on a note while the pitch agrees with it, change only when staying costs more
  const LO = 21, S = 90, REST = S, cost = new Float64Array(S + 1), from = new Int16Array(F * (S + 1)), nearHit = new Uint8Array(F); for (const t of hits) { const f = Math.round((t * sr - 512) / HOP); for (let k = f; k < f + 7; k++) if (k >= 0 && k < F) nearHit[k] = 1; } cost.fill(4); cost[REST] = 0;
  for (let f = 0; f < F; f++) { let best = 0; for (let s = 1; s <= S; s++) if (cost[s] < cost[best]) best = s; const jump = cost[best] + (nearHit[f] ? 1.6 : 4), m = line[f] - off, voiced = m === m, quiet = loud.lo[e(at(f))] < -42; for (let s = 0; s <= S; s++) { let c = cost[s], w = s; if (jump < c) { c = jump; w = best; } from[f * (S + 1) + s] = w; cost[s] = c + (s === REST ? (voiced ? (quiet ? 0.4 : 1.1) : quiet ? 0 : 0.25) : voiced ? Math.min(1.6, Math.max(0, Math.abs(m - LO - s) - 0.2) * 1.4) : quiet ? 0.8 : 0.4); } }
  let s = 0; for (let k = 1; k <= S; k++) if (cost[k] < cost[s]) s = k; const path = new Int16Array(F); for (let f = F - 1; f >= 0; f--) { path[f] = s; s = from[f * (S + 1) + s]; }
  const raw = []; for (let f = 0; f < F;) { let g = f; while (g < F && path[g] === path[f]) g++; if (path[f] !== REST) { let seen = 0; for (let k = f; k < g; k++) if (line[k] === line[k]) seen++; if (seen >= 3) raw.push({ p: path[f] + LO, a: at(f), b: at(g) }); } f = g; }
  // a note that slides up into place is one note, not two
  for (let i = 0; i + 1 < raw.length; i++) { const n = raw[i], q = raw[i + 1]; if (n.b - n.a < 0.1 && q.a - n.b < 0.012 && Math.abs(n.p - q.p) <= (n.b - n.a < 0.06 ? 2 : 1) && q.b - q.a > (n.b - n.a) * 1.3 && !hits.some(t => Math.abs(t - q.a) < 0.035)) { q.a = n.a; raw.splice(i--, 1); } }
  const out = []; raw.forEach((n, i) => {
    const near = hits.filter(t => t > n.a - 0.07 && t < n.a + 0.045).sort((p, q) => Math.abs(p - n.a) - Math.abs(q - n.a))[0]; let a = near ?? n.a; if (out.length && a < out.at(-1).a + 0.03) a = n.a; const cuts = [a, ...hits.filter(t => t > a + 0.06 && t < n.b - 0.04)]; if (out.length && out.at(-1).b > a) out.at(-1).b = a;
    cuts.forEach((c, k) => { let b = cuts[k + 1] ?? n.b, top = -99; for (let j = e(c); j <= e(Math.min(b, c + 0.25)); j++) top = Math.max(top, loud.lo[j]); let j = e(b); while (j > e(c + 0.05) && loud.lo[j] < top - 28) j--; b = Math.min(b, j * EHOP / sr + 0.01); out.push({ p: n.p, a: c, b, top }); });
  });
  // two strings ringing together confuse the tracker for a moment: it hears the old note, or one far below, just after the pick. That moment belongs to the new note
  for (let k = 0; k + 1 < out.length; k++) { const n = out[k], q = out[k + 1], d = n.b - n.a, own = (t) => hits.some(h => Math.abs(h - t) < 0.04); if (q.a - n.b < 0.035 && q.b - q.a > (q.p - n.p >= 10 ? d * 0.5 : d) && own(n.a) && !own(q.a) && (d < 0.2 && q.p - n.p >= 10 || d < 0.1 && k && out[k - 1].p === n.p && n.a - out[k - 1].b < 0.035)) { q.a = n.a; q.top = Math.max(q.top, n.top); out.splice(k, 1); k = Math.max(-1, k - 2); } }
  const kept = out.filter(n => n.b - n.a >= o.shortest && n.top > -40), max = Math.max(-99, ...kept.map(n => n.top)); return { notes: kept.map(n => ({ p: n.p, a: n.a, b: n.b, v: +Math.max(0.3, Math.min(1, 0.95 + (n.top - max) / 40)).toFixed(3) })), cents: Math.round(off * 100) };
}
/** How much of the sounding time has a clear pitch: low for chords, drums and whole songs. */
function clearness(line, loud, sr) { let on = 0, ok = 0; line.forEach((m, f) => { if (loud.lo[Math.min(loud.lo.length - 1, Math.round((f * HOP + 512) / EHOP))] > -32) { on++; if (m === m) ok++; } }); return on ? ok / on : 0; }
/** The tempo whose sixteenths the notes fall on, leaning towards everyday speeds. */
function fitTempo(notes) {
  if (notes.length < 6) return 0; const T = notes.map(n => n.a), fit = (bpm) => { const R = (d) => { let c = 0, s = 0; for (const t of T) { const w = 2 * Math.PI * t * bpm / 60 * d; c += Math.cos(w); s += Math.sin(w); } return Math.hypot(c, s) / T.length; }; const o = Math.log2(bpm / 112) / 0.75; return (R(1) * 0.45 + R(2) * 0.6 + R(4) * 0.8 + R(3) * 0.15) * Math.exp(-o * o / 2); };
  let best = 0, top = 0; for (let b = 56; b <= 200; b += 0.1) { const s = fit(b); if (s > top) { top = s; best = b; } } const whole = Math.round(best); return fit(whole) > top * 0.985 ? whole : +best.toFixed(1);
}
