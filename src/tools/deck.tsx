import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { loadDict, loadHsk, segment, isHan, type Dict, type Hsk } from '../lib/data';
import { numberedToMarks } from '../lib/lookup';
import { L, Lf, known, persisted, setManyKnown, toggleKnown, useSettings, useStore, settings } from '../lib/store';
import { Icon, LEVEL_NAMES, Modal, Pinyin, Seg, Switch, Tour, copyText, download, toast, useTour } from '../ui/kit';
import { readFileText } from '../lib/files';

type Target = 'anki' | 'pleco' | 'quizlet' | 'csv';
interface DeckPrefs {
  text: string; target: Target; hideKnown: boolean; myLevel: number; particles: boolean; single: boolean; minCount: number;
  back: { pinyin: boolean; meaning: boolean; example: boolean; level: boolean; trad: boolean }; order: 'text' | 'freq' | 'level'; deckName: string;
}
const prefs = persisted<DeckPrefs>('dc.deck', {
  text: '', target: 'anki', hideKnown: true, myLevel: 0, particles: true, single: false, minCount: 1,
  back: { pinyin: true, meaning: true, example: true, level: true, trad: false }, order: 'text', deckName: 'Darhaal Chinese',
});
const PARTICLES = new Set(['的', '了', '吗', '呢', '吧', '啊', '着', '过', '地', '得', '么', '呀', '哦', '嘛', '啦']);
const SAMPLE = '学中文最难的往往不是汉字，而是一堆乱七八糟的工具。我们只想做一件事：让中文变得好读。遇到不认识的词，看一眼就行了，不用一直换来换去。今天多读一页，明天就多懂一点。';

interface Row { h: string; t: string; p: string; alts: string[]; ru: string; en: string; level: number; count: number; example: string; idx: number; include: boolean }

function sentences(text: string) { return text.split(/(?<=[。！？!?；;\n])/).map((s) => s.trim()).filter(Boolean); }

