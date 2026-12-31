// SPDX-FileCopyrightText: 2026 the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Which string and fret for every note. Every playable shape of each chord is scored, and the cheapest way through the whole song wins (short moves, small stretches, low positions).
const TUNINGS = {
  tab: [['std', [64, 59, 55, 50, 45, 40]], ['dropd', [64, 59, 55, 50, 45, 38]], ['half', [63, 58, 54, 49, 44, 39]], ['full', [62, 57, 53, 48, 43, 38]], ['dropc', [62, 57, 53, 48, 43, 36]], ['dadgad', [62, 57, 55, 50, 45, 38]], ['openg', [62, 59, 55, 50, 43, 38]], ['seven', [64, 59, 55, 50, 45, 40, 35]]],
  bass: [['std', [43, 38, 33, 28]], ['dropd', [43, 38, 33, 26]], ['half', [42, 37, 32, 27]], ['five', [43, 38, 33, 28, 23]], ['six', [48, 43, 38, 33, 28, 23]]],
}; let FRETS = 24;
function shapes(chord, open) {
  const notes = [...chord].sort((a, b) => b.p - a.p), out = [], n = open.length; let left = [];
  const place = (i, used, got) => { if (out.length > 400) return; if (i === notes.length) { const f = got.filter(g => g[2] > 0).map(g => g[2]), lo = f.length ? Math.min(...f) : 0, hi = f.length ? Math.max(...f) : 0; if (hi - lo > 5) return; const wish = got.reduce((s, g) => s + (g[0].n.gs === undefined || g[0].n.gs === g[1] ? 0 : 1), 0), order = got.slice(1).reduce((s, g, k) => s + (g[1] < got[k][1] ? 1 : 0), 0); out.push({ got, lo, hi, cost: Math.max(0, hi - lo - 3) * 3 + (hi - lo) * 0.5 + lo * 0.12 + (hi > 12 ? (hi - 12) * 0.25 : 0) + wish * 50 + order * 2 }); return; } for (let s = 0; s < n; s++) { const f = notes[i].p - open[s]; if (!(used >> s & 1) && f >= 0 && f <= FRETS) place(i + 1, used | 1 << s, [...got, [notes[i], s, f]]); } };
  // every string already chosen, by the player or by a Guitar Pro file: that is the shape, however wide
  const own = notes.map(x => [x, x.n.gs, x.p - open[x.n.gs]]); if (own.every(g => g[2] >= 0 && g[2] <= 36) && new Set(own.map(g => g[1])).size === own.length) { const f = own.map(g => g[2]).filter(Boolean); return { list: [{ got: own, lo: f.length ? Math.min(...f) : 0, hi: f.length ? Math.max(...f) : 0, cost: 0 }], left }; }
  place(0, 0, []); while (!out.length && notes.length) { let k = notes.findIndex(x => !open.some(o => x.p >= o && x.p - o <= FRETS)); if (k < 0) k = notes.length > 2 ? notes.length >> 1 : notes.length - 1; left.push(...notes.splice(k, 1)); if (notes.length) place(0, 0, []); }
  out.sort((a, b) => a.cost - b.cost); return { list: out.slice(0, 24), left };
}
/** chords: arrays of notes in order. Returns the fingers as Map(note → [string, fret], string 0 = highest) and how many notes cannot be played on this instrument. */
function finger(chords, open) {
  const res = new Map(); let missed = 0, prev = null; const rows = []; for (const c of chords) { const { list, left } = shapes(c, open); missed += left.length; if (!list.length) continue;
    const row = list.map(s => { if (!prev) return { s, cost: s.cost, from: null, hand: s.lo || 1 }; let best = null; for (const p of prev) { const hand = s.lo || p.hand, move = s.lo && !(s.lo >= p.hand && s.hi <= p.hand + 3) ? Math.min(Math.abs(s.lo - p.hand), Math.max(0, Math.abs(s.hi - 3 - p.hand))) : 0, cost = p.cost + s.cost + move * 0.9; if (!best || cost < best.cost) best = { s, cost, from: p, hand: move ? (s.hi - 3 > p.hand ? Math.max(1, s.hi - 3) : s.lo) : p.hand }; } return best; }); rows.push(row); prev = row; }
  let q = prev?.reduce((a, b) => b.cost < a.cost ? b : a); while (q) { for (const [x, s, f] of q.s.got) res.set(x, [s, f]); q = q.from; } return { fingers: res, missed };
}
