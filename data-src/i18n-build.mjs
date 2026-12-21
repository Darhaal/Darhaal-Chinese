// Builds src/i18n/<lang>.json from data-src/i18n-keys.tsv (id, ru, en) and
// data-src/i18n/<lang>.tsv (id, translation). Keys are the English strings.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const keys = new Map();
for (const line of readFileSync(new URL('data-src/i18n-keys.tsv', root), 'utf8').split('\n')) {
  if (!line.trim()) continue;
  const [id, , en] = line.replace(/\r$/, '').split('\t');
  keys.set(id, en);
}
const SKIP = new Set(['100', '313']); // not UI strings: a language code and a doc-comment example
// Word order for "<element> <animal>" zodiac sign names.
const SIGN = { uk: '{1} ({0})', es: '{1} de {0}', fr: '{1} de {0}', pt: '{1} de {0}', id: '{1} {0}', ja: '{0}の{1}', ko: '{0}의 {1}', th: '{1}{0}' };

for (const file of readdirSync(new URL('data-src/i18n/', root))) {
  if (!file.endsWith('.tsv')) continue;
  const lang = file.slice(0, -4);
  const out = {};
  let n = 0;
  const missing = [];
  const rows = new Map();
  for (const line of readFileSync(new URL('data-src/i18n/' + file, root), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const tab = line.indexOf('\t');
    rows.set(line.slice(0, tab), line.slice(tab + 1).replace(/\r$/, ''));
  }
  for (const [id, en] of keys) {
    if (SKIP.has(id)) continue;
    let tr = rows.get(id);
    if (tr === undefined || !tr.trim()) { missing.push(id); continue; }
    // keep the English key's edge spaces: callers concatenate these strings
    tr = (en.match(/^\s*/)[0]) + tr.trim() + (en.match(/\s*$/)[0]);
    for (const ph of en.match(/\{\d\}/g) || []) if (!tr.includes(ph)) missing.push(id + ' (no ' + ph + ')');
    out[en] = tr;
    n++;
  }
  if (SIGN[lang]) out['{0} {1}'] = SIGN[lang];
  writeFileSync(new URL('src/i18n/' + lang + '.json', root), JSON.stringify(out, null, 0) + '\n');
  console.log(lang, n, 'strings', missing.length ? 'MISSING ' + missing.join(', ') : 'ok');
}
