import { useEffect, useMemo, useState } from 'preact/hooks';
import { loadDict, loadHsk, segment, isHan, type Dict, type Hsk } from '../lib/data';
import { numberedToMarks } from '../lib/lookup';
import { L, persisted, useStore } from '../lib/store';
import { FINALS, INITIALS, IPA_OF_INITIAL, markSyllable, numbersToMarks, parseSyllable, sandhi, splitNumbered, splitPinyinRun, toIpa, toZhuyin, toneClass, unmark } from '../lib/pinyin';
import { speak } from '../lib/speech';
import { Icon, Modal, Seg, Switch, Tour, copyText, toast, useTour } from '../ui/kit';

type Fmt = 'marks' | 'numbers' | 'none' | 'zhuyin';
interface PyPrefs { tab: 'annotate' | 'tones' | 'sounds'; text: string; fmt: Fmt; layout: 'ruby' | 'line'; size: 'S' | 'M' | 'L'; sandhi: boolean; toneText: string; toneOut: Fmt | 'ipa'; color: boolean }
const prefs = persisted<PyPrefs>('dc.pinyin', { tab: 'annotate', text: '', fmt: 'marks', layout: 'ruby', size: 'M', sandhi: false, toneText: '', toneOut: 'marks', color: true });
const SAMPLE = '你好！我叫小明。我们一起学习中文吧，不要着急，一步一步来。';

interface Tok { w: string; syl: string[]; alts: string[][] } // syl: numbered syllables per char

function fmtSyl(num: string, f: Fmt | 'ipa', toneOverride?: number): string {
  const [base, t0] = splitNumbered(num);
  const t = toneOverride ?? t0;
  if (f === 'numbers') return base.replace('ü', 'v') + (t === 5 ? '5' : t);
  if (f === 'none') return base;
  if (f === 'zhuyin') return toZhuyin(base, t);
  if (f === 'ipa') return toIpa(base, t);
  return markSyllable(base, t);
}

