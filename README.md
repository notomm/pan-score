<div align="center">

<img src="docs/img/icon.png" width="104" alt="Pan">

# Score

**Guitar tab, bass tab and piano score, inside Pan.**<br>
Write on the page, open Guitar Pro files, print PDFs, and turn recordings into notes.

[![License: GPL v3](https://img.shields.io/badge/license-GPL--3.0--or--later-5cbf60?style=flat-square)](LICENSE)
![Version](https://img.shields.io/badge/version-0.9.1-5cbf60?style=flat-square)
![For Pan](https://img.shields.io/badge/for-Pan%201.0.0--beta.5%20or%20newer-555?style=flat-square)
![Languages](https://img.shields.io/badge/languages-English%20·%20Italiano-555?style=flat-square)

<a href="docs/Score%20Manual.pdf"><img src="https://img.shields.io/badge/Read-the%20manual-5cbf60?style=for-the-badge" alt="Read the manual"></a>
&nbsp;
<a href="https://github.com/notomm/kitchen-suite"><img src="https://img.shields.io/badge/Get-Kitchen%20Suite-333?style=for-the-badge" alt="Get Kitchen Suite"></a>

<br>

<img src="docs/img/preview.webp" alt="Score: typing a guitar tab, and turning a recording into notes">

</div>

## Video

https://github.com/user-attachments/assets/dcae7a6b-858b-4c47-8518-445b8cb407b1


<br>

> [!NOTE]
> An official plug-in for **Pan**, part of [Kitchen Suite](https://github.com/notomm/kitchen-suite): free, open tools for making
> games. The suite is in open beta, so expect rough edges and please [tell us what breaks](https://github.com/notomm/pan-score/issues).

## What it does

It shows Pan's MIDI tracks as a score and follows every change you make in the MIDI and Mixer workspaces, undo included.

| Piano score | From a recording to notes |
|---|---|
| <img src="docs/img/piano.jpg" alt="A piano part on two staves"> | <img src="docs/img/review.jpg" alt="Notes found in a recording, over its sound"> |

- **The view is chosen for you** from the track's name and range. Change it with *Guitar tab*, *Bass tab* and *Piano score*; each track remembers its own.
- **Tab** picks strings and frets that are comfortable to play, in the tuning you choose. Untick *Notation* for tab alone, with its rhythm.
- **Key** is found from the notes, or choose it yourself.
- **Shortest note** decides how finely the rhythm is written. Triplets are recognised. This changes the page only, not the MIDI.
- **Capo** moves the frets, not the notes you hear.

## Writing

Click the page, then type. Every change goes into the MIDI, and Pan's undo takes it back.

| Keys | On a tab | On the staff |
|---|---|---|
| `0`-`9` | Fret, up to 24: type two digits quickly | |
| `A`-`G`, `Shift` + letter | | Note, or one more note in the chord |
| `Enter` or double-click | | Note at the cursor |
| `←` `→` | Previous, next | Previous, next |
| `↑` `↓` | String | Semitone; with `Shift`, an octave |
| `Shift+↑` `Shift+↓` | Semitone | |
| `Alt+↑` `Alt+↓` | Same note on another string | Same note on another string |
| `+` `-` `.` `/` | Longer, shorter, dotted, triplet | The same |
| `Del` | Delete the note | The same |
| `Space` | Play or stop | The same |

- The length buttons set the next note, and change the whole chord under the cursor.
- Letters follow the key: with one sharp, `F` writes F sharp.
- In a looped part, a note you write appears in every repeat.
- Writing after the end of a part makes it longer, or starts a new one.

## Files

Use **Files** at the right of the toolbar, or drop a Guitar Pro file on the page.

| | Import | Save |
|---|---|---|
| `.gp` (Guitar Pro 7 and 8) | Yes | Yes |
| `.gp5` | Yes | Yes |
| `.gpx` (Guitar Pro 6) | Yes | No |
| `.gp3`, `.gp4` | Yes | No |
| PDF | No | Yes, A4 or Letter |

- **Import** makes one MIDI track for each track you tick, with its strings, tuning and capo. Repeats are written out. One undo takes it all back.
- Only the notes come in: bends, slides, vibrato and other techniques are left out. Pan has one tempo and one number of beats per bar, so changes along the song are not kept. The import window tells you when this happens.
- **Save as Guitar Pro** writes the rhythm you see on the page, not the exact timing of the MIDI. A `.gp5` file only knows strings, so a piano becomes two tracks, one for each hand.
- **PDF** is made of vectors, so it prints sharp at any size. Each track starts on a new page.
- Drums are imported as a drum track. They are not saved yet.

## From a recording to notes

**Files ▸ Turn a recording into notes…** takes a sound file (WAV, MP3 and others) or an audio clip that is already in the project. You can also drop a sound file on the page.

It works with **one note at a time**: a bass line, a riff, a melody, a voice. Chords and whole songs come out wrong, and a window warns you when the sound looks like that. It is plain signal processing that runs on your computer, with no AI and nothing to download.

For chords there is a separate, optional plug-in, **[Score Chords (AI)](plugin/transcribe)**. When it is installed, **Listen for** appears in the window and offers both.

Before anything is added you see the notes over the recording:

- **Both**, **Recording** and **Notes** let you compare by ear. Space plays both.
- Drag a note up or down, or choose one with `←` `→` and move it with `↑` `↓` (with `Shift`, an octave). `Del` removes it.
- **Repeated notes** decides how easily the same note played again counts as a new one. Changing it, or **Shortest**, finds the notes again, so do it before fixing notes by hand.
- **Timing** keeps what you played, or moves the notes to a grid.
- **Tempo** is worked out from the notes when the project is empty. The vertical lines should fall on the beats; if they don't, try ÷2 or ×2. In a project that already has something in it, the project's tempo is used.

Singing is harder than an instrument: slides between notes can become extra notes. Strings left ringing into each other can too.

## Good to know

- Drum tracks are not shown yet.
- Pan has one tempo and one number of beats per bar for the whole project, so the score does too.
- Notes that an instrument can't play are left out of its tab, with a message. They stay in the MIDI.
- Without the plug-in, projects open as usual in the Mixer.
- Scores are drawn by alphaTab, which shows its small logo on longer pieces. Its authors ask that it stays visible.

## Install

1. In Pan, open **Preferences ▸ Plug-ins ▸ Official plug-ins** and choose **Refresh**.
2. Install it, switch it on and reload Pan.

By hand: download `pan-score.zip` from [Releases](../../releases) and choose it with *Install plug-in…*. **Score Chords (AI)** is the separate `pan-score-transcribe.zip`.

**Manual:** [English](docs/Score%20Manual.pdf) · [Italiano](docs/Score%20Manuale.pdf)

## Changing things

The code is in [`plugin/`](plugin): run the commands from there. The manual is in [`docs/`](docs).

The optional add-on is in [`transcribe/`](plugin/transcribe).

Edit `src/`, then `node build.mjs` writes `main.js` (Pan installs a single file per plug-in; alphaTab and its font are inside it). `tools/outlines.py` makes the music symbols for the PDF again, if alphaTab or the font change.
`python test/smoke.py <kitchen-suite folder>` checks it inside a real Pan (needs Playwright). `python ../docs/print.py` prints the manuals, `python tools/release.py` makes the zip for a release.
It uses some of Pan's own modules (`project`, `layout`, `ui`, `mixer`), which are not part of the documented plug-in API.
