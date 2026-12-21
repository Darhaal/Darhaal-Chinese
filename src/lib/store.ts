import { useEffect, useState } from 'preact/hooks';
import uk from '../i18n/uk.json';
import es from '../i18n/es.json';
import fr from '../i18n/fr.json';
import pt from '../i18n/pt.json';
import id from '../i18n/id.json';
import ja from '../i18n/ja.json';
import ko from '../i18n/ko.json';
import th from '../i18n/th.json';

const DICTS: Partial<Record<string, Record<string, string>>> = { uk, es, fr, pt, id, ja, ko, th };

// Tiny observable store persisted in localStorage.
export interface Store<T> {
  get(): T;
  set(next: T | ((prev: T) => T)): void;
  subscribe(fn: () => void): () => void;
}

export function persisted<T>(key: string, initial: T): Store<T> {
  let value: T = initial;
  try {
    const raw = localStorage.getItem(key);
    if (raw) value = { ...(initial as object), ...JSON.parse(raw) } as T;
    if (raw && Array.isArray(initial)) value = JSON.parse(raw);
  } catch { /* corrupted storage: keep defaults */ }
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set(next) {
      value = typeof next === 'function' ? (next as (p: T) => T)(value) : next;
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* quota or private mode */ }
      subs.forEach((f) => f());
    },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}

export function useStore<T>(store: Store<T>): T {
  const [, force] = useState(0);
  useEffect(() => store.subscribe(() => force((n) => n + 1)), [store]);
  return store.get();
}

// ---------- settings ----------
export type Theme = 'light' | 'dark' | 'auto';
export type ToneScheme = 'classic' | 'pleco' | 'soft' | 'off';
export type MeaningLang = 'ru' | 'en' | 'both';
export type UiLang = 'en' | 'ru' | 'uk' | 'es' | 'fr' | 'pt' | 'id' | 'ja' | 'ko' | 'th';
export const UI_LANGS: { v: UiLang; label: string }[] = [
  { v: 'en', label: 'English' }, { v: 'es', label: 'Español' }, { v: 'fr', label: 'Français' }, { v: 'pt', label: 'Português' },
  { v: 'id', label: 'Bahasa Indonesia' }, { v: 'ru', label: 'Русский' }, { v: 'uk', label: 'Українська' },
  { v: 'ja', label: '日本語' }, { v: 'ko', label: '한국어' }, { v: 'th', label: 'ไทย' },
];
/** First visit: the browser's language if we have it, else English. */
function detectLang(): UiLang {
  for (const l of (typeof navigator !== 'undefined' ? navigator.languages || [navigator.language] : [])) {
    const code = (l || '').slice(0, 2).toLowerCase();
    const hit = UI_LANGS.find((x) => x.v === code);
    if (hit) return hit.v;
  }
  return 'en';
}
export interface Settings {
  theme: Theme;
  tones: ToneScheme;
  meaning: MeaningLang;
  ui: UiLang;
  script: 'simp' | 'trad';
  rate: number; // speech rate
  seenTour: Record<string, boolean>;
}
export const settings = persisted<Settings>('dc.settings', {
  theme: 'light', tones: 'classic', meaning: ['ru', 'uk'].includes(detectLang()) ? 'ru' : 'en', ui: detectLang(), script: 'simp', rate: 0.8, seenTour: {},
});

// ---------- known items, shared by every tool ----------
// keys: "c:爱" for a character, "w:爱好" for a word
export const known = persisted<Record<string, number>>('dc.known', {});
export const isKnown = (k: Record<string, number>, kind: 'c' | 'w', text: string) => !!k[kind + ':' + text];
export function toggleKnown(kind: 'c' | 'w', text: string, value?: boolean) {
  known.set((prev) => {
    const key = kind + ':' + text;
    const on = value ?? !prev[key];
    const next = { ...prev };
    if (on) next[key] = Date.now(); else delete next[key];
    return next;
  });
}
export function setManyKnown(kind: 'c' | 'w', texts: string[], value: boolean) {
  known.set((prev) => {
    const next = { ...prev };
    for (const t of texts) { const key = kind + ':' + t; if (value) next[key] = next[key] || Date.now(); else delete next[key]; }
    return next;
  });
}

/**
 * Language helper: L('Русский', 'English'). Russian and English live in the code;
 * other languages are looked up by the English text in src/i18n/<lang>.json.
 * A missing translation falls back to English.
 */
export const L = (ru: string, en: string) => {
  const ui = settings.get().ui;
  if (ui === 'en') return en;
  if (ui === 'ru') return ru;
  return DICTS[ui]?.[en] ?? en;
};
/** L with placeholders: Lf('Знаю {0}', 'Known {0}', n). */
export const Lf = (ru: string, en: string, ...args: unknown[]) => L(ru, en).replace(/\{(\d)\}/g, (_, i) => String(args[+i]));

/** The meaning of an entry in the language picked in settings. */
export function gloss(it: { ru: string[]; en: string[] }, n = 2): string {
  const m = settings.get().meaning;
  const ru = it.ru.slice(0, n).join('; '), en = it.en.slice(0, n).join('; ');
  if (m === 'both') return [en, ru].filter(Boolean).join(' · ');
  return (m === 'ru' ? ru || en : en || ru);
}
export function useSettings() { return useStore(settings); }
