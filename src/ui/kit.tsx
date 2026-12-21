import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { unmark, toneClass, splitPinyinRun } from '../lib/pinyin';
import { speak, hasChineseVoice } from '../lib/speech';
import { L, settings, useSettings } from '../lib/store';

// ---------- brand ----------
export function Seal({ size = 32 }: { size?: number }) {
  return <img class="seal" src="./brand/icon-96.png" srcset="./brand/icon-48.png 48w, ./brand/icon-96.png 96w, ./brand/icon-128.png 128w" sizes={size + 'px'} width={size} height={size} alt="" aria-hidden="true" decoding="async" />;
}

// ---------- icons (stroke icons, 24px grid) ----------
const P: Record<string, string> = {
  back: 'M15 18l-6-6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
  bulb: 'M9 18h6M10 22h4M12 2a7 7 0 00-4 12.7V16h8v-1.3A7 7 0 0012 2z',
  search: 'M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3',
  sound: 'M11 5L6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 010 7M19 5a10 10 0 010 14',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'M20 6L9 17l-5-5',
  fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  target: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 18a6 6 0 100-12 6 6 0 000 12zM12 14a2 2 0 100-4 2 2 0 000 4z',
  download: 'M12 3v12M7 10l5 5 5-5M5 21h14',
  upload: 'M12 21V9M7 14l5-5 5 5M5 3h14',
  print: 'M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v8H6z',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14',
  up: 'M18 15l-6-6-6 6',
  down: 'M6 9l6 6 6-6',
  pen: 'M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z',
  share: 'M4 12v8h16v-8M16 6l-4-4-4 4M12 2v14',
  play: 'M7 4l13 8-13 8z',
  pause: 'M7 4h4v16H7zM14 4h4v16h-4z',
  reset: 'M3 12a9 9 0 109-9M3 4v5h5',
  skip: 'M5 4l10 8-10 8zM19 5v14',
  star: 'M12 2l3 6.9 7.5.7-5.7 5 1.7 7.4L12 18l-6.5 4 1.7-7.4-5.7-5 7.5-.7z',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  globe: 'M12 22a10 10 0 100-20 10 10 0 000 20zM2 12h20M12 2a15 15 0 010 20M12 2a15 15 0 000 20',
  music: 'M9 18V5l12-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM21 16a3 3 0 11-6 0 3 3 0 016 0z',
  wind: 'M3 8h11a3 3 0 10-3-3M3 12h16a3 3 0 11-3 3M3 16h8',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  chart: 'M3 3v18h18M7 15l4-4 3 3 5-6',
  bookmark: 'M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z',
  swap: 'M7 16V4M3 8l4-4 4 4M17 8v12M21 16l-4 4-4-4',
  eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  file: 'M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6',
  history: 'M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.7L3 8M3 3v5h5M12 7v5l4 2',
  sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  shuffle: 'M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5',
};
export function Icon({ name, size = 18 }: { name: keyof typeof P | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={P[name] || ''} />
    </svg>
  );
}

// ---------- small controls ----------
export function Seg<T extends string | number>({ value, options, onChange, full, label }: {
  value: T; options: { v: T; label: ComponentChildren; title?: string }[]; onChange: (v: T) => void; full?: boolean; label?: string;
}) {
  return (
    <div class={'seg' + (full ? ' full' : '')} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.v)} role="radio" aria-checked={o.v === value} class={o.v === value ? 'on' : ''} title={o.title} onClick={() => onChange(o.v)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ComponentChildren }) {
  return (
    <label class="switch">
      <span>{children}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} />
    </label>
  );
}

export function Modal({ onClose, children, wide, label }: { onClose: () => void; children: ComponentChildren; wide?: boolean; label?: string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div class="overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="modal" role="dialog" aria-modal="true" aria-label={label} style={wide ? 'width:min(760px,100%)' : ''}>
        <button class="btn ghost icon close" onClick={onClose} aria-label={L('Закрыть', 'Close')}><Icon name="close" /></button>
        {children}
      </div>
    </div>
  );
}

let toastTimer = 0;
export function toast(text: string) {
  let el = document.querySelector('.toast') as HTMLDivElement | null;
  if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el?.remove(), 2200);
}

export async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); toast(L('Скопировано', 'Copied')); } catch { toast(L('Не удалось скопировать', 'Copy failed')); }
}

