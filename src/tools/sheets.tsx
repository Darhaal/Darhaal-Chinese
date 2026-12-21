import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { loadDict, loadHsk, loadStroke, segment, isHan, type Hsk, type StrokeData } from '../lib/data';
import { lookup, meaningOf, type WordInfo } from '../lib/lookup';
import { L, Lf, known, persisted, useSettings, useStore } from '../lib/store';
import { unmark, splitPinyinRun } from '../lib/pinyin';
import { prepareRecogniser, recognise } from '../lib/handwriting';
import { Icon, LEVEL_NAMES, Modal, Pinyin, Seg, Switch, Tour, copyText, toast, useTour } from '../ui/kit';
import { GridLines, StrokeStatic, type GridKind } from '../ui/strokes';

interface SheetWord { h: string; trad: boolean }
interface SheetPrefs {
  words: SheetWord[]; type: 'words' | 'para'; para: string; grid: GridKind; hint: 'empty' | 'steps' | 'full'; paraHint: 'pinyin' | 'trace' | 'top';
  perRow: number; rows: number; pinyin: boolean; strokeSeq: boolean; model: boolean; trans: boolean; vocab: boolean; source: boolean;
  paper: 'a4' | 'letter'; orient: 'p' | 'l'; margin: number; title: string; toneColor: boolean;
}
const prefs = persisted<SheetPrefs>('dc.sheets', {
  words: [{ h: '你好', trad: false }, { h: '学习', trad: false }], type: 'words', para: '我喜欢学习中文。', grid: 'mi', hint: 'steps', paraHint: 'pinyin',
  perRow: 10, rows: 2, pinyin: true, strokeSeq: true, model: true, trans: true, vocab: true, source: true, paper: 'a4', orient: 'p', margin: 12, title: '', toneColor: false,
});

const PAPER = { a4: [210, 297], letter: [215.9, 279.4] };