export function Deck() {
  const s = useSettings();
  const p = useStore(prefs);
  const k = useStore(known);
  const set = (patch: Partial<DeckPrefs>) => prefs.set((x) => ({ ...x, ...patch }));
  const [dict, setDict] = useState<Dict | null>(null);
  const [hsk, setHsk] = useState<Hsk | null>(null);
  const [stage, setStage] = useState<'input' | 'list'>('input');
  const [rows, setRows] = useState<Row[]>([]);
  const [filter, setFilter] = useState('');
  const [cursor, setCursor] = useState(0);
  const [review, setReview] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tour, setTour] = useTour('deck');
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { const f = () => setTour(true); window.addEventListener('dc:tour', f); return () => window.removeEventListener('dc:tour', f); }, []);
  useEffect(() => { loadHsk().then(setHsk); loadDict().then(setDict); }, []);

  const stats = useMemo(() => {
    const han = [...p.text].filter(isHan).length;
    const uniq = dict ? new Set(segment(p.text, dict).filter(isHan)).size : 0;
    return { han, uniq };
  }, [p.text, dict]);

  const analyse = async () => {
    if (!p.text.trim()) { toast(L('Вставьте текст', 'Paste some text')); return; }
    setBusy(true);
    const d = dict || (await loadDict());
    const h = hsk || (await loadHsk());
    const seg = segment(p.text, d);
    const sents = sentences(p.text);
    const map = new Map<string, Row>();
    seg.forEach((w, idx) => {
      if (!isHan(w)) return;
      const r = map.get(w);
      if (r) { r.count++; return; }
      const hw = h.wordMap.get(w) || (w.length === 1 ? h.charMap.get(w) : undefined);
      const entries = d.bySimp.get(w) || d.byTrad.get(w) || [];
      const lower = entries.filter((e) => e.p[0] === e.p[0].toLowerCase());
      const alts = [...new Set((lower.length ? lower : entries).map((e) => numberedToMarks(e.p)))];
      const e0 = lower[0] || entries[0];
      const py = hw?.p || (e0 ? numberedToMarks(e0.p) : '');
      const ctx = contextSense(w, seg[idx - 1] || '', seg[idx + 1] || '');
      map.set(w, {
        h: w, t: hw?.t || (e0 && e0.t !== w ? e0.t : ''), p: py, alts: alts.filter((a) => a.replace(/\s/g, '') !== py.replace(/\s/g, '')),
        ru: ctx?.ru || hw?.ru.slice(0, 2).join('; ') || e0?.ru || '', en: ctx?.en || hw?.en.slice(0, 2).join('; ') || e0?.en || '',
        level: hw?.l3 || 0, count: 1, example: sents.find((x) => x.includes(w)) || '', idx, include: true,
      });
    });
    setRows([...map.values()]);
    setStage('list');
    setCursor(0);
    setBusy(false);
  };

  const visible = useMemo(() => {
    let list = rows.filter((r) => {
      if (p.hideKnown && (k['w:' + r.h] || (r.h.length === 1 && k['c:' + r.h]))) return false;
      if (p.myLevel && r.level && r.level <= p.myLevel) return false;
      if (p.particles && PARTICLES.has(r.h)) return false;
      if (p.single && [...r.h].length === 1) return false;
      if (r.count < p.minCount) return false;
      if (filter && !(r.h.includes(filter) || r.p.replace(/\s/g, '').includes(filter.replace(/\s/g, '')) || (r.ru + r.en).toLowerCase().includes(filter.toLowerCase()))) return false;
      return true;
    });
    if (p.order === 'freq') list = [...list].sort((a, b) => b.count - a.count || a.idx - b.idx);
    if (p.order === 'level') list = [...list].sort((a, b) => (a.level || 9) - (b.level || 9) || a.idx - b.idx);
    return list;
  }, [rows, p, k, filter]);
  const chosen = visible.filter((r) => r.include);

  const meaningText = (r: Row) => (s.meaning === 'en' ? r.en || r.ru : s.meaning === 'both' ? [r.ru, r.en].filter(Boolean).join(' / ') : r.ru || r.en);
  const front = (r: Row) => (p.back.trad && r.t ? `${r.h}【${r.t}】` : r.h);
  const backHtml = (r: Row) => [
    p.back.pinyin && r.p, p.back.meaning && meaningText(r), p.back.example && r.example && r.example.replace(r.h, `<b>${r.h}</b>`), p.back.level && r.level && LEVEL_NAMES[r.level],
  ].filter(Boolean).join('<br>');

  const exportDeck = () => {
    const list = chosen;
    if (!list.length) return;
    const safe = (x: string) => x.replace(/[\t\n]/g, ' ');
    if (p.target === 'anki') {
      const lines = ['#separator:tab', '#html:true', `#deck:${p.deckName}`, '#columns:Front\tBack\tPinyin\tMeaning\tExample\tLevel',
        ...list.map((r) => [front(r), backHtml(r), r.p, meaningText(r), r.example, r.level ? LEVEL_NAMES[r.level] : ''].map(safe).join('\t'))];
      download(`${p.deckName}.txt`, lines.join('\n'));
      setDone('anki');
    } else if (p.target === 'pleco') {
      const lines = [`//${p.deckName}`, ...list.map((r) => [r.t ? `${r.h}[${r.t}]` : r.h, r.p.replace(/\s/g, ''), [meaningText(r), p.back.example ? r.example : ''].filter(Boolean).join(' — ')].map(safe).join('\t'))];
      download(`${p.deckName}-pleco.txt`, lines.join('\n'));
      setDone('pleco');
    } else if (p.target === 'quizlet') {
      const text = list.map((r) => `${front(r)}\t${[p.back.pinyin && r.p, p.back.meaning && meaningText(r)].filter(Boolean).join(' — ')}`.replace(/\n/g, ' ')).join('\n');
      copyText(text);
      setDone('quizlet');
    } else {
      const esc = (x: string) => '"' + x.replace(/"/g, '""') + '"';
      const lines = ['hanzi,traditional,pinyin,meaning,example,level,count', ...list.map((r) => [r.h, r.t, r.p, meaningText(r), r.example, r.level ? LEVEL_NAMES[r.level] : '', String(r.count)].map(esc).join(','))];
      download(`${p.deckName}.csv`, '﻿' + lines.join('\n'), 'text/csv;charset=utf-8');
      setDone('csv');
    }
  };

  // keyboard on the list
  useEffect(() => {
    if (stage !== 'list') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); exportDeck(); return; }
      if (tag === 'INPUT' || tag === 'TEXTAREA' || document.querySelector('.overlay')) return;
      const r = visible[cursor];
      if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); setCursor(Math.min(visible.length - 1, cursor + 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setCursor(Math.max(0, cursor - 1)); }
      else if (e.key === ' ' && r) { e.preventDefault(); setRows(rows.map((x) => (x.h === r.h ? { ...x, include: !x.include } : x))); }
      else if ((e.key === 'k' || e.key === 'л') && r) toggleKnown('w', r.h, true);
      else if (e.key === '/') { e.preventDefault(); (document.querySelector('.deck-filter') as HTMLInputElement)?.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, visible, cursor, rows, p]);
  useEffect(() => { document.querySelector('.deck-row.cur')?.scrollIntoView({ block: 'nearest' }); }, [cursor]);

  const openFile = async (f: File) => {
    try {
      setBusy(true);
      const text = await readFileText(f);
      set({ text });
      toast(Lf('Открыт файл {0}', 'Opened {0}', f.name));
    } catch (err) {
      toast(L('Не удалось прочитать файл: ', 'Could not read the file: ') + (err as Error).message);
    } finally { setBusy(false); }
  };

  const targets: { v: Target; label: string; hint: string }[] = [
    { v: 'anki', label: 'Anki', hint: L('Файл для импорта', 'Import file') },
    { v: 'pleco', label: 'Pleco', hint: L('Файл для импорта', 'Import file') },
    { v: 'quizlet', label: 'Quizlet', hint: L('Текст для вставки', 'Text to paste') },
    { v: 'csv', label: L('Другое', 'Other'), hint: 'CSV' },
  ];

  const steps = [
    { title: L('Текст — во флешкарты', 'Text into flashcards'), text: L('Вставьте любой китайский текст или откройте файл (TXT, Word, EPUB, HTML, субтитры). Ничего не отправляется в интернет.', 'Paste any Chinese text or open a file (TXT, Word, EPUB, HTML, subtitles). Nothing leaves your device.') },
    { title: L('Проверьте слова', 'Check the words'), text: L('Снимите галочку (пробел), чтобы убрать слово. Нажмите на пиньинь, чтобы выбрать другое чтение. «Знаю» (K) отправляет слово в известные навсегда.', 'Untick (Space) to drop a word. Click pinyin to pick another reading. “Know” (K) moves it to known for good.') },
    { title: L('Фильтры', 'Filters'), text: L('Уберите известные слова, ваши уровни HSK, частицы, односложные слова и редкие слова.', 'Hide known words, your HSK levels, particles, single characters and rare words.') },
    { title: L('Колода', 'Deck'), text: L('Выберите приложение и что будет на обороте карточки, затем скачайте колоду (Ctrl+Enter). Или учите прямо здесь.', 'Choose your app and what goes on the back, then download (Ctrl+Enter). Or study right here.') },
  ];

  if (stage === 'input') return (
    <div class="center-col deck-input" onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer?.files[0]; if (f) openFile(f); }}>
      <h2 class="deck-title">{L('Превратите китайский текст во флешкарты', 'Turn Chinese text into flashcards')}</h2>
      <p class="muted" style="text-align:center;margin-top:0">{L('Вставьте текст — каждое новое слово станет карточкой для приложения, в котором вы учите.', 'Paste text — every new word becomes a card for the app you study with.')}</p>
      <div class={'card deck-box' + (drag ? ' drag' : '')}>
        <textarea class="hz-sans" rows={7} placeholder={L('Вставьте китайский текст или перетащите сюда файл', 'Paste Chinese text or drop a file here')} value={p.text} onInput={(e) => set({ text: (e.target as HTMLTextAreaElement).value })} />
        <div class="row wrap deck-bar">
          <button class="btn sm" onClick={() => fileRef.current?.click()}><Icon name="file" size={14} />{L('Открыть файл', 'Open file')}</button>
          {!p.text && <button class="btn sm ghost" onClick={() => set({ text: SAMPLE })}>{L('Показать пример', 'Show an example')}</button>}
          {p.text && <button class="btn sm ghost" onClick={() => set({ text: '' })}>{L('Очистить', 'Clear')}</button>}
          <span class="grow" />
          <span class="small muted">{L('Иероглифов', 'Characters')}: {stats.han}{dict ? ` · ${L('разных слов', 'unique words')}: ${stats.uniq}` : ''}</span>
          <button class="btn primary" disabled={busy || !p.text.trim()} onClick={analyse}>{busy ? L('Ищу слова…', 'Finding words…') : L('Найти слова', 'Find words')} →</button>
        </div>
        <input ref={fileRef} type="file" hidden accept=".txt,.md,.srt,.ass,.vtt,.html,.htm,.docx,.epub,.csv,.json" onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) openFile(f); }} />
      </div>
      <p class="small muted" style="text-align:center">TXT, Word (.docx), EPUB, HTML, {L('субтитры', 'subtitles')} (SRT, ASS, VTT). {L('Файлы не покидают устройство.', 'Files never leave your device.')}</p>
      <div class="label">{L('Я учу в', 'I study in')}</div>
      <div class="target-pick">
        {targets.map((t) => <button key={t.v} class={p.target === t.v ? 'on' : ''} onClick={() => set({ target: t.v })}><b>{t.label}</b><span>{t.hint}</span></button>)}
      </div>
      <Tour id="deck" steps={steps} open={tour} onClose={() => setTour(false)} />
    </div>
  );

  const known1 = rows.filter((r) => k['w:' + r.h] || (r.h.length === 1 && k['c:' + r.h])).length;
  return (
    <div class="tool deck-tool">
      <aside class="no-print">
        <button class="btn sm" onClick={() => setStage('input')}><Icon name="back" size={14} />{L('Изменить текст', 'Edit text')}</button>
        <div class="small muted" style="margin:8px 0">{L('Слов в тексте', 'Words in text')}: {rows.length}</div>
        <div class="label">{L('Фильтры', 'Filters')}</div>
        <Switch checked={p.hideKnown} onChange={(hideKnown) => set({ hideKnown })}>{L('Убрать слова, которые я знаю', 'Hide words I know')} ({known1})</Switch>
        <div class="small" style="margin:6px 0 2px">{L('Мои уровни HSK (уже знаю)', 'My HSK levels (already known)')}</div>
        <select class="input" value={p.myLevel} onChange={(e) => set({ myLevel: +(e.target as HTMLSelectElement).value })}>
          <option value={0}>{L('Нет', 'None')}</option>
          {[1, 2, 3, 4, 5, 6].map((l) => <option key={l} value={l}>{L('HSK 1 – ', 'HSK 1 – ') + l}</option>)}
        </select>
        <Switch checked={p.particles} onChange={(particles) => set({ particles })}>{L('Убрать частицы (的, 了, 吗…)', 'Hide particles (的, 了, 吗…)')}</Switch>
        <Switch checked={p.single} onChange={(single) => set({ single })}>{L('Убрать слова из одного иероглифа', 'Hide single-character words')}</Switch>
        <div class="small" style="margin:6px 0 4px">{L('Встречается не реже', 'Appears at least')}</div>
        <Seg full value={p.minCount} onChange={(minCount) => set({ minCount })} options={[1, 2, 3, 5].map((n) => ({ v: n, label: n + '×' }))} />
        <div class="label">{L('Порядок', 'Order')}</div>
        <Seg full value={p.order} onChange={(order) => set({ order })} options={[{ v: 'text', label: L('Как в тексте', 'As in text') }, { v: 'freq', label: L('Частые', 'Frequent') }, { v: 'level', label: 'HSK' }]} />
        <div class="label">{L('Оборот карточки', 'Card back')}</div>
        {([['pinyin', L('Пиньинь', 'Pinyin')], ['meaning', L('Значение', 'Meaning')], ['example', L('Предложение из текста', 'Sentence from the text')], ['level', L('Уровень HSK', 'HSK level')], ['trad', L('Традиционное написание', 'Traditional form')]] as const).map(([key, label]) => (
          <Switch key={key} checked={p.back[key]} onChange={(v) => set({ back: { ...p.back, [key]: v } })}>{label}</Switch>
        ))}
        <div class="label">{L('Приложение', 'App')}</div>
        <Seg full value={p.target} onChange={(target) => set({ target })} options={targets.map((t) => ({ v: t.v, label: t.label }))} />
        <div class="label">{L('Название колоды', 'Deck name')}</div>
        <input class="input" value={p.deckName} onInput={(e) => set({ deckName: (e.target as HTMLInputElement).value })} />
        <div class="sheet-actions">
          <button class="btn primary grow" disabled={!chosen.length} onClick={exportDeck}>
            <Icon name={p.target === 'quizlet' ? 'copy' : 'download'} size={16} />
            {p.target === 'quizlet' ? L('Копировать для Quizlet', 'Copy for Quizlet') : `${L('Скачать для', 'Download for')} ${targets.find((t) => t.v === p.target)!.label}`} · {chosen.length}
          </button>
        </div>
        <div class="row wrap">
          <button class="btn sm" disabled={!chosen.length} onClick={() => setReview(true)}><Icon name="play" size={14} />{L('Учить здесь', 'Study here')}</button>
          <button class="btn sm" onClick={() => window.print()}><Icon name="print" size={14} />{L('Печать списка', 'Print list')}</button>
          <button class="btn sm" disabled={!chosen.length} onClick={() => { if (confirm(Lf('Отметить все {0} слов как известные?', 'Mark all {0} as known?', chosen.length))) setManyKnown('w', chosen.map((r) => r.h), true); }}>{L('Знаю все', 'Know all')}</button>
        </div>
      </aside>
      <main>
        <div class="deck-head no-print">
          <div class="search-box grow"><Icon name="search" size={16} /><input class="input deck-filter" placeholder={L('Поиск по словам', 'Search words')} value={filter} onInput={(e) => setFilter((e.target as HTMLInputElement).value)} /><kbd>/</kbd></div>
          <span class="small muted">{chosen.length} {L('из', 'of')} {visible.length} {L('в колоде', 'in deck')}</span>
        </div>
        <div class="deck-list">
          {visible.map((r, i) => (
            <div key={r.h} class={'deck-row' + (i === cursor ? ' cur' : '') + (r.include ? '' : ' off')} onClick={() => setCursor(i)}>
              <input type="checkbox" checked={r.include} aria-label={L('В колоду', 'Include')} onChange={() => setRows(rows.map((x) => (x.h === r.h ? { ...x, include: !x.include } : x)))} />
              <div class="deck-word">
                <span class="hz" style="font-size:26px">{settings.get().script === 'trad' && r.t ? r.t : r.h}</span>
                {r.t && settings.get().script !== 'trad' && <span class="hz muted" style="font-size:15px">{r.t}</span>}
              </div>
              <div class="grow" style="min-width:0">
                <div class="row wrap" style="gap:6px">
                  {r.alts.length ? (
                    <select class="py-select" value={r.p} title={L('Другие чтения', 'Other readings')} onChange={(e) => { const v = (e.target as HTMLSelectElement).value; setRows(rows.map((x) => (x.h === r.h ? { ...x, p: v, alts: [x.p, ...x.alts.filter((a) => a !== v)] } : x))); }}>
                      {[r.p, ...r.alts].map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                  ) : <Pinyin p={r.p} />}
                  {r.level > 0 && <span class="chip lvl" style={`background:var(--l${r.level})`}>{LEVEL_NAMES[r.level]}</span>}
                  {r.count > 1 && <span class="chip">×{r.count}</span>}
                </div>
                <div class="small">{meaningText(r) || <span class="muted">{L('нет в словаре', 'not in dictionary')}</span>}</div>
                {r.example && <div class="small muted ex hz-sans">{r.example.split(r.h).flatMap((part, j, arr) => (j < arr.length - 1 ? [part, <b key={j}>{r.h}</b>] : [part]))}</div>}
              </div>
              <button class="btn sm" onClick={(e) => { e.stopPropagation(); toggleKnown('w', r.h, true); }} title={L('Знаю (K)', 'Know (K)')}>{L('Знаю', 'Know')} <kbd>K</kbd></button>
            </div>
          ))}
          <div class="mobile-bar">
            <button class="btn" onClick={() => window.dispatchEvent(new Event('dc:panel'))}><Icon name="sliders" size={16} />{L('Фильтры', 'Filters')}</button>
            <button class="btn primary" disabled={!chosen.length} onClick={exportDeck}><Icon name={p.target === 'quizlet' ? 'copy' : 'download'} size={16} />{targets.find((t) => t.v === p.target)!.label} · {chosen.length}</button>
          </div>
          {!visible.length && <div class="empty">{L('Все слова отфильтрованы. Ослабьте фильтры слева.', 'Everything is filtered out. Relax the filters on the left.')}</div>}
        </div>
      </main>
      {review && <Review rows={chosen} meaning={meaningText} onClose={() => setReview(false)} />}
      {done && <ImportSteps target={done as Target} onClose={() => setDone(null)} />}
      <Tour id="deck" steps={steps} open={tour} onClose={() => setTour(false)} />
    </div>
  );
}

