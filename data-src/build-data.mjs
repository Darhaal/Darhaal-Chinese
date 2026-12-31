// Builds src/data/hsk.json from the raw sources in this folder.
// Sources:
//   hsk30-chars.csv, hsk30-expanded.csv  - github.com/ivankra/hsk30 (MIT), official HSK 3.0 lists
//   cedict_ts.u8                         - CC-CEDICT (CC BY-SA 4.0), English meanings
//   dabkrs.txt                           - BKRS bkrs.info (free use), Russian meanings
// Run: node data-src/build-data.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => fs.readFileSync(path.join(here, f), 'utf8');

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else q = false;
      } else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

// ---------- pinyin ----------
const MARKS = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' };
function numToMark(syl) {
  const m = /^([a-zü:v]+)([1-5])$/i.exec(syl);
  if (!m) return syl.replace(/u:|v/g, 'ü');
  let s = m[1].toLowerCase().replace(/u:|v/g, 'ü');
  const tone = +m[2];
  if (tone === 5) return s;
  let idx = s.indexOf('a');
  if (idx < 0) idx = s.indexOf('e');
  if (idx < 0) idx = s.indexOf('ou');
  if (idx < 0) {
    for (let i = s.length - 1; i >= 0; i--) if ('iouü'.includes(s[i])) { idx = i; break; }
  }
  if (idx < 0) return s;
  return s.slice(0, idx) + MARKS[s[idx]][tone - 1] + s.slice(idx + 1);
}
const syllables = (bracket) => bracket.trim().split(/\s+/);

