// Collects every English UI string (and short content labels) that the
// other interface languages translate. Writes data-src/i18n-keys.tsv: id \t ru \t en.
// Run: node data-src/i18n-extract.mjs  — then fill src/i18n/<lang>.json.
import fs from 'fs';
import path from 'path';
const root = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..', 'src');
const files = [];
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(f)) files.push(p); } };
walk(root);
const keys = new Map();
const add = (ru, en) => { en = en.replace(/\\'/g, "'"); ru = ru.replace(/\\'/g, "'"); if (en && /[A-Za-z]/.test(en) && !keys.has(en)) keys.set(en, ru); };
const str = String.raw`(['"])((?:\\.|(?!\1).)*?)\1`;
const callRe = new RegExp(String.raw`\bLf?\(\s*` + str + String.raw`\s*,\s*` + str.replace('\\1', '\\3').replace('\\1', '\\3'), 'gs');
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  for (const m of s.matchAll(callRe)) add(m[2], m[4]);
  if (/lib[\\/](zodiac|names|audio)\.ts$/.test(f) || /tools[\\/](focus|names|zodiac|daily|numbers|pinyin)\.tsx$/.test(f)) {
    for (const m of s.matchAll(/\[\s*'((?:\\.|[^'])*)'\s*,\s*'((?:\\.|[^'])*)'\s*[\],]/g)) if (m[2].length <= 48 && /[а-яё]/i.test(m[1])) add(m[1], m[2]);
    for (const m of s.matchAll(/ru:\s*'((?:\\.|[^'])*)',\s*en:\s*'((?:\\.|[^'])*)'/g)) if (m[2].length <= 48) add(m[1], m[2]);
  }
  if (/lib[\\/]radicals\.ts$/.test(f)) for (const line of s.split('\n')) { const p = line.split('|'); if (p.length >= 4) add(p[2], p[3]); }
}
const out = [...keys].map(([en, ru], i) => `${i}\t${ru}\t${en}`).join('\n');
fs.writeFileSync(path.join(root, '..', 'data-src', 'i18n-keys.tsv'), out + '\n');
console.log(keys.size, 'keys');