function ImportSteps({ target, onClose }: { target: Target; onClose: () => void }) {
  const text: Record<Target, string[]> = {
    anki: [L('Откройте Anki на компьютере.', 'Open Anki on your computer.'), L('Файл → Импорт и выберите скачанный .txt.', 'File → Import, pick the downloaded .txt.'), L('Колонки и колода подставятся сами (Anki 2.1.55+). Нажмите «Импорт».', 'Columns and deck are set automatically (Anki 2.1.55+). Click Import.')],
    pleco: [L('Перешлите файл на телефон.', 'Send the file to your phone.'), L('Pleco → Flashcards → Import/Export → Import Cards.', 'Pleco → Flashcards → Import/Export → Import Cards.'), L('Выберите файл; первая строка // задаёт категорию.', 'Pick the file; the first // line sets the category.')],
    quizlet: [L('Текст уже скопирован.', 'The text is already copied.'), L('Quizlet → Создать модуль → Импорт.', 'Quizlet → Create set → Import.'), L('Вставьте текст; разделитель — Tab, между карточками — новая строка.', 'Paste; separator Tab, new line between cards.')],
    csv: [L('Файл CSV в UTF-8 с заголовком.', 'A UTF-8 CSV file with a header row.'), L('Откройте в Excel, Google Таблицах или импортируйте в любое приложение карточек.', 'Open in Excel, Google Sheets or import into any flashcard app.')],
  };
  return (
    <Modal onClose={onClose} label={L('Как импортировать', 'How to import')}>
      <h2>{L('Готово! Как импортировать', 'Done! How to import')}</h2>
      <ol>{text[target].map((t, i) => <li key={i} style="margin:6px 0">{t}</li>)}</ol>
      <button class="btn primary" onClick={onClose}>{L('Понятно', 'Got it')}</button>
    </Modal>
  );
}