// ---------- CC-CEDICT ----------
const cedict = new Map(); // simplified -> [{read, defs}]
for (const line of read('cedict_ts.u8').split('\n')) {
  if (!line || line[0] === '#') continue;
  const m = /^(\S+) (\S+) \[([^\]]*)\] \/(.*)\/\s*$/.exec(line);
  if (!m) continue;
  const [, trad, simp, rd, defs] = m;
  if (!cedict.has(simp)) cedict.set(simp, []);
  cedict.get(simp).push({ trad, read: rd, defs: defs.split("/") });
}
const isJunkEn = (d) => /^(surname |variant of|old variant|archaic variant|Japanese variant|see [^\s]|used in |\(old\)|\(arch)/i.test(d)
  || /^(also written|also pr\.)/i.test(d);
function enGloss(simp, read, max = 4) {
  const ents = cedict.get(simp) || [];
  const norm = (r) => r.toLowerCase().replace(/u:/g, 'v');
  let pick = ents.filter((e) => read && norm(e.read) === norm(read) && e.read[0] === e.read[0].toLowerCase());
  if (!pick.length && read) pick = ents.filter((e) => norm(e.read) === norm(read));
  if (!pick.length) pick = ents.filter((e) => e.read[0] === e.read[0].toLowerCase());
  if (!pick.length) pick = ents;
  const out = [];
  for (const e of pick) for (const d of e.defs) {
    const t = d.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
    if (!t || isJunkEn(t)) continue;
    if (/^CL:/.test(t)) continue;
    if (!out.includes(t)) out.push(t.length > 70 ? t.slice(0, 68) + '…' : t);
    if (out.length >= max) return out;
  }
  return out;
}

// ---------- BKRS ----------
const bkrs = new Map(); // headword -> body
{
  const text = read('dabkrs.txt');
  for (const block of text.split(/\r?\n\r?\n/)) {
    const lines = block.split(/\r?\n/);
    if (lines.length < 3) continue;
    const head = lines[0].trim();
    if (!head || head[0] === '#' || head.length > 8) continue;
    if (!bkrs.has(head)) bkrs.set(head, { pin: lines[1].trim(), body: lines.slice(2).join(' ') });
  }
}
const stripTones = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ü/g, 'v').toLowerCase();
function cleanRu(s) {
  let t = s
    .replace(/\[ex\].*?\[\/ex\]/g, '')
    .replace(/\[\*\]|\[\/\*\]/g, '')
    .replace(/\[p\].*?\[\/p\]/g, '')
    .replace(/\[ref[^\]]*\](.*?)\[\/ref\]/g, '$1')
    .replace(/\(\s*\[i\].*?\[\/i\]\s*\)/g, '')
    .replace(/\[c\]\[i\].*?\[\/i\]\[\/c\]/g, '')
    .replace(/\[\/?[a-z0-9]+[^\]]*\]/gi, '')
    .replace(/\\([[\]])/g, '$1')
    .replace(/^\s*([0-9]+\)|[а-яё]\))\s*/i, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,;.)])/g, '$1')
    .trim()
    .replace(/[;,:]$/, '');
  if (/^(см\.|то же, что|вм\.|диал\.|устар\.)/.test(t)) return '';
  const parts = t.split(/;\s*/);
  t = parts.slice(0, 2).join('; ');
  if (t.length > 80) t = t.slice(0, 78).replace(/[\s,;]+\S*$/, '') + '…';
  return t;
}
function ruGloss(simp, readMarks, max = 4) {
  const ent = bkrs.get(simp);
  if (!ent) return [];
  const lines = [...ent.body.matchAll(/\[m(\d)\](.*?)\[\/m\]/g)].map((m) => ({ lvl: +m[1], txt: m[2] }));
  const PIN = /^[-a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü·'\s]+$/i;
  const normRead = (r) => r.toLowerCase().replace(/[-·'\s,]/g, '');
  let groupRead = null;
  const senses = []; // {read, text}
  for (const { lvl, txt } of lines) {
    if (lvl >= 3) continue;
    // header lines: roman numeral and/or reading and/or part-of-speech labels only
    const bare = txt.replace(/\[p\].*?\[\/p\]/g, '').replace(/\[c\].*?\[\/c\]/g, '').replace(/\[i\].*?\[\/i\]/g, '')
      .replace(/\[\/?[a-z0-9]+\]/gi, ' ').replace(/\s+/g, ' ').trim();
    const hm = /^([IVX]+)?[,.\s]*(.*)$/.exec(bare);
    if (lvl === 1 && (hm[1] || !bare || /^[А-Г]$/.test(bare))) {
      const rest = (hm[2] || '').trim();
      if (hm[1] && rest && PIN.test(rest)) groupRead = normRead(rest);
      if (!rest || PIN.test(rest) || /^[А-Г]$/.test(rest)) continue;
    }
    // per-sense reading: "1) [b]cháng[/b] ..."
    let read = groupRead;
    const sm = /^\s*(?:[0-9]+\)|[а-яё]\))?\s*\[b\]([^[]+)\[\/b\]/i.exec(txt);
    let body = txt;
    if (sm && PIN.test(sm[1].trim())) {
      read = normRead(sm[1]);
      body = txt.replace(/\[b\][^[]+\[\/b\]/, '');
    }
    let c = cleanRu(body);
    // plain-text reading prefix: "–zháo, zhāo быть правильным", ", dū ..."
    const pm = /^[,\s–-]*((?:[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+)(?:,\s*[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+)*)[,\s]+(?=[^a-z])/i.exec(c);
    if (pm && /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]|^(?:zhe|le|de|ma|ne|ba|zi|men)$/.test(pm[1].split(',')[0].trim())) {
      read = normRead(pm[1].split(',')[0]);
      c = c.slice(pm[0].length).trim();
    }
    if (!c || /^[,\s]*[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü,\s]*$/i.test(c)) continue;
    if (/^[А-ЯЁ][а-яё]{1,5}$/.test(c) || /фамилия/.test(c)) continue; // surname transcriptions
    if (!senses.some((s) => s.text === c)) senses.push({ read, text: c });
  }
  if (!senses.length) return [];
  const want = readMarks ? normRead(readMarks) : null;
  let pick = want ? senses.filter((s) => s.read === want) : [];
  if (!pick.length && want) pick = senses.filter((s) => s.read && stripTones(s.read) === stripTones(want));
  if (!pick.length) pick = senses.filter((s) => !s.read);
  if (!pick.length) pick = senses;
  return pick.slice(0, max).map((s) => s.text);
}

// ---------- part-of-speech classes ----------
// n noun, v verb, a adjective, d adverb, f function word (pron, num, measure, prep, conj, particle, interj), o other
function posClass(pos) {
  const p = String((Array.isArray(pos) ? pos[0] : String(pos || '').split('/')[0]) || '').trim();
  if (!p) return 'o';
  if (/^(N|n|nr|ns|nt|nz|ng|t|s|f|Loc)$/.test(p)) return 'n';
  if (/^(V|v|vn|vd|vg|Aux)$/.test(p)) return 'v';
  if (/^(Adj|a|ad|an|ag|b|z)$/.test(p)) return 'a';
  if (/^(Adv|d|dg)$/.test(p)) return 'd';
  if (/^(Prep|p|Conj|c|Pron|r|rg|Num|m|M|q|Part|u|y|Int|e|o|Onom|Prefix|Suffix|h|k)$/.test(p)) return 'f';
  return 'o';
}

const marksOf = (numbered) => syllables(numbered).map(numToMark).join('');

// ---------- Make Me a Hanzi ----------
const mmahDict = new Map();
for (const line of read('dictionary.txt').split('\n')) {
  if (!line.trim()) continue;
  const o = JSON.parse(line);
  mmahDict.set(o.character, o);
}
const mmahGfx = new Map();
for (const line of read('graphics.txt').split('\n')) {
  if (!line.trim()) continue;
  const o = JSON.parse(line);
  mmahGfx.set(o.character, o);
}

// ---------- HSK 3.0 lists (ivankra/hsk30) ----------
const LEVEL = { '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7-9': 7 };
const charsCsv = parseCsv(read('hsk30-chars.csv'));
const wordsCsv = parseCsv(read('hsk30-expanded.csv'));

const words = new Map(); // simp -> {simp, trad, pin, read, l3, l2, pos, freq}
for (const r of wordsCsv) {
  const simp = r.Simplified.trim();
  if (!simp || /[（(…]/.test(simp)) continue;
  const lvl = LEVEL[r.Level];
  if (!lvl || words.has(simp)) continue;
  const cm = /\[([^\]]+)\]/.exec(r.CEDICT || '');
  words.set(simp, {
    simp, trad: (r.Traditional || simp).split('|')[0], pin: r.Pinyin.split('|')[0].trim(),
    read: cm ? cm[1] : null, l3: lvl, l2: 0, pos: posClass(r.POS), freq: 999999,
  });
}

// ---------- HSK 2.0 lists + frequency (drkameleon/complete-hsk-vocabulary) ----------
const complete = JSON.parse(read('complete.json'));
for (const w of complete) {
  const old = w.level.filter((l) => l.startsWith('old-')).map((l) => +l.slice(4));
  const f = w.forms[0];
  const ex = words.get(w.simplified);
  if (ex) {
    if (old.length) ex.l2 = Math.min(...old);
    if (w.frequency) ex.freq = w.frequency;
    if (ex.pos === 'o') ex.pos = posClass(w.pos);
    continue;
  }
  if (!old.length) continue;
  words.set(w.simplified, {
    simp: w.simplified, trad: f.traditional || w.simplified, pin: f.transcriptions.pinyin,
    read: f.transcriptions.numeric, l3: 0, l2: Math.min(...old), pos: posClass(w.pos), freq: w.frequency || 999999,
  });
}
const wordList = [...words.values()];
const byLevel = (key) => (a, b) => (a[key] || 99) - (b[key] || 99) || a.freq - b.freq;

// ---------- characters ----------
const chars = new Map(); // c -> {c, trad, l3, l2, freq}
for (const r of charsCsv) {
  chars.set(r.Hanzi.trim(), { c: r.Hanzi.trim(), trad: (r.Traditional || r.Hanzi).trim(), l3: LEVEL[r.Level], l2: 0, freq: +r.Freq || 99999 });
}
// HSK 2.0 characters: every character of an HSK 2.0 word, at the first level it appears
for (const w of [...wordList].sort(byLevel('l2'))) {
  if (!w.l2) continue;
  for (const c of w.simp) {
    if (!/\p{Script=Han}/u.test(c)) continue;
    if (!chars.has(c)) chars.set(c, { c, trad: [...w.trad][[...w.simp].indexOf(c)] || c, l3: 0, l2: w.l2, freq: 99999 });
    const ch = chars.get(c);
    if (!ch.l2 || ch.l2 > w.l2) ch.l2 = w.l2;
  }
}

const sortedWords = [...wordList].sort((a, b) => Math.min(a.l3 || 99, a.l2 || 99) - Math.min(b.l3 || 99, b.l2 || 99) || a.freq - b.freq);
const stats = { noRu: 0, noEn: 0, noStroke: 0 };
const outChars = [];
for (const ch of chars.values()) {
  const containing = sortedWords.filter((w) => w.simp.includes(ch.c));
  const self = words.get(ch.c);
  let read = self && self.read ? syllables(self.read)[0] : null;
  if (!read) {
    for (const w of containing) {
      if (!w.read) continue;
      const syl = syllables(w.read), cs = [...w.simp];
      if (syl.length === cs.length) { read = syl[cs.indexOf(ch.c)]; break; }
    }
  }
  const ce = cedict.get(ch.c) || [];
  if (!read) { const e = ce.find((x) => x.read[0] === x.read[0].toLowerCase()) || ce[0]; if (e) read = e.read; }
  if (read && /5$/.test(read) && !self) {
    const e = ce.find((x) => x.read[0] === x.read[0].toLowerCase() && !/5$/.test(x.read));
    if (e) read = e.read;
  }
  const pin = read ? numToMark(read) : '';
  let en = enGloss(ch.c, read);
  let ru = ruGloss(ch.c, pin);
  if (!en.length || !ru.length) {
    for (const w of containing) {
      if (w.simp === ch.c) continue;
      if (!en.length) { const g = enGloss(w.simp, w.read, 1); if (g.length) en = [`in ${w.simp}: ${g.join('; ')}`]; }
      if (!ru.length) { const g = ruGloss(w.simp, w.pin, 2); if (g.length) ru = [`в слове ${w.simp}: ${g.join('; ')}`]; }
      if (en.length && ru.length) break;
    }
  }
  if (!en.length) stats.noEn++;
  if (!ru.length) stats.noRu++;
  const md = mmahDict.get(ch.c) || {};
  const gfx = mmahGfx.get(ch.c);
  if (!gfx) stats.noStroke++;
  const pos = self ? self.pos : (containing[0] ? containing[0].pos : 'o');
  // other readings (polyphones), from CEDICT, lowercase only
  const alt = [...new Set(ce.filter((x) => x.read[0] === x.read[0].toLowerCase()).map((x) => numToMark(x.read)))].filter((p) => p !== pin).slice(0, 3);
  outChars.push([
    ch.c, ch.trad === ch.c ? '' : ch.trad, pin, ch.l3, ch.l2, ch.freq, pos, ru, en,
    md.radical || '', gfx ? gfx.strokes.length : 0, (md.etymology && md.etymology.hint) || '', alt.join(' '),
    md.decomposition && md.decomposition !== '？' ? md.decomposition : '',
    (md.etymology && md.etymology.type) || '', (md.etymology && md.etymology.semantic) || '', (md.etymology && md.etymology.phonetic) || '',
  ]);
}
outChars.sort((a, b) => (a[3] || 99) - (b[3] || 99) || (a[4] || 99) - (b[4] || 99) || a[5] - b[5]);

// Words that neither CC-CEDICT nor BKRS explains: meanings written by hand.
const MANUAL = {
  车上: { ru: ['в машине; в автобусе, в поезде'], en: ['in the car; on the bus or train'] },
  姓名: { ru: ['имя и фамилия; полное имя'], en: ['full name; surname and given name'] },
  不如说: { ru: ['лучше сказать; скорее, вернее сказать'], en: ['it would be better to say; rather, or rather'] },
};
const orManual = (list, simp, lang) => (list.length ? list : MANUAL[simp]?.[lang] || []);
const outWords = sortedWords.map((w) => [
  w.simp, w.trad === w.simp ? '' : w.trad, w.pin, w.l3, w.l2, w.freq, w.pos,
  orManual(ruGloss(w.simp, w.pin, 3), w.simp, 'ru'), orManual(enGloss(w.simp, w.read, 3), w.simp, 'en'),
]);

const pub = path.join(here, '..', 'public', 'data');
fs.mkdirSync(pub, { recursive: true });
const hsk = {
  v: 2,
  fields: {
    char: ['hanzi', 'trad', 'pinyin', 'hsk3', 'hsk2', 'freq', 'pos', 'ru[]', 'en[]', 'radical', 'strokes', 'etymology', 'altPinyin', 'decomp', 'etyType', 'semantic', 'phonetic'],
    word: ['simp', 'trad', 'pinyin', 'hsk3', 'hsk2', 'freq', 'pos', 'ru[]', 'en[]'],
  },
  chars: outChars,
  words: outWords,
};
fs.writeFileSync(path.join(pub, 'hsk.js'), 'window.DC_HSK=' + JSON.stringify(hsk) + ';\n');

// ---------- full dictionary for segmentation (Deck, Pinyin) ----------
// one line per reading: simp \t trad \t numbered pinyin \t en \t ru
const dictLines = [];
for (const [simp, ents] of cedict) {
  if (simp.length > 8) continue;
  const seen = new Set();
  for (const e of ents) {
    const lower = e.read[0] === e.read[0].toLowerCase();
    const key = e.read.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const enDefs = e.defs.map((d) => d.replace(/\[[^\]]*\]/g, '').trim()).filter((d) => d && !isJunkEn(d) && !/^CL:/.test(d));
    if (!enDefs.length && !lower) continue;
    const en = enDefs.slice(0, 2).join('; ').slice(0, 90);
    const ru = lower ? ruGloss(simp, marksOf(e.read), 2).join('; ').slice(0, 90) : '';
    dictLines.push([simp, e.trad === simp ? '' : e.trad, e.read, en, ru].join('\t').replace(/[\n\r]/g, ' '));
  }
}
fs.writeFileSync(path.join(pub, 'dict.js'), 'window.DC_DICT=' + JSON.stringify(dictLines.join('\n')) + ';\n');

// ---------- strokes: one JSONP file per character + medians bundle for handwriting ----------
const strokeDir = path.join(pub, 'strokes');
fs.mkdirSync(strokeDir, { recursive: true });
const want = new Set();
for (const c of outChars) { want.add(c[0]); for (const t of [...c[1]]) want.add(t); }
for (const w of outWords) { for (const c of w[0] + w[1]) if (/\p{Script=Han}/u.test(c)) want.add(c); }
const medians = {};
let strokeFiles = 0;
for (const c of want) {
  const g = mmahGfx.get(c);
  if (!g) continue;
  const round = (m) => m.map((pt) => [Math.round(pt[0]), Math.round(pt[1])]);
  const data = { s: g.strokes, m: g.medians.map(round) };
  fs.writeFileSync(path.join(strokeDir, c.codePointAt(0).toString(16) + '.js'), 'DC_STROKE(' + JSON.stringify(c) + ',' + JSON.stringify(data) + ');\n');
  strokeFiles++;
  // simplified medians for handwriting matching: 6 points per stroke
  medians[c] = g.medians.map((m) => {
    const out = [];
    for (let i = 0; i < 6; i++) { const p = m[Math.round((i * (m.length - 1)) / 5)]; out.push(Math.round(p[0] / 8), Math.round(p[1] / 8)); }
    return out;
  });
}
fs.writeFileSync(path.join(pub, 'medians.js'), 'window.DC_MEDIANS=' + JSON.stringify(medians) + ';\n');

const lv3 = {}, lv2 = {};
for (const c of outChars) { if (c[3]) lv3[c[3]] = (lv3[c[3]] || 0) + 1; if (c[4]) lv2[c[4]] = (lv2[c[4]] || 0) + 1; }
const wl3 = {}, wl2 = {};
for (const w of outWords) { if (w[3]) wl3[w[3]] = (wl3[w[3]] || 0) + 1; if (w[4]) wl2[w[4]] = (wl2[w[4]] || 0) + 1; }
const size = (f) => (fs.statSync(path.join(pub, f)).size / 1e6).toFixed(2) + 'MB';
console.log(JSON.stringify({ chars: outChars.length, words: outWords.length, lv3, lv2, wl3, wl2, stats, dict: dictLines.length, strokeFiles,
  sizes: { hsk: size('hsk.js'), dict: size('dict.js'), medians: size('medians.js') } }));
