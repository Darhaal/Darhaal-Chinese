import { getHsk, loadDict, loadHsk, segment, isHan, type DictEntry } from './data';
import { markSyllable, splitNumbered } from './pinyin';
import { settings } from './store';

export interface WordInfo { h: string; t: string; p: string; ru: string; en: string; l3: number; l2: number }

export const numberedToMarks = (p: string) => p.split(/\s+/).map((s) => { const [b, t] = splitNumbered(s); return markSyllable(b, t); }).join(' ');

function fromEntry(h: string, e: DictEntry): WordInfo {
  return { h, t: e.t !== h ? e.t : '', p: numberedToMarks(e.p), ru: e.ru, en: e.en, l3: 0, l2: 0 };
}

/** Best known info for a word: HSK list first, then the full dictionary, then per character. */
export async function lookup(h: string, needDict = true): Promise<WordInfo> {
  const hsk = getHsk() || (await loadHsk());
  const w = hsk.wordMap.get(h) || (h.length === 1 ? hsk.charMap.get(h) : undefined);
  if (w) return { h, t: w.t, p: w.p, ru: w.ru.slice(0, 2).join('; '), en: w.en.slice(0, 2).join('; '), l3: w.l3, l2: w.l2 };
  if (needDict) {
    const d = await loadDict();
    const list = d.bySimp.get(h) || d.byTrad.get(h);
    if (list?.length) {
      const e = list.find((x) => x.p[0] === x.p[0].toLowerCase()) || list[0];
      return fromEntry(h, e);
    }
    const parts = segment(h, d);
    if (parts.length > 1) {
      const infos = await Promise.all(parts.map((x) => (isHan(x) ? lookup(x, true) : Promise.resolve({ h: x, t: '', p: x, ru: '', en: '', l3: 0, l2: 0 }))));
      return { h, t: infos.map((i) => i.t || i.h).join(''), p: infos.map((i) => i.p).join(' '), ru: '', en: '', l3: 0, l2: 0 };
    }
  }
  const c = [...h].map((ch) => hsk.charMap.get(ch));
  const trad = c.map((x, i) => x?.t || [...h][i]).join('');
  return { h, t: trad === h ? '' : trad, p: c.map((x) => x?.p || '?').join(' '), ru: '', en: '', l3: 0, l2: 0 };
}

export function meaningOf(w: { ru: string; en: string }): string {
  const m = settings.get().meaning;
  if (m === 'en') return w.en || w.ru;
  if (m === 'both') return [w.ru, w.en].filter(Boolean).join(' · ');
  return w.ru || w.en;
}