export function PinyinTool() {
  const p = useStore(prefs);
  const set = (patch: Partial<PyPrefs>) => prefs.set((x) => ({ ...x, ...patch }));
  const [dict, setDict] = useState<Dict | null>(null);
  const [hsk, setHsk] = useState<Hsk | null>(null);
  const [overrides, setOverrides] = useState<Record<number, string[]>>({});
  const [pick, setPick] = useState<{ i: number; tok: Tok } | null>(null);
  const [tour, setTour] = useTour('pinyin');
  useEffect(() => { const f = () => setTour(true); window.addEventListener('dc:tour', f); return () => window.removeEventListener('dc:tour', f); }, []);
  useEffect(() => { loadDict().then(setDict); loadHsk().then(setHsk); }, []);
  useEffect(() => setOverrides({}), [p.text]);

  const toks = useMemo<Tok[]>(() => {
    if (!dict || !hsk) return [];
    return segment(p.text, dict).map((w) => {
      if (!isHan(w)) return { w, syl: [], alts: [] };
      const entries = (dict.bySimp.get(w) || dict.byTrad.get(w) || []).filter((e) => e.p.split(' ').length === [...w].length);
      const lower = entries.filter((e) => e.p[0] === e.p[0].toLowerCase());
      const hw = hsk.wordMap.get(w);
      let main: string[] | null = null;
      if (hw) {
        const syl = hw.p.split(/[\s·'-]+/).flatMap((t) => splitPinyinRun(t)).filter(Boolean);
        if (syl.length === [...w].length) main = syl.map((s) => { const [b, t] = unmark(s); return b + t; });
      }
      const alts = [...new Set((lower.length ? lower : entries).map((e) => e.p.toLowerCase()))].map((x) => x.split(' '));
      if (!main) main = alts[0] || [...w].map((c) => { const e = dict.bySimp.get(c)?.find((x) => x.p[0] === x.p[0].toLowerCase()); return e ? e.p.toLowerCase() : '?'; });
      return { w, syl: main, alts: alts.filter((a) => a.join(' ') !== main!.join(' ')) };
    });
  }, [p.text, dict, hsk]);

  // tone sandhi across the whole text
  const spoken = useMemo(() => {
    // sandhi works inside a phrase: punctuation and spaces break the run
    const out: number[] = [];
    let chars: string[] = [], tones: number[] = [];
    const flush = () => { out.push(...sandhi(chars, tones)); chars = []; tones = []; };
    toks.forEach((t, i) => {
      if (!t.syl.length) { flush(); return; }
      const syl = overrides[i] || t.syl;
      [...t.w].forEach((c, j) => { if (syl[j]) { chars.push(c); tones.push(splitNumbered(syl[j])[1]); } });
    });
    flush();
    return out;
  }, [toks, overrides]);

  const plain = (withHanzi: boolean) => {
    let n = 0;
    return toks.map((t, i) => {
      if (!t.syl.length) return t.w;
      const syl = overrides[i] || t.syl;
      const py = syl.map((s2) => fmtSyl(s2, p.fmt, p.sandhi ? spoken[n++] : (n++, undefined))).join(p.fmt === 'zhuyin' ? ' ' : '');
      return withHanzi ? `${t.w}(${py})` : py + ' ';
    }).join('').replace(/\s+([，。！？、,.!?])/g, '$1').trim();
  };
  const rubyHtml = () => {
    let n = 0;
    return toks.map((t, i) => {
      if (!t.syl.length) return t.w;
      const syl = overrides[i] || t.syl;
      return [...t.w].map((c, j) => `<ruby>${c}<rt>${fmtSyl(syl[j], p.fmt, p.sandhi ? spoken[n++] : (n++, undefined))}</rt></ruby>`).join('');
    }).join('');
  };

  const steps = [
    { title: L('Три инструмента для пиньиня', 'Three pinyin tools'), text: L('Пиньинь над китайским текстом, знаки тона из цифр и таблица всех слогов языка со звуком.', 'Pinyin over Chinese text, tone marks from numbers, and every syllable of the language with sound.') },
    { title: L('Как вам удобно', 'Your way'), text: L('Знаки тона, цифры, без тонов или чжуинь; над иероглифами или строкой. «Тоны в речи» показывают, как тоны меняются в живой речи (3-3, 不, 一).', 'Marks, numbers, no tones or zhuyin; above characters or as a line. “Tones in speech” shows how tones change when spoken (3-3, 不, 一).') },
    { title: L('Другое чтение', 'Another reading'), text: L('Нажмите на слово, чтобы выбрать другое чтение многозначного иероглифа. Скопируйте результат одним из трёх способов или распечатайте.', 'Click a word to choose another reading. Copy the result in three ways or print it.') },
  ];

  const sizes = { S: 20, M: 28, L: 38 };
  let n = 0;
  return (
    <div class="center-col pinyin-tool">
      <div class="no-print" style="display:flex;justify-content:center;margin-bottom:16px">
        <Seg value={p.tab} onChange={(tab) => set({ tab })} options={[{ v: 'annotate', label: L('Иероглифы → пиньинь', 'Hanzi → pinyin') }, { v: 'tones', label: L('Знаки тона', 'Tone marks') }, { v: 'sounds', label: L('Звуки', 'Sounds') }]} />
      </div>
      {p.tab === 'annotate' && <>
        <div class="card no-print" style="padding:6px">
          <textarea class="hz-sans plain-ta" rows={4} placeholder={L('Китайский текст', 'Chinese text')} value={p.text} onInput={(e) => set({ text: (e.target as HTMLTextAreaElement).value })} />
          <div class="row wrap" style="padding:6px;border-top:1px solid var(--line)">
            {!p.text && <button class="btn sm ghost" onClick={() => set({ text: SAMPLE })}>{L('Показать пример', 'Show an example')}</button>}
            {p.text && <button class="btn sm ghost" onClick={() => set({ text: '' })}>{L('Очистить', 'Clear')}</button>}
            <span class="grow" />
            {!dict && <span class="small muted">{L('Загружаю словарь…', 'Loading dictionary…')}</span>}
          </div>
        </div>
        <div class="row wrap no-print" style="margin:12px 0;gap:10px">
          <Seg value={p.fmt} onChange={(fmt) => set({ fmt })} options={[{ v: 'marks', label: 'pīn' }, { v: 'numbers', label: 'pin1' }, { v: 'none', label: 'pin' }, { v: 'zhuyin', label: 'ㄅㄆㄇ' }]} />
          <Seg value={p.layout} onChange={(layout) => set({ layout })} options={[{ v: 'ruby', label: L('Над иероглифами', 'Above hanzi') }, { v: 'line', label: L('Только пиньинь', 'Pinyin only') }]} />
          <Seg value={p.size} onChange={(size) => set({ size })} options={[{ v: 'S', label: 'S' }, { v: 'M', label: 'M' }, { v: 'L', label: 'L' }]} />
          <label class="row small" style="gap:6px"><input type="checkbox" checked={p.sandhi} onChange={(e) => set({ sandhi: (e.target as HTMLInputElement).checked })} />{L('Тоны в речи', 'Tones in speech')}</label>
          <label class="row small" style="gap:6px"><input type="checkbox" checked={p.color} onChange={(e) => set({ color: (e.target as HTMLInputElement).checked })} />{L('Цвета тонов', 'Tone colours')}</label>
        </div>
        <div class={'card annot' + (p.color ? '' : ' nocolor')} style={`font-size:${sizes[p.size]}px`}>
          {!p.text && <div class="empty">{L('Здесь появится пиньинь.', 'Pinyin will appear here.')}</div>}
          {p.layout === 'ruby' ? toks.map((t, i) => {
            if (!t.syl.length) return <span key={i} class="hz-sans">{t.w}</span>;
            const syl = overrides[i] || t.syl;
            return (
              <span key={i} class={'aw' + (t.alts.length ? ' poly' : '')} onClick={() => t.alts.length && setPick({ i, tok: t })} title={t.alts.length ? L('Есть другие чтения', 'Other readings') : undefined}>
                {[...t.w].map((c, j) => {
                  const orig = splitNumbered(syl[j] || '')[1];
                  const tone = p.sandhi ? spoken[n] : orig;
                  n++;
                  return <ruby key={j} class="hz"><span class={toneClass(tone)}>{c}</span><rt class={toneClass(tone) + (p.sandhi && tone !== orig ? ' changed' : '')}>{fmtSyl(syl[j] || '?', p.fmt, tone)}</rt></ruby>;
                })}
              </span>
            );
          }) : <div class="py-line">{toks.map((t, i) => {
            if (!t.syl.length) return <span key={i}>{t.w.replace(/[，]/g, ', ').replace(/[。]/g, '. ')}</span>;
            const syl = overrides[i] || t.syl;
            return <span key={i} class={'aw' + (t.alts.length ? ' poly' : '')} onClick={() => t.alts.length && setPick({ i, tok: t })}>{syl.map((s2, j) => { const tone = p.sandhi ? spoken[n] : splitNumbered(s2)[1]; n++; return <span key={j} class={toneClass(tone)}>{fmtSyl(s2, p.fmt, tone)}</span>; })}{' '}</span>;
          })}</div>}
        </div>
        {p.text && <div class="row wrap no-print" style="margin-top:12px">
          <button class="btn sm" onClick={() => copyText(plain(false))}><Icon name="copy" size={14} />{L('Копировать пиньинь', 'Copy pinyin')}</button>
          <button class="btn sm" onClick={() => copyText(plain(true))}><Icon name="copy" size={14} />{L('Иероглифы(пиньинь)', 'Hanzi(pinyin)')}</button>
          <button class="btn sm" onClick={async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([rubyHtml()], { type: 'text/html' }), 'text/plain': new Blob([plain(true)], { type: 'text/plain' }) })]); toast(L('Скопировано для Word и Google Docs', 'Copied for Word and Google Docs')); } catch { copyText(rubyHtml()); } }}><Icon name="copy" size={14} />{L('Для Word (ruby)', 'For Word (ruby)')}</button>
          <button class="btn sm" onClick={() => speak(p.text)}><Icon name="sound" size={14} />{L('Прочитать вслух', 'Read aloud')}</button>
          <button class="btn sm" onClick={() => window.print()}><Icon name="print" size={14} />{L('Печать', 'Print')}</button>
        </div>}
      </>}
      {p.tab === 'tones' && <ToneInput p={p} set={set} />}
      {p.tab === 'sounds' && <Sounds dict={dict} hsk={hsk} />}
      {pick && (
        <Modal onClose={() => setPick(null)} label={L('Чтение', 'Reading')}>
          <h2 class="hz">{pick.tok.w}</h2>
          <p class="small muted">{L('Выберите чтение для этого места текста.', 'Choose the reading for this spot.')}</p>
          {[pick.tok.syl, ...pick.tok.alts].map((a) => {
            const e = dict?.bySimp.get(pick.tok.w)?.find((x) => x.p.toLowerCase() === a.join(' '));
            return (
              <button key={a.join()} class="result" style="width:100%" onClick={() => { setOverrides({ ...overrides, [pick.i]: a }); setPick(null); }}>
                <b style="font-size:18px">{numberedToMarks(a.join(' '))}</b><span class="grow small muted">{e ? e.ru || e.en : ''}</span>
              </button>
            );
          })}
        </Modal>
      )}
      <Tour id="pinyin" steps={steps} open={tour} onClose={() => setTour(false)} />
    </div>
  );
}