function charPinyin(info: WordInfo | undefined, i: number): string {
  if (!info) return '';
  const syl = info.p.split(/[\s·'-]+/).flatMap((t) => splitPinyinRun(t)).filter(Boolean);
  return syl.length === [...info.h].length ? syl[i] : '';
}

export function Sheets() {
  const s = useSettings();
  const p = useStore(prefs);
  const set = (patch: Partial<SheetPrefs>) => prefs.set((x) => ({ ...x, ...patch }));
  const [tab, setTab] = useState<'words' | 'page'>('words');
  const [hsk, setHsk] = useState<Hsk | null>(null);
  const [infos, setInfos] = useState<Record<string, WordInfo>>({});
  const [strokes, setStrokes] = useState<Record<string, StrokeData | null>>({});
  const [q, setQ] = useState('');
  const [draw, setDraw] = useState(false);
  const [fromText, setFromText] = useState(false);
  const [zoom, setZoom] = useState(0.8);
  const [tour, setTour] = useTour('sheets');
  useEffect(() => { const f = () => setTour(true); window.addEventListener('dc:tour', f); return () => window.removeEventListener('dc:tour', f); }, []);
  useEffect(() => { loadHsk().then(setHsk); }, []);

  // words from a link: #/sheets?w=学习,中文
  useEffect(() => {
    const qs = new URLSearchParams(location.hash.split('?')[1] || '');
    const w = qs.get('w');
    if (w) {
      const list = w.split(',').filter(Boolean);
      prefs.set((x) => ({ ...x, type: 'words', words: [...list.map((h) => ({ h, trad: false })), ...x.words.filter((o) => !list.includes(o.h))].slice(0, 60) }));
      history.replaceState(null, '', '#/sheets');
    }
  }, []);

  const textChars = useMemo(() => (p.type === 'words' ? p.words.map((w) => w.h).join('') : p.para), [p.type, p.words, p.para]);

  // info + strokes for everything on the sheet
  useEffect(() => {
    let alive = true;
    const list = p.type === 'words' ? p.words.map((w) => w.h) : [...new Set([...p.para].filter(isHan))];
    (async () => {
      const next: Record<string, WordInfo> = {};
      for (const h of list) { if (!infos[h]) next[h] = await lookup(h, true); }
      if (p.type === 'para') {
        const d = await loadDict();
        for (const w of segment(p.para, d)) if (isHan(w) && !infos[w] && !next[w]) next[w] = await lookup(w, true);
      }
      if (alive && Object.keys(next).length) setInfos((o) => ({ ...o, ...next }));
    })();
    const chars = new Set<string>();
    for (const w of p.words) { for (const c of w.h) chars.add(c); }
    for (const c of p.para) if (isHan(c)) chars.add(c);
    for (const inf of Object.values(infos)) if (inf.t) for (const c of inf.t) chars.add(c);
    for (const c of chars) if (!(c in strokes)) loadStroke(c).then((d) => alive && setStrokes((o) => ({ ...o, [c]: d })));
    return () => { alive = false; };
  }, [textChars, infos]);

  const add = (h: string) => {
    h = h.trim();
    if (!h || !isHan(h)) return;
    if (p.words.some((w) => w.h === h)) { toast(L('Уже в списке', 'Already in the list')); return; }
    set({ words: [...p.words, { h, trad: s.script === 'trad' }], type: 'words' });
    setQ('');
  };

  const suggestions = useMemo(() => {
    if (!hsk || !q.trim()) return [];
    const qq = q.trim().toLowerCase();
    const latin = /^[a-zü\d\s]+$/i.test(qq);
    const base = unmark(qq.replace(/\s|\d/g, ''))[0];
    const all = [...hsk.words, ...hsk.chars.filter((c) => !hsk.wordMap.has(c.h))];
    const res = all.filter((it) => (latin ? unmark(it.p.replace(/\s/g, ''))[0].startsWith(base) || (qq.length > 2 && it.en.some((m) => m.toLowerCase().includes(qq))) : it.h.includes(qq) || it.ru.some((m) => m.toLowerCase().includes(qq))));
    res.sort((a, b) => (a.h === qq ? -1 : 0) - (b.h === qq ? -1 : 0) || (a.l3 || 9) - (b.l3 || 9) || a.f - b.f);
    return res.slice(0, 8);
  }, [q, hsk]);

  const addLevel = (lvl: number) => {
    if (!hsk) return;
    const k = known.get();
    const have = new Set(p.words.map((w) => w.h));
    const list = hsk.words.filter((w) => w.l3 === lvl && !k['w:' + w.h] && !have.has(w.h)).slice(0, 10);
    set({ words: [...p.words, ...list.map((w) => ({ h: w.h, trad: false }))], type: 'words' });
    toast(Lf('Добавлено {0} слов {1}', 'Added {0} {1} words', list.length, LEVEL_NAMES[lvl]));
  };

  const move = (i: number, d: number) => {
    const w = [...p.words];
    const j = i + d;
    if (j < 0 || j >= w.length) return;
    [w[i], w[j]] = [w[j], w[i]];
    set({ words: w });
  };

  const shareLink = () => copyText(location.href.split('#')[0] + '#/sheets?w=' + encodeURIComponent(p.words.map((w) => w.h).join(',')));

  const print = () => {
    let st = document.getElementById('page-style');
    if (!st) { st = document.createElement('style'); st.id = 'page-style'; document.head.appendChild(st); }
    const [w, h] = PAPER[p.paper];
    st.textContent = `@page { size: ${p.orient === 'p' ? w : h}mm ${p.orient === 'p' ? h : w}mm; margin: 0; }`;
    window.print();
  };

  const steps = [
    { title: L('Прописи за минуту', 'Practice sheets in a minute'), text: L('Добавьте слова, выберите сетку и подсказки, затем распечатайте или сохраните PDF.', 'Add words, pick a grid and hints, then print or save as PDF.') },
    { title: L('Слова', 'Words'), text: L('Ищите по иероглифу, пиньиню или значению, нарисуйте иероглиф мышью или пальцем, вставьте текст — слова найдутся сами. Можно добавить 10 новых слов нужного уровня HSK.', 'Search by hanzi, pinyin or meaning, draw a character with mouse or finger, or paste text. You can also add 10 new words of an HSK level.') },
    { title: L('Страница', 'Page'), text: L('Сетка 米字格, 田字格, квадрат или без сетки. Подсказки: пустые клетки, порядок черт по шагам или серый иероглиф для обводки. Режим «Абзац» превращает целый текст в пропись.', 'Grid 米字格, 田字格, square or none. Hints: empty cells, stroke order step by step, or grey characters to trace. Paragraph mode turns a whole text into a sheet.') },
    { title: L('Печать и PDF', 'Print and PDF'), text: L('«Печать» открывает системный диалог; чтобы получить файл, выберите «Сохранить как PDF». Ссылка сохраняет список слов.', 'Print opens the system dialog; choose “Save as PDF” to get a file. The link keeps your word list.') },
  ];

  return (
    <div class="tool sheets-tool">
      <aside class="no-print">
        <Seg full value={tab} onChange={setTab} options={[{ v: 'words', label: L('Слова', 'Words') }, { v: 'page', label: L('Страница', 'Page') }]} />
        {tab === 'words' && <>
          <div class="label">{L('Тип листа', 'Sheet type')}</div>
          <Seg full value={p.type} onChange={(type) => set({ type })} options={[{ v: 'words', label: L('Слова', 'Words') }, { v: 'para', label: L('Абзац', 'Paragraph') }]} />
          {p.type === 'words' ? <>
            <div class="label">{L('Добавить слова', 'Add words')}</div>
            <div class="row">
              <div class="search-box grow">
                <Icon name="search" size={16} />
                <input class="input" placeholder={L('Иероглиф, пиньинь, значение', 'Hanzi, pinyin, meaning')} value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { if (suggestions[0]) add(suggestions[0].h); else add(q); } }} />
              </div>
              <button class="btn icon" title={L('Нарисовать иероглиф', 'Draw a character')} aria-label={L('Нарисовать иероглиф', 'Draw a character')} onClick={() => setDraw(true)}><Icon name="pen" /></button>
            </div>
            {q && (
              <div class="results">
                {isHan(q) && !suggestions.some((x) => x.h === q.trim()) && <button class="result" onClick={() => add(q)}><Icon name="plus" size={16} /> {L('Добавить', 'Add')} «{q.trim()}»</button>}
                {suggestions.map((it) => (
                  <button key={it.kind + it.h} class="result" onClick={() => add(it.h)}>
                    <span class="hz" style="font-size:22px">{it.h}</span>
                    <span class="grow"><Pinyin p={it.p} /><br /><span class="small muted ell">{meaningOf({ ru: it.ru[0] || '', en: it.en[0] || '' })}</span></span>
                    {it.l3 ? <span class="small" style={`color:var(--l${it.l3});font-weight:700`}>{LEVEL_NAMES[it.l3]}</span> : null}
                  </button>
                ))}
              </div>
            )}
            <div class="row wrap" style="margin-top:8px">
              <button class="btn sm" onClick={() => setFromText(true)}><Icon name="file" size={14} />{L('Из текста', 'From text')}</button>
              <select class="btn sm" onChange={(e) => { const v = +(e.target as HTMLSelectElement).value; if (v) addLevel(v); (e.target as HTMLSelectElement).value = '0'; }}>
                <option value="0">{L('+10 новых слов HSK…', '+10 new HSK words…')}</option>
                {[1, 2, 3, 4, 5, 6, 7].map((l) => <option key={l} value={l}>{LEVEL_NAMES[l]}</option>)}
              </select>
            </div>
            <div class="row" style="margin-top:14px">
              <div class="label grow" style="margin:0">{L('Список слов', 'Word list')} ({p.words.length})</div>
              {p.words.length > 0 && <button class="btn sm ghost" onClick={() => { if (confirm(L('Очистить список?', 'Clear the list?'))) set({ words: [] }); }}><Icon name="trash" size={14} />{L('Очистить', 'Clear')}</button>}
            </div>
            <div class="sheet-list">
              {p.words.map((w, i) => {
                const inf = infos[w.h];
                return (
                  <div key={w.h} class="sheet-item">
                    <span class="hz" style="font-size:22px">{w.trad && inf?.t ? inf.t : w.h}</span>
                    <span class="grow ell small">{inf ? <><Pinyin p={inf.p} /> <span class="muted">{meaningOf(inf)}</span></> : '…'}</span>
                    {inf?.t && <button class="btn sm ghost" title={L('Упрощённые / традиционные', 'Simplified / traditional')} onClick={() => set({ words: p.words.map((x, j) => (j === i ? { ...x, trad: !x.trad } : x)) })}>{w.trad ? '繁' : '简'}</button>}
                    <button class="btn sm icon ghost" onClick={() => move(i, -1)} aria-label={L('Выше', 'Up')}><Icon name="up" size={14} /></button>
                    <button class="btn sm icon ghost" onClick={() => move(i, 1)} aria-label={L('Ниже', 'Down')}><Icon name="down" size={14} /></button>
                    <button class="btn sm icon ghost" onClick={() => set({ words: p.words.filter((_, j) => j !== i) })} aria-label={L('Удалить', 'Remove')}><Icon name="trash" size={14} /></button>
                  </div>
                );
              })}
              {!p.words.length && <div class="empty small">{L('Добавьте первое слово', 'Add your first word')}</div>}
            </div>
          </> : <>
            <div class="label">{L('Текст', 'Text')}</div>
            <textarea class="input hz-sans" rows={8} value={p.para} onInput={(e) => set({ para: (e.target as HTMLTextAreaElement).value })} placeholder={L('Вставьте китайский текст', 'Paste Chinese text')} />
            <div class="small muted">{L('Иероглифов', 'Characters')}: {[...p.para].filter(isHan).length}</div>
          </>}
        </>}
        {tab === 'page' && <>
          <div class="label">{L('Сетка', 'Grid')}</div>
          <div class="grid-pick">
            {(['mi', 'tian', 'square', 'none'] as GridKind[]).map((g) => (
              <button key={g} class={p.grid === g ? 'on' : ''} onClick={() => set({ grid: g })}>
                <svg viewBox="0 0 1024 1024" width="40" height="40"><GridLines kind={g === 'none' ? 'square' : g} color={g === 'none' ? 'transparent' : 'var(--ink-3)'} /><text x="512" y="700" font-size="560" text-anchor="middle" fill="var(--ink)" style="font-family:var(--hanzi)">字</text></svg>
                <span>{{ mi: '米字格', tian: '田字格', square: L('Квадрат', 'Square'), none: L('Без сетки', 'None') }[g]}</span>
              </button>
            ))}
          </div>
          <div class="label">{L('Подсказка', 'Hint')}</div>
          {p.type === 'words'
            ? <Seg full value={p.hint} onChange={(hint) => set({ hint })} options={[{ v: 'empty', label: L('Пустые', 'Empty') }, { v: 'steps', label: L('По чертам', 'Stroke steps') }, { v: 'full', label: L('Обводка', 'Trace') }]} />
            : <Seg full value={p.paraHint} onChange={(paraHint) => set({ paraHint })} options={[{ v: 'pinyin', label: L('Пиньинь', 'Pinyin') }, { v: 'trace', label: L('Обводка', 'Trace') }, { v: 'top', label: L('Текст сверху', 'Text on top') }]} />}
          <div class="label">{L('Строки и клетки', 'Rows and cells')}</div>
          <label class="small">{L('Клеток в строке', 'Cells per row')}: <b>{p.perRow}</b><input type="range" min="5" max="18" value={p.perRow} onInput={(e) => set({ perRow: +(e.target as HTMLInputElement).value })} /></label>
          <label class="small">{p.type === 'words' ? L('Строк на иероглиф', 'Rows per character') : L('Повторить строки', 'Repeat rows')}: <b>{p.rows}</b><input type="range" min="1" max="8" value={p.rows} onInput={(e) => set({ rows: +(e.target as HTMLInputElement).value })} /></label>
          <div class="label">{L('На листе', 'On the sheet')}</div>
          <Switch checked={p.pinyin} onChange={(pinyin) => set({ pinyin })}>{L('Полоса пиньиня', 'Pinyin strip')}</Switch>
          <Switch checked={p.toneColor} onChange={(toneColor) => set({ toneColor })}>{L('Пиньинь в цветах тонов', 'Tone-coloured pinyin')}</Switch>
          {p.type === 'words' && <>
            <Switch checked={p.strokeSeq} onChange={(strokeSeq) => set({ strokeSeq })}>{L('Порядок черт над строкой', 'Stroke order above')}</Switch>
            <Switch checked={p.model} onChange={(model) => set({ model })}>{L('Клетка-образец', 'Model cell')}</Switch>
            <Switch checked={p.trans} onChange={(trans) => set({ trans })}>{L('Перевод слов', 'Word meanings')}</Switch>
          </>}
          {p.type === 'para' && <>
            <Switch checked={p.source} onChange={(source) => set({ source })}>{L('Строка исходного текста', 'Source text line')}</Switch>
            <Switch checked={p.vocab} onChange={(vocab) => set({ vocab })}>{L('Словарик текста в конце', 'Vocabulary list at the end')}</Switch>
          </>}
          <div class="label">{L('Бумага', 'Paper')}</div>
          <div class="row">
            <Seg value={p.paper} onChange={(paper) => set({ paper })} options={[{ v: 'a4', label: 'A4' }, { v: 'letter', label: 'Letter' }]} />
            <Seg value={p.orient} onChange={(orient) => set({ orient })} options={[{ v: 'p', label: L('Книжная', 'Portrait') }, { v: 'l', label: L('Альбомная', 'Landscape') }]} />
          </div>
          <label class="small" style="display:block;margin-top:8px">{L('Поля', 'Margins')}: <b>{p.margin} {L('мм', 'mm')}</b><input type="range" min="6" max="25" value={p.margin} onInput={(e) => set({ margin: +(e.target as HTMLInputElement).value })} /></label>
          <div class="label">{L('Заголовок', 'Title')}</div>
          <input class="input" value={p.title} placeholder={L('Прописи по китайскому', 'Chinese practice sheet')} onInput={(e) => set({ title: (e.target as HTMLInputElement).value })} />
        </>}
        <div class="sheet-actions">
          <button class="btn primary grow" onClick={print}><Icon name="download" size={16} />{L('Сохранить в PDF', 'Save as PDF')}</button>
          <button class="btn" onClick={print}><Icon name="print" size={16} />{L('Печать', 'Print')}</button>
          <button class="btn icon" onClick={shareLink} title={L('Ссылка на этот список', 'Link to this list')} aria-label={L('Ссылка', 'Link')}><Icon name="share" size={16} /></button>
        </div>
      </aside>
      <main class="sheet-main">
        <div class="sheet-zoom no-print">
          <button class="btn sm icon" onClick={() => setZoom(Math.max(0.4, zoom - 0.1))} aria-label={L('Уменьшить', 'Zoom out')}><Icon name="minus" size={14} /></button>
          <span class="small">{Math.round(zoom * 100)}%</span>
          <button class="btn sm icon" onClick={() => setZoom(Math.min(1.6, zoom + 0.1))} aria-label={L('Увеличить', 'Zoom in')}><Icon name="plus" size={14} /></button>
        </div>
        <Pages p={p} infos={infos} strokes={strokes} zoom={zoom} />
        <div class="mobile-bar">
          <button class="btn" onClick={() => window.dispatchEvent(new Event('dc:panel'))}><Icon name="sliders" size={16} />{L('Слова и лист', 'Words & page')}</button>
          <button class="btn primary" onClick={print}><Icon name="download" size={16} />PDF</button>
        </div>
      </main>
      {draw && <DrawModal onClose={() => setDraw(false)} onPick={(c) => { add(c); }} />}
      {fromText && <FromTextModal onClose={() => setFromText(false)} onAdd={(list) => { const have = new Set(p.words.map((w) => w.h)); set({ type: 'words', words: [...p.words, ...list.filter((h) => !have.has(h)).map((h) => ({ h, trad: false }))] }); setFromText(false); }} />}
      <Tour id="sheets" steps={steps} open={tour} onClose={() => setTour(false)} />
    </div>
  );
}

