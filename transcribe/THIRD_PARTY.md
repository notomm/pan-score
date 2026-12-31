# Third-party parts of Score Chords

| Part | What for | License | Where |
|---|---|---|---|
| [Basic Pitch](https://github.com/spotify/basic-pitch-ts) 1.0.1, © 2022 Spotify AB | The model, and the method that turns its output into notes (written again in `src/main.js`, with changes) | Apache License 2.0, `vendor/Apache-2.0.txt` | `vendor/model.json`, `vendor/weights.bin`, inside `main.js` |
| [TensorFlow.js](https://www.tensorflow.org/js) 4.22.0, © Google LLC and contributors | Runs the model | Apache License 2.0, `vendor/Apache-2.0.txt` | `vendor/tf.min.js` (only the parts the model needs, see `tools/tf.js`), inside `main.js` |

The bundle also holds `long`, a small library that TensorFlow.js depends on (Apache-2.0, © Daniel Wirtz and contributors).