function ToneInput({ p, set }: { p: PyPrefs; set: (x: Partial<PyPrefs>) => void }) {
  const out = useMemo(() => {
    const src = p.toneText;
    if (p.toneOut === 'marks') return numbersToMarks(src);
    return src.replace(/([a-zA-ZüÜ:]+)([1-5])?/g, (m, syl: string, t: string | undefined) => {
      const [base] = unmark(syl);
      if (!parseSyllable(base.replace(/v/g, 'ü'))) return m;
      const tone = t ? +t : unmark(syl)[1];
      return fmtSyl(base + tone, p.toneOut);
    });
  }, [p.toneText, p.toneOut]);
  return (
    <div>
      <div class="card" style="padding:6px">
        <textarea class="plain-ta" rows={4} placeholder="ni3 hao3, lv4 se4, zhong1 guo2 ren2" value={p.toneText} onInput={(e) => set({ toneText: (e.target as HTMLTextAreaElement).value })} />
      </div>
      <div class="row wrap" style="margin:8px 0">
        {!p.toneText && <button class="btn sm ghost" onClick={() => set({ toneText: 'Wo3 shi4 E2 guo2 ren2, wo3 xue2 Zhong1 wen2. lv4 nv3 lve4' })}>{L('Показать пример', 'Show an example')}</button>}
        <span class="small muted">{L('Пишите v вместо ü (lv4 → lǜ). Номер тона 1–4 после слога, 5 или ничего — нейтральный.', 'Type v for ü (lv4 → lǜ). Tone number 1–4 after each syllable, 5 or nothing for neutral.')}</span>
      </div>
      <div class="row wrap" style="margin-bottom:8px">
        {[1, 2, 3, 4].map((t) => <span key={t} class="chip" style="font-size:15px">{'āáǎà'[t - 1]} = a{t}</span>)}
      </div>
      <Seg value={p.toneOut} onChange={(toneOut) => set({ toneOut })} options={[{ v: 'marks', label: L('Знаки тонов', 'Tone marks') }, { v: 'numbers', label: L('Цифры', 'Numbers') }, { v: 'none', label: L('Без тонов', 'No tones') }, { v: 'zhuyin', label: L('Чжуинь', 'Zhuyin') }, { v: 'ipa', label: L('МФА', 'IPA') }]} />
      <div class="card annot" style="font-size:22px;margin-top:12px;min-height:90px;white-space:pre-wrap">{out || <span class="muted small">{L('Результат появится здесь по мере ввода.', 'The result appears as you type.')}</span>}</div>
      <button class="btn sm" style="margin-top:8px" disabled={!out} onClick={() => copyText(out)}><Icon name="copy" size={14} />{L('Копировать', 'Copy')}</button>
    </div>
  );
}