// ---------- sheet rendering ----------
type Unit = { h: number; el: preact.JSX.Element; keep?: boolean };

function Cell({ size, grid, d, ch, mode, upto }: { size: number; grid: GridKind; d?: StrokeData | null; ch: string; mode: 'model' | 'ghost' | 'empty' | 'step'; upto?: number }) {
  return (
    <div class="cell" style={`width:${size}mm;height:${size}mm`}>
      <svg viewBox="0 0 1024 1024" width="100%" height="100%" style="position:absolute;inset:0"><GridLines kind={grid} color="#c9bfae" /></svg>
      {mode !== 'empty' && (d
        ? <div style="position:absolute;inset:4%"><StrokeStatic d={d} size={1000} upto={mode === 'step' ? upto : undefined} ghost={mode === 'step'} highlightLast={mode === 'step'} color={mode === 'ghost' ? '#cfc6b6' : '#1f1c18'} /></div>
        : <span class="hz cell-glyph" style={`font-size:${size * 0.78}mm;color:${mode === 'ghost' ? '#cfc6b6' : '#1f1c18'}`}>{ch}</span>)}
    </div>
  );
}

function PyStrip({ size, list, tone }: { size: number; list: string[]; tone: boolean }) {
  return (
    <div class="py-strip" style={`height:${size * 0.34}mm`}>
      {list.map((py, i) => <span key={i} style={`width:${size}mm;font-size:${Math.min(4.2, size * 0.2)}mm`} class={tone && py ? 'tone' + unmark(py)[1] : ''}>{py}</span>)}
    </div>
  );
}

