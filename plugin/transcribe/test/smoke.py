# SPDX-FileCopyrightText: 2026 the Kitchen Suite contributors
# SPDX-License-Identifier: GPL-3.0-or-later
"""Runs Score Chords with Score inside a real Pan (needs Playwright with Chromium and numpy).   python smoke.py <kitchen-suite folder> <pan-score's main.js> [screenshot name]"""
import json, os, shutil, subprocess, sys, tempfile, time, urllib.request, wave
from pathlib import Path
import numpy as np
from playwright.sync_api import sync_playwright
suite, score, here = Path(sys.argv[1]).resolve(), Path(sys.argv[2]), Path(__file__).resolve().parent.parent; shot = sys.argv[3] if len(sys.argv) > 3 else None; port, bad = 8798, []
def check(n, ok, info=""): print("PASS" if ok else "FAIL", n, info, flush=True); bad.extend([] if ok else [n])
def pan(ids):
    data = Path(tempfile.mkdtemp()); (data / "plugins").mkdir(); shutil.copy(here / "main.js", data / "plugins/pan-score-transcribe.js"); shutil.copy(score, data / "plugins/pan-score.js"); (data / "settings.json").write_text(json.dumps({"plugins_enabled": ids, "show_start": False, "tour_done": True}))
    p = subprocess.Popen([sys.executable, "pan.py", "serve", "--no-browser", "--port", str(port)], cwd=suite / "apps/pan", env={**os.environ, "PAN_DATA": str(data), "PAN_KITCHEN_UI": str(suite / "packages/suite-core/ui")}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(100):
        try: urllib.request.urlopen(f"http://127.0.0.1:{port}/", timeout=1); return p
        except OSError: time.sleep(0.1)
SR = 44100; chords = [(0, 2, (40, 47, 52, 55, 59, 64)), (2, 2, (43, 47, 50, 55, 59, 67)), (4, 2, (48, 52, 55, 60, 64)), (6, 2, (50, 57, 62, 66))]; bpm = 100; truth = sorted((t, p) for t, _, ps in chords for p in ps)
def sound(f):      # plucked strings made by calculation (Karplus-Strong): harder for the model than a real guitar
    rng = np.random.default_rng(2); x = np.zeros(int((8 * 60 / bpm + 1) * SR))
    for t, d, ps in chords:
        for p in ps:
            n, L = int(d * 60 / bpm * SR), SR / (440 * 2 ** ((p - 69) / 12)); k = int(L); buf = rng.uniform(-1, 1, k); buf = np.convolve(np.r_[buf, buf], np.ones(6) / 6, "same")[:k]; y = np.empty(n)
            for i in range(0, n, k): m = min(k, n - i); y[i:i + m] = buf[:m]; buf = 0.996 * (0.5 * buf + 0.5 * np.roll(buf, 1))
            y = np.interp(np.arange(n) * k / L, np.arange(n), y) if k != L else y; a = int((0.25 + t * 60 / bpm) * SR); x[a:a + n] += y * np.minimum(1, (n - np.arange(n)) / 600)
    x = (x / np.abs(x).max() * 28000).astype("<i2")
    with wave.open(str(f), "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(x.tobytes())
wav = Path(tempfile.mkdtemp()) / "Four chords.wav"; sound(wav)
def run(ids, gpu=True):
    srv = pan(ids)
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"]); pg = br.new_page(viewport={"width": 1440, "height": 860}); errs = []; gpu or pg.add_init_script("for (const C of [HTMLCanvasElement, OffscreenCanvas]) { const f = C.prototype.getContext; C.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : f.call(this, k, ...a); }; }"); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None); ev = lambda s, a=None: pg.evaluate(s, a)
            pg.goto(f"http://127.0.0.1:{port}/"); pg.wait_for_selector("#wsTabs [data-wsid=mix]", timeout=9000); time.sleep(1)
            def until(js, sec):
                t = time.time()
                while time.time() - t < sec:
                    if ev(js): return True
                    time.sleep(.05)
                return False
            if "pan-score" not in ids: check("without Score nothing breaks", not errs and not pg.locator("[data-wsid=score]").count(), str(errs)); return
            ev("import('/static/js/project.js').then(p => { p.newProject('mix', 'New'); window.PRJ = p; })"); time.sleep(.3); ev("document.querySelector('[data-wsid=score]').click()"); time.sleep(.4)
            with pg.expect_file_chooser() as c: pg.locator("[data-listen]").click()
            c.value.set_files(str(wav)); until("!!document.querySelector('.sc-rev [data-add]')?.textContent", 60)
            if gpu: check("nothing of the AI starts by itself", ev("panScoreReaders[0].where === undefined && panScore.rev.how === 'one'") and "Try" in pg.locator(".sc-hint b").inner_text()); check("it says that it uses AI", "AI" in pg.locator("[data-r=how]").inner_text())
            t = time.time(); pg.locator("[data-r=how]").select_option("basic-pitch"); ok = until("panScore.rev?.how === 'basic-pitch' && !!panScore.rev.reads['basic-pitch'] && !document.querySelector('#busyModal.open')", 200); time.sleep(.2); took = time.time() - t; where = ev("panScoreReaders[0].where"); check(f"chords are heard ({where})", ok and where == ("webgl" if gpu else "cpu"), f"{took:.1f} s for 5.8 s of sound, " + pg.locator(".sc-rev [data-count]").inner_text())
            pg.locator("[data-r=grid]").select_option("8"); shot and gpu and pg.screenshot(path=f"{shot}-review.png"); tempo = ev("panScore.rev.bpm"); n1 = ev("panScore.rev.notes.length"); ev("(() => { const i = document.querySelector('[data-r=split]'); i.value = 0.9; i.dispatchEvent(new Event('input', { bubbles: true })); })()"); n2 = ev("panScore.rev.notes.length"); ev("(() => { const i = document.querySelector('[data-r=split]'); i.value = 0.5; i.dispatchEvent(new Event('input', { bubbles: true })); const b = document.querySelector('[data-r=bpm]'); b.value = 100; b.dispatchEvent(new Event('input', { bubbles: true })); })()")
            if gpu: check("the sliders work without listening again", n2 >= n1 == ev("panScore.rev.notes.length"), f"{n1} {n2}")
            pg.locator(".sc-rev [data-add]").click(); time.sleep(.7); got = ev("panScore.src.track.clips.flatMap(c => PRJ.P.doc.midis[c.midi].notes.map(n => [n.t, n.p]))"); hit = len(set(map(tuple, got)) & set(truth)); check("the notes of the chords reach the page", hit >= .7 * len(truth) and hit >= .7 * len(got), f"{hit} of {len(truth)} right, {len(got) - hit} extra, missed {sorted(set(truth) - set(map(tuple, got)))}, extra {sorted(set(map(tuple, got)) - set(truth))}, tempo heard {tempo}"); shot and gpu and pg.screenshot(path=f"{shot}-page.png"); check("no errors on the page", not errs, str(errs[:3])); br.close()
    finally: srv.terminate(); srv.wait()
run(["pan-score", "pan-score-transcribe"]); run(["pan-score-transcribe", "pan-score"], gpu=False); run(["pan-score-transcribe"]); sys.exit(len(bad) > 0)
