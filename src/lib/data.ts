// Data loading. Large data ships as classic scripts (window globals) so the app also works
// when index.html is opened straight from disk, where fetch() of local files is blocked.

export type Pos = 'n' | 'v' | 'a' | 'd' | 'f' | 'o';
export interface Item {
  kind: 'c' | 'w';
  h: string; // hanzi (simplified)
  t: string; // traditional ('' when same)
  p: string; // pinyin with marks
  l3: number; // HSK 3.0 level 1..7 (7 = 7-9), 0 = not in list
  l2: number; // HSK 2.0 level 1..6, 0 = not in list
  f: number; // frequency rank
  pos: Pos;
  ru: string[];
  en: string[];
  rad?: string;
  sc?: number; // stroke count
  ety?: string;
  alt?: string;
  dec?: string; etyT?: string; sem?: string; phon?: string;
}
export interface Hsk { chars: Item[]; words: Item[]; charMap: Map<string, Item>; wordMap: Map<string, Item> }
export interface DictEntry { s: string; t: string; p: string; en: string; ru: string }
export interface Dict { bySimp: Map<string, DictEntry[]>; byTrad: Map<string, DictEntry[]>; maxLen: number }
export interface StrokeData { s: string[]; m: number[][][] }

declare global {
  interface Window {
    DC_HSK?: { chars: any[][]; words: any[][] };
    DC_DICT?: string;
    DC_MEDIANS?: Record<string, number[][]>;
    DC_STROKE?: (c: string, d: StrokeData) => void;
  }
}

const scripts = new Map<string, Promise<void>>();
export function loadScript(src: string): Promise<void> {
  let p = scripts.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = src;
      el.onload = () => resolve();
      el.onerror = () => { scripts.delete(src); reject(new Error('Cannot load ' + src)); };
      document.head.appendChild(el);
    });
    scripts.set(src, p);
  }
  return p;
}

let hsk: Hsk | null = null;
let hskPromise: Promise<Hsk> | null = null;
export function getHsk(): Hsk | null { return hsk; }
export function loadHsk(): Promise<Hsk> {
  if (hsk) return Promise.resolve(hsk);
  hskPromise ??= loadScript('./data/hsk.js').then(() => {
    const raw = window.DC_HSK!;
    const chars: Item[] = raw.chars.map((r) => ({
      kind: 'c', h: r[0], t: r[1], p: r[2], l3: r[3], l2: r[4], f: r[5], pos: r[6], ru: r[7], en: r[8],
      rad: r[9], sc: r[10], ety: r[11], alt: r[12], dec: r[13] || '', etyT: r[14] || '', sem: r[15] || '', phon: r[16] || '',
    }));
    const words: Item[] = raw.words.map((r) => ({ kind: 'w', h: r[0], t: r[1], p: r[2], l3: r[3], l2: r[4], f: r[5], pos: r[6], ru: r[7], en: r[8] }));
    hsk = { chars, words, charMap: new Map(chars.map((c) => [c.h, c])), wordMap: new Map(words.map((w) => [w.h, w])) };
    delete window.DC_HSK;
    return hsk;
  });
  return hskPromise;
}

let dict: Dict | null = null;
let dictPromise: Promise<Dict> | null = null;
export function loadDict(): Promise<Dict> {
  if (dict) return Promise.resolve(dict);
  dictPromise ??= loadScript('./data/dict.js').then(() => {
    const bySimp = new Map<string, DictEntry[]>();
    const byTrad = new Map<string, DictEntry[]>();
    let maxLen = 1;
    for (const line of window.DC_DICT!.split('\n')) {
      const [s, t, p, en, ru] = line.split('\t');
      const e: DictEntry = { s, t: t || s, p, en, ru };
      if (!bySimp.has(s)) bySimp.set(s, []);
      bySimp.get(s)!.push(e);
      if (t) { if (!byTrad.has(t)) byTrad.set(t, []); byTrad.get(t)!.push(e); }
      if (s.length > maxLen) maxLen = s.length;
    }
    delete window.DC_DICT;
    dict = { bySimp, byTrad, maxLen: Math.min(maxLen, 8) };
    return dict;
  });
  return dictPromise;
}

const strokeCache = new Map<string, StrokeData>();
const strokeWaiters = new Map<string, ((d: StrokeData | null) => void)[]>();
window.DC_STROKE = (c, d) => {
  strokeCache.set(c, d);
  (strokeWaiters.get(c) || []).forEach((f) => f(d));
  strokeWaiters.delete(c);
};
export function loadStroke(c: string): Promise<StrokeData | null> {
  const hit = strokeCache.get(c);
  if (hit) return Promise.resolve(hit);
  return new Promise((resolve) => {
    const list = strokeWaiters.get(c) || [];
    list.push(resolve);
    strokeWaiters.set(c, list);
    const code = c.codePointAt(0)!.toString(16);
    loadScript(`./data/strokes/${code}.js`).catch(() => {
      (strokeWaiters.get(c) || []).forEach((f) => f(null));
      strokeWaiters.delete(c);
    });
  });
}

export function loadMedians(): Promise<Record<string, number[][]>> {
  return loadScript('./data/medians.js').then(() => window.DC_MEDIANS!);
}

/** Longest-match segmentation over the full dictionary (falls back to single characters). */
export function segment(text: string, d: Dict, extra?: Map<string, unknown>): string[] {
  const out: string[] = [];
  let i = 0;
  const chars = [...text];
  while (i < chars.length) {
    const c = chars[i];
    if (!/\p{Script=Han}/u.test(c)) {
      let j = i;
      while (j < chars.length && !/\p{Script=Han}/u.test(chars[j])) j++;
      out.push(chars.slice(i, j).join(''));
      i = j;
      continue;
    }
    let len = Math.min(d.maxLen, chars.length - i);
    for (; len > 1; len--) {
      const w = chars.slice(i, i + len).join('');
      if (d.bySimp.has(w) || d.byTrad.has(w) || extra?.has(w)) break;
    }
    out.push(chars.slice(i, i + len).join(''));
    i += len;
  }
  return out;
}

export const isHan = (s: string) => /\p{Script=Han}/u.test(s);