export function download(name: string, content: string | Blob, type = 'text/plain;charset=utf-8') {
  const blob = typeof content === 'string' ? new Blob([content], { type }) : content;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

// ---------- Chinese display ----------
/** Pinyin coloured by tone. Accepts "nǐhǎo", "nǐ hǎo", "ni3 hao3" already converted to marks. */
export function Pinyin({ p, sandhiTones, class: cls }: { p: string; sandhiTones?: number[]; class?: string }) {
  useSettings();
  const parts: JSX.Element[] = [];
  let i = 0;
  for (const token of p.split(/(\s+|·|-|')/)) {
    if (!token) continue;
    if (/^(\s+|·|-|')$/.test(token)) { parts.push(<span key={parts.length}>{token}</span>); continue; }
    for (const syl of splitPinyinRun(token)) {
      const tone = sandhiTones?.[i] ?? unmark(syl)[1];
      parts.push(<span key={parts.length} class={toneClass(tone)}>{syl}</span>);
      i++;
    }
  }
  return <span class={'py ' + (cls || '')}>{parts}</span>;
}

/** Hanzi coloured per character by the tone of its syllable. */
export function ToneHanzi({ h, p, class: cls, style }: { h: string; p: string; class?: string; style?: string }) {
  const chars = [...h];
  const syl = p.split(/[\s·'-]+/).flatMap((t) => splitPinyinRun(t)).filter(Boolean);
  if (syl.length !== chars.length) return <span class={cls} style={style}>{h}</span>;
  return <span class={cls} style={style}>{chars.map((c, i) => <span key={i} class={toneClass(unmark(syl[i])[1])}>{c}</span>)}</span>;
}

export function SpeakBtn({ text, size = 'sm', label }: { text: string; size?: 'sm' | 'md'; label?: string }) {
  return (
    <button class={'btn ghost icon' + (size === 'sm' ? ' sm' : '')} title={label || L('Послушать', 'Listen')} aria-label={label || L('Послушать', 'Listen')}
      onClick={(e) => { e.stopPropagation(); if (!speak(text)) toast(L('В этом браузере нет китайского голоса. Откройте в Edge или Chrome.', 'No Chinese voice in this browser. Try Edge or Chrome.')); }}>
      <Icon name="sound" size={size === 'sm' ? 16 : 20} />
    </button>
  );
}

export const LEVEL_NAMES = ['', 'HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'HSK 5', 'HSK 6', 'HSK 7–9'];
export function LevelChip({ level, v2 }: { level: number; v2?: boolean }) {
  if (!level) return null;
  return <span class="chip lvl" style={`background:var(--l${level})`}>{v2 ? 'HSK 2.0 · ' + level : LEVEL_NAMES[level]}</span>;
}

/** Shows a word in the user's chosen script. */
export function useScript() { return useSettings().script; }
export const pickScript = (s: string, t: string) => (settings.get().script === 'trad' && t ? t : s);

// ---------- tutorial ----------
export interface TourStep { title: string; text: string }
export function Tour({ id, steps, open, onClose }: { id: string; steps: TourStep[]; open: boolean; onClose: () => void }) {
  const [i, setI] = useState(0);
  useEffect(() => { if (open) setI(0); }, [open]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setI((n) => Math.min(steps.length - 1, n + 1));
      if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, steps.length]);
  if (!open) return null;
  const close = () => { settings.set((s) => ({ ...s, seenTour: { ...s.seenTour, [id]: true } })); onClose(); };
  const s = steps[i];
  return (
    <Modal onClose={close} label={L('Обучение', 'Tutorial')}>
      <div class="tour">
        <div class="k">{L('Обучение', 'Tutorial')} · {i + 1} / {steps.length}</div>
        <h2>{s.title}</h2>
        <p>{s.text}</p>
        <div class="row">
          <div class="dots grow">{steps.map((_, n) => <i key={n} class={n === i ? 'on' : ''} />)}</div>
          {i > 0 && <button class="btn" onClick={() => setI(i - 1)}>{L('Назад', 'Back')}</button>}
          {i < steps.length - 1
            ? <button class="btn primary" onClick={() => setI(i + 1)}>{L('Дальше', 'Next')}</button>
            : <button class="btn primary" onClick={close}>{L('Начать', 'Start')}</button>}
        </div>
        <div class="tour-foot small muted"><span><kbd>←</kbd> <kbd>→</kbd> {L('листать', 'browse')} · <kbd>Esc</kbd> {L('закрыть', 'close')}</span>
          <button class="linklike" onClick={() => { settings.set((x) => ({ ...x, seenTour: Object.fromEntries(['map', 'sheets', 'deck', 'pinyin', 'numbers', 'names', 'zodiac', 'focus', 'daily', 'radicals', ...Object.keys(x.seenTour)].map((t) => [t, true])) })); onClose(); }}>{L('Больше не показывать обучение', "Don't show tutorials again")}</button></div>
      </div>
    </Modal>
  );
}

export function useTour(id: string): [boolean, (v: boolean) => void] {
  const [open, setOpen] = useState(() => !settings.get().seenTour[id]);
  return [open, setOpen];
}

export { hasChineseVoice };
