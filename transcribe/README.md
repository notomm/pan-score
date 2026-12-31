# Score Chords (AI) for Pan

An optional add-on for [Score](https://github.com/notomm/kitchen-plugin-pan-score). It finds **chords**, and several notes at once, in a recording of one instrument.

**It uses AI:** a small model called Basic Pitch, by Spotify. It is inside the plug-in and runs on your computer. Nothing is sent anywhere, nothing is downloaded, and it never starts by itself. Score works without it.

**Install:** Score first (0.9 or later), then Preferences ▸ Plug-ins ▸ *Install plug-in folder…*, choose this folder, switch it on and reload Pan.

**Use:** in Score, **Files ▸ Turn a recording into notes…**, then set **Listen for** to **Chords (AI)**. The other controls work as before, and you still check the notes before adding them.

## What to expect

- Best with one instrument: a guitar, a piano. For a full song, separate the instrument first with Pan's Stem splitter.
- It finds most notes of a chord. Sometimes it misses one, or adds an octave that is only an overtone.
- It never hears words or drums.
- For a bass line or a single melody, *One note at a time* is usually cleaner.
- It uses the graphics card when it can, and works without one, more slowly.

## Changing things

Edit `src/`, then `node build.mjs` writes `main.js`. `tools/tf.js` says how `vendor/tf.min.js` was made.
`python test/smoke.py <kitchen-suite folder> <pan-score/main.js>` checks it inside a real Pan (needs Playwright and numpy).
Score reads add-ons from `window.panScoreReaders`: `{ id, name, about, ai, listen(samples, sampleRate, progress), toNotes(heard, { split, shortest }) }`.
