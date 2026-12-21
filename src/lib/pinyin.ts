// Pinyin utilities: tone marks <-> numbers, syllable parsing, zhuyin, IPA, tone sandhi.

const MARKS: Record<string, string> = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' };
const UNMARK: Record<string, [string, number]> = {};
for (const [base, row] of Object.entries(MARKS)) [...row].forEach((ch, i) => (UNMARK[ch] = [base, i + 1]));

export const INITIALS = ['b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'zh', 'ch', 'sh', 'r', 'z', 'c', 's'];
export const FINALS = [
  'a', 'o', 'e', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng', 'ong', 'er',
  'i', 'ia', 'ie', 'iao', 'iu', 'ian', 'in', 'iang', 'ing', 'iong',
  'u', 'ua', 'uo', 'uai', 'ui', 'uan', 'un', 'uang', 'ueng',
  'ü', 'üe', 'üan', 'ün',
];

/** Put a tone mark on a toneless syllable (tone 1-4; 5 or 0 = neutral). */
export function markSyllable(base: string, tone: number): string {
  let s = base.toLowerCase().replace(/u:|v/g, 'ü');
  if (!tone || tone === 5) return s;
  let idx = s.indexOf('a');
  if (idx < 0) idx = s.indexOf('e');
  if (idx < 0) idx = s.indexOf('ou');
  if (idx < 0) for (let i = s.length - 1; i >= 0; i--) if ('iouü'.includes(s[i])) { idx = i; break; }
  if (idx < 0) return s;
  s = s.slice(0, idx) + MARKS[s[idx]][tone - 1] + s.slice(idx + 1);
  return s;
}

/** "ni3 hao3" / "ni3hao3" / "lv4" -> "nǐ hǎo" / "nǐhǎo" / "lǜ". Keeps everything else. */
export function numbersToMarks(text: string): string {
  return text.replace(/([a-zA-ZüÜ:]+?)([1-5])(?![0-9])/g, (_m, syl: string, t: string) => {
    const upper = syl[0] !== syl[0].toLowerCase();
    let out = markSyllable(syl.replace(/V/g, 'Ü'), +t);
    if (upper) out = out[0].toUpperCase() + out.slice(1);
    return out;
  });
}

/** Split a marked syllable into [toneless base, tone 1-5]. */
export function unmark(syl: string): [string, number] {
  let tone = 5;
  let base = '';
  for (const ch of syl.normalize('NFC')) {
    const u = UNMARK[ch.toLowerCase()];
    if (u) { base += u[0]; tone = u[1]; } else base += ch.toLowerCase();
  }
  return [base, tone];
}

/** CEDICT style "ni3" -> ["ni", 3] */
export function splitNumbered(syl: string): [string, number] {
  const m = /^([a-zü:]+)([1-5])?$/i.exec(syl.trim());
  if (!m) return [syl.toLowerCase(), 5];
  return [m[1].toLowerCase().replace(/u:|v/g, 'ü'), m[2] ? +m[2] : 5];
}

export const toneOf = (marked: string) => unmark(marked)[1];

/** Normalise a toneless syllable to [initial, canonical final]. Returns null when it is not pinyin. */
export function parseSyllable(base: string): [string, string] | null {
  const s = base.toLowerCase().replace(/u:|v/g, 'ü');
  if (s === 'er') return ['', 'er'];
  const Y: Record<string, string> = { yi: 'i', ya: 'ia', ye: 'ie', yao: 'iao', you: 'iu', yan: 'ian', yin: 'in', yang: 'iang', ying: 'ing', yong: 'iong', yu: 'ü', yue: 'üe', yuan: 'üan', yun: 'ün', yo: 'o' };
  const W: Record<string, string> = { wu: 'u', wa: 'ua', wo: 'uo', wai: 'uai', wei: 'ui', wan: 'uan', wen: 'un', wang: 'uang', weng: 'ueng' };
  if (Y[s]) return ['', Y[s]];
  if (W[s]) return ['', W[s]];
  let init = '';
  if (/^(zh|ch|sh)/.test(s)) init = s.slice(0, 2);
  else if (INITIALS.includes(s[0])) init = s[0];
  let fin = s.slice(init.length);
  if (/^[jqx]$/.test(init) && fin.startsWith('u')) fin = 'ü' + fin.slice(1);
  if (fin === 'i' && /^(zh|ch|sh|r|z|c|s)$/.test(init)) return [init, '-i'];
  if (!FINALS.includes(fin)) return null;
  return [init, fin];
}

const ZY_INIT: Record<string, string> = { b: 'ㄅ', p: 'ㄆ', m: 'ㄇ', f: 'ㄈ', d: 'ㄉ', t: 'ㄊ', n: 'ㄋ', l: 'ㄌ', g: 'ㄍ', k: 'ㄎ', h: 'ㄏ', j: 'ㄐ', q: 'ㄑ', x: 'ㄒ', zh: 'ㄓ', ch: 'ㄔ', sh: 'ㄕ', r: 'ㄖ', z: 'ㄗ', c: 'ㄘ', s: 'ㄙ' };
const ZY_FIN: Record<string, string> = {
  a: 'ㄚ', o: 'ㄛ', e: 'ㄜ', ai: 'ㄞ', ei: 'ㄟ', ao: 'ㄠ', ou: 'ㄡ', an: 'ㄢ', en: 'ㄣ', ang: 'ㄤ', eng: 'ㄥ', ong: 'ㄨㄥ', er: 'ㄦ',
  i: 'ㄧ', ia: 'ㄧㄚ', ie: 'ㄧㄝ', iao: 'ㄧㄠ', iu: 'ㄧㄡ', ian: 'ㄧㄢ', in: 'ㄧㄣ', iang: 'ㄧㄤ', ing: 'ㄧㄥ', iong: 'ㄩㄥ',
  u: 'ㄨ', ua: 'ㄨㄚ', uo: 'ㄨㄛ', uai: 'ㄨㄞ', ui: 'ㄨㄟ', uan: 'ㄨㄢ', un: 'ㄨㄣ', uang: 'ㄨㄤ', ueng: 'ㄨㄥ',
  ü: 'ㄩ', üe: 'ㄩㄝ', üan: 'ㄩㄢ', ün: 'ㄩㄣ', '-i': '',
};
const ZY_TONE = ['', '', 'ˊ', 'ˇ', 'ˋ', ''];

export function toZhuyin(base: string, tone: number): string {
  const p = parseSyllable(base);
  if (!p) return base;
  const body = (ZY_INIT[p[0]] || '') + ZY_FIN[p[1]];
  return tone === 5 ? '˙' + body : body + ZY_TONE[tone];
}

const IPA_INIT: Record<string, string> = { b: 'p', p: 'pʰ', m: 'm', f: 'f', d: 't', t: 'tʰ', n: 'n', l: 'l', g: 'k', k: 'kʰ', h: 'x', j: 'tɕ', q: 'tɕʰ', x: 'ɕ', zh: 'ʈʂ', ch: 'ʈʂʰ', sh: 'ʂ', r: 'ʐ', z: 'ts', c: 'tsʰ', s: 's' };
const IPA_FIN: Record<string, string> = {
  a: 'a', o: 'o', e: 'ɤ', ai: 'aɪ', ei: 'eɪ', ao: 'ɑʊ', ou: 'oʊ', an: 'an', en: 'ən', ang: 'ɑŋ', eng: 'ɤŋ', ong: 'ʊŋ', er: 'ɑɻ',
  i: 'i', ia: 'ja', ie: 'jɛ', iao: 'jɑʊ', iu: 'joʊ', ian: 'jɛn', in: 'in', iang: 'jɑŋ', ing: 'iŋ', iong: 'jʊŋ',
  u: 'u', ua: 'wa', uo: 'wo', uai: 'waɪ', ui: 'weɪ', uan: 'wan', un: 'wən', uang: 'wɑŋ', ueng: 'wɤŋ',
  ü: 'y', üe: 'ɥɛ', üan: 'ɥɛn', ün: 'yn',
};
const IPA_TONE = ['', '˥', '˧˥', '˨˩˦', '˥˩', ''];
export const IPA_OF_INITIAL = IPA_INIT;

export function toIpa(base: string, tone: number): string {
  const p = parseSyllable(base);
  if (!p) return base;
  const [i, f] = p;
  let fin = IPA_FIN[f] ?? '';
  if (f === '-i') fin = /^(z|c|s)$/.test(i) ? 'ɹ̩' : 'ɻ̩';
  if (f === 'o' && /^[bpmf]$/.test(i)) fin = 'wo';
  return (IPA_INIT[i] || '') + fin + IPA_TONE[tone];
}

/** Split a run of letters (no spaces) into pinyin syllables, greedy longest valid match. */
export function splitPinyinRun(run: string): string[] {
  const out: string[] = [];
  let s = run;
  while (s) {
    let found = 0;
    for (let len = Math.min(6, s.length); len > 0; len--) {
      const head = s.slice(0, len);
      const [base] = unmark(head.replace(/[1-5]$/, ''));
      if (!parseSyllable(base)) continue;
      // avoid stealing the initial of the next syllable ("xian" vs "xi'an" is ambiguous; prefer longest)
      const rest = s.slice(len);
      if (rest && /^[aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i.test(rest) && /[ngr]$/.test(head)) {
        const shorter = head.slice(0, -1);
        if (parseSyllable(unmark(shorter)[0])) { found = len - 1; break; }
      }
      found = len;
      break;
    }
    if (!found) { out.push(s[0]); s = s.slice(1); continue; }
    let take = found;
    if (/^[1-5]/.test(s.slice(take))) take++;
    out.push(s.slice(0, take));
    s = s.slice(take);
  }
  return out;
}

/** Tones as spoken: 3-3 -> 2-3, 不 before tone 4 -> bú, 一 rules. Input: syllables with their chars. */
export function sandhi(chars: string[], tones: number[]): number[] {
  const t = [...tones];
  for (let i = 0; i < t.length - 1; i++) {
    const next = t[i + 1];
    if (chars[i] === '不' && tones[i] === 4 && next === 4) t[i] = 2;
    if (chars[i] === '一' && tones[i] === 1 && i + 1 < t.length && !/[一二三四五六七八九十零百千万第]/.test(chars[i + 1] || '') && !/[第]/.test(chars[i - 1] || '')) {
      t[i] = next === 4 || next === 5 ? 2 : 4;
    }
  }
  // third tone runs: every 3 before a 3 becomes 2 (pairwise from the left)
  for (let i = 0; i < t.length - 1; i++) if (tones[i] === 3 && t[i] === 3 && tones[i + 1] === 3) t[i] = 2;
  return t;
}

export function toneClass(tone: number): string {
  return 'tone' + (tone >= 1 && tone <= 4 ? tone : 5);
}