/** Built-in flashcard review: flip, then I knew it / again. */
function Review({ rows, meaning, onClose }: { rows: Row[]; meaning: (r: Row) => string; onClose: () => void }) {
  const [queue, setQueue] = useState(() => [...rows].sort(() => Math.random() - 0.5));
  const [flip, setFlip] = useState(false);
  const [right, setRight] = useState(0);
  const r = queue[0];
  const answer = (ok: boolean) => {
    if (ok) { setRight(right + 1); setQueue(queue.slice(1)); } else setQueue([...queue.slice(1), queue[0]]);
    setFlip(false);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === ' ') { e.preventDefault(); setFlip(true); }
      if (flip && (e.key === '1' || e.key === 'ArrowLeft')) answer(false);
      if (flip && (e.key === '2' || e.key === 'ArrowRight')) answer(true);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  return (
    <Modal onClose={onClose} label={L('Учить', 'Study')}>
      <div class="small muted">{L('Осталось', 'Left')}: {queue.length} · {L('верно', 'right')}: {right}</div>
      {r ? (
        <div class={'flash' + (flip ? ' flipped' : '')} onClick={() => setFlip(true)}>
          <div class="hz" style="font-size:64px">{r.h}</div>
          {flip ? <>
            <div style="font-size:20px"><Pinyin p={r.p} /></div>
            <div>{meaning(r)}</div>
            {r.example && <div class="small muted hz-sans">{r.example}</div>}
          </> : <div class="small muted">{L('Нажмите или пробел — перевернуть', 'Click or Space to flip')}</div>}
        </div>
      ) : <div class="empty"><h2>🎉 {L('Все слова пройдены', 'All done')}</h2></div>}
      {r && flip && <div class="row" style="margin-top:12px">
        <button class="btn grow" onClick={() => answer(false)}>{L('Ещё раз', 'Again')} <kbd>1</kbd></button>
        <button class="btn primary grow" onClick={() => answer(true)}>{L('Помню', 'Got it')} <kbd>2</kbd></button>
      </div>}
    </Modal>
  );
}

