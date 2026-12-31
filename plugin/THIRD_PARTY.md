# Third-party parts of Score

| Part | What for | License | Where |
|---|---|---|---|
| [alphaTab](https://alphatab.net) 1.10.0, © Daniel Kuschny and Contributors | Draws scores and tabs | MPL-2.0, `vendor/alphaTab-LICENSE.txt`. Source: https://github.com/CoderLine/alphaTab | `vendor/alphaTab.core.min.mjs`, inside `main.js` |
| Bravura, © Steinberg Media Technologies GmbH | Music symbols | SIL Open Font License 1.1, `vendor/Bravura-OFL.txt` | `vendor/Bravura.woff2`, inside `main.js` |
| Outlines of the music symbols, taken from Bravura by `tools/outlines.py` | Music symbols in PDF files | SIL Open Font License 1.1, `vendor/Bravura-OFL.txt` | `vendor/music-outlines.json`, inside `main.js` |

alphaTab is used as published. `build.mjs` only wraps it in a function and turns its export line into a return.
Scores drawn by alphaTab carry its logo, which must stay visible: https://alphatab.net/docs/attribution
