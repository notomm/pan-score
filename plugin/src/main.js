// SPDX-FileCopyrightText: 2026 the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Registers the tab. Pan has no workspace API, so it is a Mixer workspace with our page over it: without the plug-in, the project opens in the Mixer.
export async function activate(pan) {
  T = window.kitchenI18n?.strings ? window.kitchenI18n.strings(WORDS) : (k, v = {}) => (WORDS.en[k] || k).replace(/\{(\w+)\}/g, (m, n) => v[n] ?? m);
  const J = '/static/js/', [proj, layout, ui, mixer, shared, inst, codec] = await Promise.all(['project', 'layout', 'ui', 'mixer', 'audio/shared', 'audio/instruments', 'audio/codec'].map(f => import(`${J}${f}.js`)));
  if (![proj.checkpoint, proj.markDirty, layout.renderTabs, layout.currentWs, mixer.togglePlay, mixer.addMidiTrack, inst.cloneInstrument, shared.dsp, codec.decodeAudio, codec.slice].every(f => typeof f === 'function') || !Array.isArray(layout.BUILTIN)) throw new Error(T('changed')); M = { proj, layout, ui, mixer, shared, inst, codec };
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); layout.BUILTIN.push({ id: 'score', name: T('name'), editor: 'mix', desc: T('tabDesc') });
  (ui.SET.layouts ||= {}).score ||= { L: { w: 260, groups: [], }, R: { w: 340, groups: [] }, B: { h: 190, groups: [] }, C: { groups: [] }, F: [], hide: {} };      // the whole width for the sheet (only in memory, until the user moves a panel)
  const V = new View(), shown = () => document.body.classList.contains('score-tab');
  const place = () => { const on = layout.currentWs() === 'score'; if (on !== shown()) document.body.classList.toggle('score-tab', on); if (on) { document.querySelector('#status').textContent = T('status'); V.draw(); } };
  new MutationObserver(place).observe(document.querySelector('#wsTabs'), { childList: true }); setInterval(() => { if (shown()) V.draw(); }, 150); const loop = () => { if (shown()) V.frame(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  // The Mixer is still the active editor underneath: only Space, undo and the program's own shortcuts get through
  addEventListener('keydown', (e) => { if (!shown() || document.querySelector('.modal.open') || e.target.matches?.('input:not([type=range]):not([type=checkbox]), textarea, select')) return; const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey; if (/^f\d+$/.test(k) || k === 'escape' || (ctrl && (/^[1-9,sozyek]$/.test(k) || (k === 'n' && !e.shiftKey)))) return; if (e.code === 'Space' && !ctrl) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) mixer.togglePlay(); return; } if (k === 'tab') return; e.stopImmediatePropagation(); if (ctrl || (e.target.matches?.('input[type=range]') && /^arrow/.test(k)) || (k === 'enter' && e.target.matches?.('button'))) return; if (V.edit.key(e, k)) e.preventDefault(); }, true);
  if (layout.currentWs()) layout.renderTabs(layout.currentWs(), false); window.panScore = V;      // for tests
}
