// SPDX-FileCopyrightText: 2026 the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Joins src/, alphaTab and its music font into main.js, because Pan installs a single file per plug-in.   node build.mjs
// alphaTab is wrapped in a function, so it only starts when the Score tab is opened. Its own text is not changed, apart from the export line.
import { readFileSync, writeFileSync } from 'node:fs';
const at = (f) => new URL(f, import.meta.url), read = (f) => readFileSync(at(f), 'utf8'), pj = JSON.parse(read('plugin.json')), strip = (s) => s.replace(/^\/\/ SPDX.*\n/gm, '');
const head = { name: pj.name, version: pj.version, author: pj.author, description: pj.description };
const lib = read('vendor/alphaTab.core.min.mjs'), i = lib.lastIndexOf('export{'), names = lib.slice(i + 7, lib.lastIndexOf('}')).split(',').map(x => x.split(' as ')).map(([a, b]) => `${(b || a).trim()}:${a.trim()}`); if (i < 0) throw new Error('alphaTab has no export line');
const src = ['model', 'fingering', 'engrave', 'edit', 'files', 'pdf', 'listen', 'ui/css', 'ui/review', 'ui/view', 'main'].map(f => strip(read(`src/${f}.js`))).join('\n');
writeFileSync(at('main.js'), `// SPDX-FileCopyrightText: 2026 the Kitchen Suite contributors\n// SPDX-License-Identifier: GPL-3.0-or-later AND MPL-2.0 AND OFL-1.1\n// @pan-plugin ${JSON.stringify(head)}\n// Built from src/ and vendor/ by build.mjs: edit those files, not this one. Licenses of alphaTab and Bravura: THIRD_PARTY.md.\n`
  + `const WORDS = ${JSON.stringify({ en: JSON.parse(read('src/i18n/en.json')), it: JSON.parse(read('src/i18n/it.json')) })};\n${src}\nconst OUTLINES = ${read('vendor/music-outlines.json').trim()};\nconst BRAVURA = '${readFileSync(at('vendor/Bravura.woff2')).toString('base64')}';\nfunction alphaTabLibrary() {\n${lib.slice(0, i)}\nreturn {${names.join(',')}};\n}\n`);
