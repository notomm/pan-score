// SPDX-FileCopyrightText: 2026 the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later AND Apache-2.0
// Gives Score's "Turn a recording into notes" a second way to listen, for chords. The model and how its output becomes notes come from Basic Pitch,
// Copyright 2022 Spotify AB, Apache License 2.0 (https://github.com/spotify/basic-pitch-ts); the code here is a new, shorter version of it.
const RATE = 22050, HOP = 256, WIN = 43844, STEP = WIN - 30 * HOP, LEAD = 15 * HOP, KEYS = 88, LOW = 21, OVER = new Set([12, 19, 24, 28, 31]); let tf = null, model = null;
const bytes = (b64) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
/** Started only when it is first used. Without a graphics card it still works, more slowly. */
async function start() {
  if (model) return model; tf ||= tensorFlow(); let ok = false; try { ok = await tf.setBackend('webgl'); } catch { } if (!ok) await tf.setBackend('cpu'); await tf.ready();
  const m = MODEL, load = () => tf.loadGraphModel({ load: async () => ({ modelTopology: m.modelTopology, weightSpecs: m.weightsManifest[0].weights, weightData: bytes(WEIGHTS).buffer, format: m.format, generatedBy: m.generatedBy, convertedBy: m.convertedBy }) }); return model = await load();
}
/** x: one channel. Returns how likely each piano key is to sound (frames) and to start (onsets), 86 times a second. */
async function listen(x, sr, progress) {
  await start(); const o = new OfflineAudioContext(1, Math.max(1, Math.ceil(x.length * RATE / sr)), RATE), b = o.createBuffer(1, x.length, sr), s = o.createBufferSource(); b.copyToChannel(x, 0); s.buffer = b; s.connect(o.destination); s.start(); const y = (await o.startRendering()).getChannelData(0);
  const T = Math.ceil(y.length / HOP) + 1, frames = new Float32Array(T * KEYS), onsets = new Float32Array(T * KEYS), parts = Math.max(1, Math.ceil(y.length / STEP)), one = async (w) => {
    const d = new Float32Array(WIN), from = w * STEP - LEAD; for (let i = Math.max(0, -from); i < WIN && from + i < y.length; i++) d[i] = y[from + i]; const t = tf.tensor(d, [1, WIN, 1]), r = model.execute(t, ['Identity_1', 'Identity_2']), [f, n] = await Promise.all(r.map(q => q.data())); t.dispose(); r.forEach(q => q.dispose());
    // windows overlap; the worst 15 frames at each edge are left out
    for (let j = 15; j < 172 - 15; j++) { const at = Math.round((from + j * HOP) / HOP); if (at < 0 || at >= T) continue; for (let k = 0; k < KEYS; k++) { frames[at * KEYS + k] = f[j * KEYS + k]; onsets[at * KEYS + k] = n[j * KEYS + k]; } }
  };
  try { for (let w = 0; w < parts; w++) { progress?.(w / parts); await one(w); if (w % 4 === 3) await new Promise(r => setTimeout(r)); } } catch (e) { if (tf.getBackend() !== 'webgl') throw e; console.warn('pan-score-transcribe: the graphics card failed, going on without it', e); model = null; await tf.setBackend('cpu'); await start(); for (let w = 0; w < parts; w++) { progress?.(w / parts); await one(w); await new Promise(r => setTimeout(r)); } }
  return { frames, onsets, T };
}
/** o: { split: 0..1 how easily a new note is heard, shortest: seconds } → [{ p, a, b, v }] in seconds */
function toNotes({ frames, onsets, T }, o) {
  const on = Float32Array.from(onsets), start = 0.9 - o.split * 0.56, hold = 0.3, short = Math.max(3, Math.round(o.shortest * RATE / HOP)), patience = 11, out = []; let a = 0, b = 0; const diff = new Float32Array(T * KEYS);
  for (let i = 2 * KEYS; i < T * KEYS; i++) { diff[i] = Math.max(0, Math.min(frames[i] - frames[i - KEYS], frames[i] - frames[i - 2 * KEYS])); b = Math.max(b, diff[i]); } for (const v of onsets) a = Math.max(a, v); if (b) for (let i = 0; i < on.length; i++) on[i] = Math.max(on[i], diff[i] * a / b);      // a sudden rise counts as a start too
  const left = Float32Array.from(frames), wipe = (t, k) => { const i = t * KEYS + k; left[i] = 0; if (k < KEYS - 1) left[i + 1] = 0; if (k) left[i - 1] = 0; }, mean = (s, e, k) => { let q = 0; for (let t = s; t < e; t++) q += frames[t * KEYS + k]; return q / (e - s); }, put = (s, e, k) => out.push({ p: LOW + k, a: s * HOP / RATE, b: e * HOP / RATE, v: mean(s, e, k) });
  for (let s = T - 2; s >= 0; s--) for (let k = KEYS - 1; k >= 0; k--) { const i = s * KEYS + k, v = on[i]; if (v <= start || v <= (on[i - KEYS] ?? -1) || v <= (on[i + KEYS] ?? -1)) continue; let e = s + 1, q = 0; while (e < T - 1 && q < patience) { q = left[e * KEYS + k] < hold ? q + 1 : 0; e++; } e -= q; if (e - s <= short) continue; for (let t = s; t < e; t++) wipe(t, k); put(s, e, k); }
  // what still sounds and had no clear start, loudest first
  const rest = []; for (let i = 0; i < left.length; i++) if (left[i] > hold) rest.push(i); const was = Float32Array.from(left); rest.sort((p, q) => was[q] - was[p]);
  for (const i of rest) { if (left[i] <= hold) continue; const m = Math.floor(i / KEYS), k = i % KEYS; left[i] = 0; let e = m + 1, q = 0; while (e < T - 1 && q < patience) { q = left[e * KEYS + k] < hold ? q + 1 : 0; wipe(e, k); e++; } e -= 1 + q; let s = m - 1; q = 0; while (s > 0 && q < patience) { q = left[s * KEYS + k] < hold ? q + 1 : 0; wipe(s, k); s--; } s += 1 + q; if (e - s > short) put(Math.max(0, s), e, k); }
  // a string also sounds its overtones, faintly: an octave, a twelfth, two octaves above. They are not notes someone played
  const struck = (n) => { const f = Math.round(n.a * RATE / HOP); let v = 0; for (let t = f - 2; t <= f + 2; t++) v = Math.max(v, onsets[t * KEYS + n.p - LOW] || 0); return v; }, real = out.filter(n => !out.some(q => OVER.has(n.p - q.p) && q.a < n.a + 0.04 && q.b > n.a + 0.03 && n.v < q.v * 0.9 && struck(n) < 0.6));
  const top = Math.max(0.01, ...real.map(n => n.v)); return real.map(n => ({ ...n, v: +Math.min(1, 0.35 + n.v / top * 0.6).toFixed(3) })).sort((p, q) => p.a - q.a || p.p - q.p);
}
export async function activate() {
  const T = window.kitchenI18n?.strings ? window.kitchenI18n.strings(WORDS) : (k) => WORDS.en[k] || k; if (typeof OfflineAudioContext !== 'function') throw new Error(T('changed'));
  // Score looks here each time its review window opens, so it does not matter which plug-in loads first
  const list = window.panScoreReaders ||= [], me = { id: 'basic-pitch', ai: true, name: T('name'), about: T('about'), listen, toNotes, get where() { return tf?.getBackend(); } }, i = list.findIndex(r => r.id === me.id); if (i < 0) list.push(me); else list[i] = me;
}
