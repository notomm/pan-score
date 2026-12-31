// SPDX-FileCopyrightText: 2026 the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Joins src/, TensorFlow.js and the Basic Pitch model into main.js, because Pan installs a single file per plug-in.   node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const at = (f) => new URL(f, import.meta.url), read = (f) => readFileSync(at(f), 'utf8'), pj = JSON.parse(read('plugin.json')), head = { name: pj.name, version: pj.version, author: pj.author, description: pj.description }, words = { en: JSON.parse(read('src/i18n/en.json')), it: JSON.parse(read('src/i18n/it.json')) };
writeFileSync(at('main.js'), `// SPDX-FileCopyrightText: 2026 the Kitchen Suite contributors\n// SPDX-License-Identifier: GPL-3.0-or-later AND Apache-2.0\n// @pan-plugin ${JSON.stringify(head)}\n// Built from src/ and vendor/ by build.mjs: edit those files, not this one. Licenses of TensorFlow.js and Basic Pitch: THIRD_PARTY.md.\n`
  + `const WORDS = ${JSON.stringify(words)};\n${read('src/main.js').replace(/^\/\/ SPDX.*\n/gm, '')}\nconst MODEL = ${JSON.stringify(JSON.parse(read('vendor/model.json')))};\nconst WEIGHTS = '${readFileSync(at('vendor/weights.bin')).toString('base64')}';\nfunction tensorFlow() {\n${read('vendor/tf.min.js')}\nreturn TF;\n}\n`);