function Pages({ p, infos, strokes, zoom }: { p: SheetPrefs; infos: Record<string, WordInfo>; strokes: Record<string, StrokeData | null>; zoom: number }) {
  useSettings();
  const [pw0, ph0] = PAPER[p.paper];
  const [pw, ph] = p.orient === 'p' ? [pw0, ph0] : [ph0, pw0];
  const cw = pw - p.margin * 2, chH = ph - p.margin * 2 - 16; // room for header/footer
  const size = cw / p.perRow;
  const units: Unit[] = [];
  const stripH = p.pinyin ? size * 0.34 : 0;

  if (p.type === 'words') {
    for (const w of p.words) {
      const inf = infos[w.h];
      const text = w.trad && inf?.t ? inf.t : w.h;
      const chars = [...text];
      units.push({ h: 9, keep: true, el: (
        <div class="sheet-word-head">
          <span class="hz" style="font-size:7mm">{text}</span>
          {inf && <Pinyin p={inf.p} class={p.toneColor ? '' : 'no-tone'} />}
          {p.trans && inf && <span class="sheet-trans">{meaningOf(inf)}</span>}
        </div>) });
      chars.forEach((ch, ci) => {
        const d = strokes[ch];
        const py = charPinyin(inf, ci);
        const n = d?.s.length || 0;
        if (p.strokeSeq && d) {
          const per = Math.floor(cw / 7.5);
          const rowsSeq = Math.ceil(n / per);
          units.push({ h: rowsSeq * 7.8 + 1, keep: true, el: (
            <div class="stroke-seq">{d.s.map((_, i) => <div key={i} class="seq-cell"><StrokeStatic d={d} size={1000} upto={i + 1} highlightLast /></div>)}</div>) });
        }
        // build all cells for this character, then cut into rows
        const cells: preact.JSX.Element[] = [];
        const total = p.perRow * p.rows;
        let i = 0;
        if (p.model) cells.push(<Cell key={i++} size={size} grid={p.grid} d={d} ch={ch} mode="model" />);
        if (p.hint === 'steps' && n) for (let s2 = 1; s2 <= n && cells.length < total; s2++) cells.push(<Cell key={i++} size={size} grid={p.grid} d={d} ch={ch} mode="step" upto={s2} />);
        while (cells.length < total) {
          const ghost = p.hint === 'full' || (p.hint === 'steps' && cells.length < p.perRow);
          cells.push(<Cell key={i++} size={size} grid={p.grid} d={d} ch={ch} mode={ghost ? 'ghost' : 'empty'} />);
        }
        for (let r = 0; r < p.rows; r++) {
          const rowCells = cells.slice(r * p.perRow, (r + 1) * p.perRow);
          units.push({ h: size + stripH, el: (
            <div>
              {p.pinyin && <PyStrip size={size} tone={p.toneColor} list={rowCells.map((_, j) => (j === 0 && r === 0 ? py : ''))} />}
              <div class="cell-row">{rowCells}</div>
            </div>) });
        }
      });
      units.push({ h: 3, el: <div style="height:3mm" /> });
    }
  } else {
    const chars = [...p.para.replace(/\s+/g, '')];
    // pinyin per character from the segmented words
    const pys: string[] = [];
    {
      let i = 0;
      const words = Object.keys(infos).sort((a, b) => b.length - a.length);
      while (i < chars.length) {
        const rest = chars.slice(i).join('');
        const w = words.find((x) => rest.startsWith(x));
        if (w) { [...w].forEach((_, j) => pys.push(charPinyin(infos[w], j))); i += [...w].length; } else { pys.push(''); i++; }
      }
    }
    const rowsCount = Math.ceil(chars.length / p.perRow);
    if (p.paraHint === 'top') {
      units.push({ h: Math.ceil(chars.length / Math.floor(cw / 6)) * (p.pinyin ? 11 : 8) + 4, el: (
        <div class="para-top">{chars.map((c, i) => <span key={i} class="pt"><small class={p.toneColor && pys[i] ? 'tone' + unmark(pys[i])[1] : ''}>{p.pinyin ? pys[i] : ''}</small><b class="hz">{c}</b></span>)}</div>) });
    }
    for (let r = 0; r < rowsCount; r++) {
      const seg = chars.slice(r * p.perRow, (r + 1) * p.perRow);
      for (let rep = 0; rep < p.rows; rep++) {
        const srcLine = p.source && rep === 0 && p.paraHint !== 'top';
        units.push({ h: size + stripH + (srcLine ? 5 : 0), el: (
          <div>
            {srcLine && <div class="src-line" style={`height:5mm`}>{seg.map((c, i) => <span key={i} style={`width:${size}mm`} class="hz">{c}</span>)}</div>}
            {p.pinyin && <PyStrip size={size} tone={p.toneColor} list={Array.from({ length: p.perRow }, (_, i) => (p.paraHint === 'top' ? '' : pys[r * p.perRow + i] || ''))} />}
            <div class="cell-row">{Array.from({ length: p.perRow }, (_, i) => {
              const ch = seg[i];
              const mode = !ch || p.paraHint !== 'trace' ? 'empty' : 'ghost';
              return <Cell key={i} size={size} grid={p.grid} d={ch ? strokes[ch] : undefined} ch={ch || ''} mode={mode as 'ghost' | 'empty'} />;
            })}</div>
          </div>) });
      }
    }
    if (p.vocab) {
      const ws = Object.values(infos).filter((w) => [...p.para].length && p.para.includes(w.h) && (w.ru || w.en));
      if (ws.length) {
        units.push({ h: 8, keep: true, el: <div class="sheet-word-head"><b>{L('Словарик', 'Vocabulary')}</b></div> });
        for (let i = 0; i < ws.length; i += 2) {
          units.push({ h: 6, el: <div class="vocab-row">{ws.slice(i, i + 2).map((w) => <span key={w.h}><b class="hz">{w.h}</b> <Pinyin p={w.p} class="no-tone" /> — {meaningOf(w)}</span>)}</div> });
        }
      }
    }
  }

  // paginate
  const pages: Unit[][] = [[]];
  let used = 0;
  units.forEach((u, i) => {
    const next = units[i + 1];
    const need = u.h + (u.keep && next ? next.h : 0);
    if (used + need > chH && pages[pages.length - 1].length) { pages.push([]); used = 0; }
    pages[pages.length - 1].push(u);
    used += u.h;
  });
  const title = p.title || L('Прописи по китайскому', 'Chinese practice sheet');
  const gridName = { mi: '米字格', tian: '田字格', square: L('квадрат', 'square'), none: '' }[p.grid];
  return (
    <div class="pages" style={`--z:${zoom}`}>
      {pages.map((units2, pi) => (
        <div key={pi} class="sheet-page" style={`width:${pw}mm;height:${ph}mm;padding:${p.margin}mm`}>
          <div class="sheet-head"><b>{title}</b><span>Darhaal Chinese · {gridName}</span></div>
          <div class="sheet-body">{units2.map((u, i) => <div key={i}>{u.el}</div>)}</div>
          <div class="sheet-foot">{title} · {L('Страница', 'Page')} {pi + 1} {L('из', 'of')} {pages.length}</div>
        </div>
      ))}
    </div>
  );
}