const GROUPS: { id: string; label: string; finals: string[] }[] = [
  { id: 'a', label: 'a o e', finals: ['a', 'o', 'e', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng', 'ong'] },
  { id: 'i', label: 'i', finals: ['i', '-i', 'ia', 'ie', 'iao', 'iu', 'ian', 'in', 'iang', 'ing', 'iong'] },
  { id: 'u', label: 'u', finals: ['u', 'ua', 'uo', 'uai', 'ui', 'uan', 'un', 'uang', 'ueng'] },
  { id: 'ü', label: 'ü', finals: ['ü', 'üe', 'üan', 'ün'] },
  { id: 'er', label: 'er', finals: ['er'] },
];

/** Spell a canonical (initial, final) pair the way pinyin writes it. */
function spell(i: string, f: string): string {
  if (f === '-i') return i + 'i';
  if (!i) {
    const Y: Record<string, string> = { i: 'yi', ia: 'ya', ie: 'ye', iao: 'yao', iu: 'you', ian: 'yan', in: 'yin', iang: 'yang', ing: 'ying', iong: 'yong', ü: 'yu', üe: 'yue', üan: 'yuan', ün: 'yun', u: 'wu', ua: 'wa', uo: 'wo', uai: 'wai', ui: 'wei', uan: 'wan', un: 'wen', uang: 'wang', ueng: 'weng' };
    return Y[f] || f;
  }
  if (/^[jqxy]$/.test(i) && f.startsWith('ü')) return i + 'u' + f.slice(1);
  return i + f;
}

function Sounds({ dict, hsk }: { dict: Dict | null; hsk: Hsk | null }) {
  const [group, setGroup] = useState('a');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  // valid syllables and an example character per tone
  const table = useMemo(() => {
    const ex = new Map<string, Map<number, string>>();
    if (!dict || !hsk) return ex;
    const add = (base: string, t: number, c: string, prio: boolean) => {
      if (!parseSyllable(base)) return;
      let m = ex.get(base);
      if (!m) { m = new Map(); ex.set(base, m); }
      if (prio || !m.has(t)) m.set(t, c);
    };
    for (const [s, list] of dict.bySimp) {
      if ([...s].length !== 1 || !isHan(s)) continue;
      for (const e of list) { if (e.p[0] !== e.p[0].toLowerCase() || e.p.includes(' ')) continue; const [b, t] = splitNumbered(e.p); if (b !== 'r' && b !== 'xx') add(b, t, s, false); }
    }
    for (const c of [...hsk.chars].reverse()) { const [b, t] = unmark(c.p); add(b, t, c.h, true); }
    return ex;
  }, [dict, hsk]);
  const count = table.size;
  const g = GROUPS.find((x) => x.id === group)!;
  const qBase = unmark(q.trim().toLowerCase().replace(/[1-5]$/, ''))[0].replace(/v/g, 'ü');
  const found = q && table.has(qBase) ? qBase : null;
  return (
    <div>
      <div class="row wrap" style="margin-bottom:10px">
        <b>{L('Таблица слогов', 'Syllable table')}</b><span class="small muted">{L('Слогов', 'Syllables')}: {count || '…'}</span>
        <span class="grow" />
        <div class="search-box" style="width:240px"><Icon name="search" size={16} /><input class="input" placeholder={L('Найти слог: zhuang, lü, xiong4', 'Find: zhuang, lü, xiong4')} value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} onKeyDown={(e) => { if (e.key === 'Enter' && found) setOpen(found); }} /></div>
      </div>
      {q && <div class="small" style="margin-bottom:8px">{found ? <button class="btn sm" onClick={() => setOpen(found)}>{found} →</button> : L('Такого слога нет', 'No such syllable')}</div>}
      <Seg value={group} onChange={setGroup} options={GROUPS.map((x) => ({ v: x.id, label: x.label }))} />
      <p class="small muted">{L('Каждая ячейка — один слог. Нажмите, чтобы услышать четыре тона.', 'Each cell is one syllable. Click to hear its tones.')}</p>
      <div class="syl-wrap">
        <table class="syl">
          <thead><tr><th>{L('Финаль', 'Final')}</th><th>∅</th>{INITIALS.map((i) => <th key={i}>{i}<small>[{IPA_OF_INITIAL[i]}]</small></th>)}</tr></thead>
          <tbody>
            {g.finals.map((f) => (
              <tr key={f}><th>{f === '-i' ? '-i' : f}</th>
                {['', ...INITIALS].map((i) => {
                  const sp = spell(i, f);
                  const ok = table.has(sp) && parseSyllable(sp)?.[0] === i;
                  return <td key={i}>{ok ? <button class={'syl-btn' + (found === sp ? ' hit' : '')} onClick={() => setOpen(sp)}>{sp}</button> : null}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && (
        <Modal onClose={() => setOpen(null)} label={open}>
          <h2>{open}</h2>
          <div class="small muted">{L('Инициаль', 'Initial')}: {parseSyllable(open)?.[0] || '∅'} · {L('Финаль', 'Final')}: {parseSyllable(open)?.[1]} · {L('чжуинь', 'zhuyin')}: {toZhuyin(open, 1)}</div>
          <div class="tone-grid">
            {[1, 2, 3, 4, 5].map((t) => {
              const c = table.get(open)?.get(t);
              if (!c) return null;
              return (
                <button key={t} class="tone-card" onClick={() => speak(c)}>
                  <span class={'big ' + toneClass(t)}>{markSyllable(open, t)}</span>
                  <span class="hz" style="font-size:26px">{c}</span>
                  <span class="small muted">{toZhuyin(open, t)} · {toIpa(open, t)}</span>
                  <span class="small"><Icon name="sound" size={13} /> {t === 5 ? L('нейтр.', 'neutral') : L('тон ', 'tone ') + t}</span>
                </button>
              );
            })}
          </div>
          <Switch checked={false} onChange={() => { [1, 2, 3, 4].forEach((t, i) => { const c = table.get(open)?.get(t); if (c) setTimeout(() => speak(c), i * 1100); }); }}>{L('Проиграть все тоны подряд', 'Play all tones in a row')}</Switch>
        </Modal>
      )}
      <p class="small muted">{L('Звук — голосом вашего браузера: в Edge и Chrome на Windows есть китайский голос.', 'Sound uses your browser voice: Edge and Chrome on Windows have a Chinese voice.')} {FINALS.length} {L('финалей', 'finals')}, {INITIALS.length} {L('инициалей', 'initials')}.</p>
    </div>
  );
}