/**
 * Spoken senses that the first dictionary meanings miss. The dictionary lists 行 as "to walk; to go",
 * but in 看一眼就行了 or 不行 it means "OK, will do". Checked against the words right before and after.
 */
const CONTEXT_SENSES: { w: string; before?: string; after?: string; always?: boolean; ru: string; en: string }[] = [
  { w: '就', always: true, ru: 'сразу, уже; тогда; именно, только', en: 'then; at once; just; only' },
  { w: '行', before: '就不也都还可真挺很才', after: '了吗吧啊呀呢', ru: 'годится, можно; ладно', en: 'OK; all right; will do' },
  { w: '得', before: '我你他她们就还也都必', after: '', ru: 'нужно, придётся (děi)', en: 'must; have to (děi)' },
  { w: '对', before: '不', after: '了吗吧啊呀', ru: 'верно, правильно', en: 'right; correct' },
  { w: '好', before: '就', after: '了吧啊', ru: 'ладно, хорошо; готово', en: 'fine; OK; done' },
];

function contextSense(w: string, prev: string, next: string) {
  for (const c of CONTEXT_SENSES) {
    if (c.w !== w) continue;
    if (c.always) return c;
    const p = prev.slice(-1), n = next.slice(0, 1);
    // 得 only as "must" when a pronoun or adverb leads and a verb-ish word follows (not 到/了/很/不, which mark the complement)
    if (w === '得') { if (p && c.before!.includes(p) && n && !'到了很不得的'.includes(n) && /[\u4e00-\u9fff]/.test(n)) return c; continue; }
    if ((p && c.before?.includes(p)) || (n && c.after?.includes(n)) || (!n || /[。！？!?，,]/.test(n))) {
      if (w === '好' && !(p === '就' || '了吧啊'.includes(n))) continue;
      return c;
    }
  }
  return null;
}