// ---------- draw a character ----------
function DrawModal({ onClose, onPick }: { onClose: () => void; onPick: (c: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<[number, number][][]>([]);
  const [cands, setCands] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const cur = useRef<[number, number][] | null>(null);
  useEffect(() => { prepareRecogniser().then(() => setReady(true)); }, []);
  const redraw = (list: [number, number][][]) => {
    const c = ref.current!; const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--line-2');
    ctx.setLineDash([6, 6]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(c.width / 2, 0); ctx.lineTo(c.width / 2, c.height); ctx.moveTo(0, c.height / 2); ctx.lineTo(c.width, c.height / 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--ink'); ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const s of list) { ctx.beginPath(); s.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
  };
  useEffect(() => { redraw(strokes); setCands(ready ? recognise(strokes, 12) : []); }, [strokes, ready]);
  const pos = (e: PointerEvent): [number, number] => { const r = ref.current!.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 300, ((e.clientY - r.top) / r.height) * 300]; };
  return (
    <Modal onClose={onClose} label={L('Нарисуйте иероглиф', 'Draw a character')}>
      <h2>{L('Нарисуйте иероглиф', 'Draw a character')}</h2>
      <p class="small muted">{L('Пишите черты по порядку. Чем точнее порядок, тем лучше угадывание.', 'Write strokes in order; correct order gives better results.')}</p>
      <canvas ref={ref} width={300} height={300} class="draw-pad"
        onPointerDown={(e) => { (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId); cur.current = [pos(e)]; }}
        onPointerMove={(e) => { if (!cur.current) return; cur.current.push(pos(e)); redraw([...strokes, cur.current]); }}
        onPointerUp={() => { if (cur.current && cur.current.length) setStrokes([...strokes, cur.current]); cur.current = null; }} />
      <div class="row" style="margin:8px 0">
        <button class="btn sm" onClick={() => setStrokes(strokes.slice(0, -1))} disabled={!strokes.length}>{L('Отменить черту', 'Undo stroke')}</button>
        <button class="btn sm" onClick={() => setStrokes([])} disabled={!strokes.length}>{L('Стереть', 'Clear')}</button>
        <span class="small muted">{L('Черт', 'Strokes')}: {strokes.length}</span>
      </div>
      <div class="cand-row">
        {!ready && <span class="small muted">{L('Готовлю распознавание…', 'Preparing recognition…')}</span>}
        {cands.map((c) => <button key={c} class="cand hz" onClick={() => { onPick(c); setStrokes([]); }}>{c}</button>)}
      </div>
    </Modal>
  );
}

function FromTextModal({ onClose, onAdd }: { onClose: () => void; onAdd: (list: string[]) => void }) {
  const [text, setText] = useState('');
  const [skipKnown, setSkipKnown] = useState(true);
  const [words, setWords] = useState<string[] | null>(null);
  const k = useStore(known);
  useEffect(() => {
    let alive = true;
    if (!text.trim()) { setWords(null); return; }
    loadDict().then((d) => {
      if (!alive) return;
      const list = [...new Set(segment(text, d).filter(isHan))];
      setWords(list);
    });
    return () => { alive = false; };
  }, [text]);
  const shown = (words || []).filter((w) => !skipKnown || !(k['w:' + w] || (w.length === 1 && k['c:' + w])));
  return (
    <Modal onClose={onClose} label={L('Слова из текста', 'Words from text')}>
      <h2>{L('Слова из текста', 'Words from text')}</h2>
      <textarea class="input hz-sans" rows={6} autoFocus placeholder={L('Вставьте китайский текст', 'Paste Chinese text')} value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
      <Switch checked={skipKnown} onChange={setSkipKnown}>{L('Пропустить слова, которые я знаю', 'Skip words I know')}</Switch>
      {words && <div class="small muted" style="margin:6px 0">{L('Найдено слов', 'Words found')}: {shown.length}</div>}
      <div class="chips-list" style="max-height:160px;overflow:auto">{shown.slice(0, 200).map((w) => <span key={w} class="chip hz" style="font-size:16px">{w}</span>)}</div>
      <button class="btn primary" style="margin-top:12px;width:100%" disabled={!shown.length} onClick={() => onAdd(shown)}>{L('Добавить', 'Add')} {shown.length}</button>
    </Modal>
  );
}
