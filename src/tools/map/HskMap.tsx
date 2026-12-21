import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { loadHsk, type Hsk, type Item } from '../../lib/data';
import { L, Lf, gloss, known, persisted, setManyKnown, toggleKnown, useSettings, useStore, settings } from '../../lib/store';
import { unmark } from '../../lib/pinyin';
import { Icon, LevelChip, LEVEL_NAMES, Modal, Pinyin, Seg, SpeakBtn, Switch, Tour, copyText, download, toast, useTour } from '../../ui/kit';
import { StrokeAnim } from '../../ui/strokes';
import { computeLayout, levelOf, type Cell, type Layout, type View } from './layout';
import { MapView } from './render';

interface MapPrefs { mode: 'c' | 'w'; version: 2 | 3; view: View; pinyin: boolean; hideKnown: boolean; toneTiles: boolean }
const prefs = persisted<MapPrefs>('dc.map', { mode: 'c', version: 3, view: 'islands', pinyin: true, hideKnown: false, toneTiles: false });

const classNames = () => [L('Существительные 名词', 'Nouns 名词'), L('Глаголы 动词', 'Verbs 动词'), L('Прилагательные 形容词', 'Adjectives 形容词'), L('Наречия 副词', 'Adverbs 副词'), L('Служебные 虚词', 'Function words 虚词'), L('Другие', 'Other')];

const norm = (s: string) => unmark(s.replace(/[\s·'-]/g, ''))[0];

export function HskMap() {
  const s = useSettings();
  const p = useStore(prefs);
  const k = useStore(known);
  const [hsk, setHsk] = useState<Hsk | null>(null);
  const [sel, setSel] = useState<Cell | null>(null);
  const [q, setQ] = useState('');
  const [levelFilter, setLevelFilter] = useState(0);
  const [practice, setPractice] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [tour, setTour] = useTour('map');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<MapView | null>(null);
  const progRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const pending = useRef<string | null>(null);
  // deep link: #/map?w=朋友 opens that word (or character) on the map
  useEffect(() => {
    const w = new URLSearchParams(location.hash.split('?')[1] || '').get('w');
    if (!w) return;
    pending.current = w;
    setP({ mode: [...w].length > 1 ? 'w' : 'c' });
    history.replaceState(null, '', '#/map');
  }, []);
  const setP = (patch: Partial<MapPrefs>) => prefs.set((x) => ({ ...x, ...patch }));

  useEffect(() => { loadHsk().then(setHsk); }, []);
  useEffect(() => { const f = () => setTour(true); window.addEventListener('dc:tour', f); return () => window.removeEventListener('dc:tour', f); }, []);

  const items = useMemo(() => (hsk ? (p.mode === 'c' ? hsk.chars : hsk.words).filter((it) => levelOf(it, p.version)) : []), [hsk, p.mode, p.version]);
  const layout = useMemo<Layout | null>(() => (hsk ? computeLayout(items, p.version, p.view, classNames()) : null), [items, p.view, s.ui]);
  const maxLevel = p.version === 3 ? 7 : 6;

  const matches = useMemo(() => {
    if (!layout || !q.trim()) return null;
    const qq = q.trim().toLowerCase();
    const qp = norm(qq);
    const latin = /^[a-zü\s\d:]+$/i.test(qq);
    const res: Cell[] = [];
    for (const c of layout.cells) {
      const it = c.item;
      if (it.h.includes(qq) || (it.t && it.t.includes(qq))) res.push(c);
      else if (latin && norm(it.p).startsWith(qp.replace(/[1-5]/g, ''))) res.push(c);
      else if (qq.length >= 2 && !latin && (it.ru.some((m) => m.toLowerCase().includes(qq)) || it.en.some((m) => m.toLowerCase().includes(qq)))) res.push(c);
      else if (qq.length >= 3 && latin && it.en.some((m) => m.toLowerCase().includes(qq))) res.push(c);
    }
    res.sort((a, b) => (a.item.h === qq ? -1 : 0) - (b.item.h === qq ? -1 : 0) || a.level - b.level || a.item.f - b.item.f);
    return res;
  }, [layout, q]);

  // create the canvas view once
  useEffect(() => {
    if (!canvasRef.current) return;
    const v = new MapView(canvasRef.current, { known: known.get(), selected: null, levelFilter: 0, hideKnown: p.hideKnown, showPinyin: p.pinyin, toneTiles: p.toneTiles, trad: s.script === 'trad', matches: null });
    viewRef.current = v;
    // keep the floating progress card from covering the top of the map when it fits or frames a level
    const card = progRef.current;
    const inset = () => { v.insetTop = card ? card.offsetTop + card.offsetHeight + 6 : 0; };
    inset();
    const ro = card ? new ResizeObserver(inset) : null;
    if (card) ro!.observe(card);
    return () => { ro?.disconnect(); v.destroy(); };
  }, [hsk]);
  useEffect(() => { viewRef.current?.readColors(); }, [s.theme, s.tones]);

  useEffect(() => {
    const v = viewRef.current;
    if (!v || !layout) return;
    v.setLayout(layout);
    let next: Cell | null = null;
    if (pending.current) { next = layout.cells.find((c) => c.item.h === pending.current) || null; pending.current = null; }
    else if (sel) next = layout.cells.find((c) => c.item.h === sel.item.h && c.item.kind === sel.item.kind) || null;
    setSel(next);
    if (next) setTimeout(() => v.focusCell(next!, 3.2), 50);
  }, [layout]);

  useEffect(() => {
    const v = viewRef.current;
    if (!v) return;
    Object.assign(v.state, { known: k, selected: sel, levelFilter, hideKnown: p.hideKnown, showPinyin: p.pinyin, toneTiles: p.toneTiles, trad: s.script === 'trad', matches: matches ? new Set(matches.slice(0, 400)) : null });
    v.onSelect = (c) => setSel(c);
    v.onHover = (c, sx, sy) => {
      const tip = tipRef.current;
      if (!tip) return;
      if (!c || c === sel) { tip.hidden = true; return; }
      const it = c.item;
      tip.replaceChildren();
      const h = document.createElement('b'); h.className = 'hz'; h.textContent = s.script === 'trad' && it.t ? it.t : it.h;
      const py = document.createElement('span'); py.className = 'tip-py'; py.textContent = it.p;
      const m = document.createElement('span'); m.className = 'tip-m'; m.textContent = gloss(it, 1);
      const lv = document.createElement('i'); lv.textContent = LEVEL_NAMES[levelOf(it, p.version)] || ''; lv.style.color = `var(--l${c.level})`;
      tip.append(h, py, lv, m);
      tip.hidden = false;
      const r = (v.layout!.size) * v.k * 1.3;
      const left = Math.min(Math.max(8, sx - 110), v.w - 228);
      const top = sy - r - 10 > 90 ? sy - r - 10 : sy + r + 10;
      tip.style.transform = `translate(${left}px, ${top}px) translateY(${sy - r - 10 > 90 ? '-100%' : '0'})`;
    };
    v.onToggle = (c) => { toggleKnown(c.item.kind, c.item.h); v.pulse(c); };
    v.draw();
    // hsk: the view is created only once the data has loaded; wire it up then, not on the next state change
  }, [hsk, k, sel, levelFilter, p, s.script, matches]);

  const select = (c: Cell | null, fly = true) => { setSel(c); if (c && fly) viewRef.current?.focusCell(c, 3.2); };

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || document.querySelector('.overlay')) return;
      const v = viewRef.current;
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus(); }
      else if ((e.key === 'k' || e.key === 'л') && sel) { toggleKnown(sel.item.kind, sel.item.h); v?.pulse(sel); }
      else if (e.key === '+' || e.key === '=') v?.zoomBy(1.4);
      else if (e.key === '-') v?.zoomBy(1 / 1.4);
      else if (e.key === '0') v?.fit();
      else if (e.key === 'Escape') setSel(null);
      else if (sel && layout && e.key.startsWith('Arrow')) {
        e.preventDefault();
        const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key] as number[];
        let best: Cell | null = null, bd = Infinity;
        for (const c of layout.cells) {
          const vx = c.x - sel.x, vy = c.y - sel.y;
          const along = vx * dx + vy * dy;
          if (along <= 1) continue;
          const d = along + Math.abs(vx * dy - vy * dx) * 2.5;
          if (d < bd) { bd = d; best = c; }
        }
        if (best) { setSel(best); const [sx, sy] = v!.toScreen(best.x, best.y); if (sx < 60 || sy < 60 || sx > v!.w - 60 || sy > v!.h - 60) v!.focusCell(best, v!.k); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sel, layout]);

  // progress
  const prog = useMemo(() => {
    const per = Array.from({ length: maxLevel + 1 }, () => ({ n: 0, k: 0 }));
    for (const it of items) { const l = levelOf(it, p.version); per[l].n++; if (k[it.kind + ':' + it.h]) per[l].k++; }
    const n = per.reduce((s2, x) => s2 + x.n, 0), kk = per.reduce((s2, x) => s2 + x.k, 0);
    return { per, n, k: kk };
  }, [items, k, p.version]);

  const goLevel = (l: number) => {
    setLevelFilter(levelFilter === l ? 0 : l);
    const v = viewRef.current;
    if (!v || !layout || levelFilter === l) { v?.fit(); return; }
    v.frameCells(layout.cells.filter((c) => c.level === l));
  };

  const openWord = (w: string, kind: 'c' | 'w') => {
    if (kind === p.mode) { const c = layout?.cells.find((x) => x.item.h === w); if (c) select(c); return; }
    pending.current = w;
    setP({ mode: kind });
  };

  const exportProgress = () => {
    const rows = items.filter((it) => k[it.kind + ':' + it.h]).map((it) => [it.h, it.t, it.p, LEVEL_NAMES[levelOf(it, p.version)]].join('\t'));
    download(`darhaal-hsk${p.version}-${p.mode === 'c' ? 'chars' : 'words'}-known.txt`, rows.join('\n'));
  };

  const steps = [
    { title: L('Добро пожаловать на карту HSK', 'Welcome to the HSK Map'), text: L('Каждая плитка — иероглиф или слово HSK. Каждый уровень — свой остров архипелага, районы острова — классы слов. Есть ещё виды «Мандала» и «Блоки».', 'Every tile is an HSK character or word. Each level is an island, its regions are word classes. Two more views: Mandala and Blocks.') },
    { title: L('Отмечайте, что знаете', 'Mark what you know'), text: L('Нажмите на плитку, чтобы открыть карточку, и «Я знаю». Двойной клик или клавиша K отмечает сразу. Карта наполняется цветом.', 'Click a tile to open its card and press “I know it”. Double-click or K marks it at once. The map fills with colour.') },
    { title: L('Двигайте и приближайте', 'Pan and zoom'), text: L('Колесо мыши или щипок — масштаб, перетаскивание — перемещение. Стрелки переходят к соседней плитке, 0 показывает всю карту.', 'Wheel or pinch to zoom, drag to move. Arrow keys step to the next tile, 0 shows the whole map.') },
    { title: L('Слова и иероглифы, HSK 3.0 и 2.0', 'Words and characters, HSK 3.0 and 2.0'), text: L('Слева переключите режим, версию HSK, вид карты, пиньинь на плитках и традиционное написание.', 'On the left switch the mode, HSK version, map view, pinyin on tiles and traditional script.') },
    { title: L('Поиск', 'Search'), text: L('Нажмите / и ищите по иероглифу, пиньиню (можно без тонов) или значению на русском и английском.', 'Press / and search by hanzi, pinyin (tones optional) or meaning in Russian or English.') },
    { title: L('Прогресс сохраняется', 'Progress is saved'), text: L('Всё хранится на этом устройстве и общее для всех инструментов: известные слова не попадут в карточки. Резервная копия — в настройках.', 'Everything stays on this device and is shared by all tools: known words are skipped by the deck generator. Back up in settings.') },
  ];

  return (
    <div class={'tool map-tool' + (panelOpen ? '' : ' panel-closed')}>
      <aside class="no-print">
        <div class="seg full" style="margin-bottom:10px">
          <button class={p.mode === 'w' ? 'on' : ''} onClick={() => setP({ mode: 'w' })}>{L('Слова', 'Words')}</button>
          <button class={p.mode === 'c' ? 'on' : ''} onClick={() => setP({ mode: 'c' })}>{L('Иероглифы', 'Characters')}</button>
        </div>
        <p class="small muted" style="margin:0 0 10px">{p.mode === 'c'
          ? L('Иероглифы HSK, каждый на своём уровне официального списка.', 'HSK characters, each at its level of the official list.')
          : L('Все слова HSK; плитка — одно слово.', 'All HSK words; one tile is one word.')}</p>
        <div class="search-box">
          <Icon name="search" size={16} />
          <input ref={searchRef} class="input" placeholder={L('Найти: 学, xue, учиться', 'Find: 学, xue, study')} value={q}
            onInput={(e) => setQ((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && matches?.[0]) select(matches[0]); if (e.key === 'Escape') { setQ(''); (e.target as HTMLInputElement).blur(); } }} />
          <kbd>/</kbd>
        </div>
        {matches && (
          <div class="results">
            <div class="small muted">{L('Найдено', 'Found')}: {matches.length}</div>
            {matches.slice(0, 40).map((c) => (
              <button key={c.item.h} class={'result' + (sel === c ? ' on' : '')} onClick={() => select(c)}>
                <span class="hz" style="font-size:22px">{s.script === 'trad' && c.item.t ? c.item.t : c.item.h}</span>
                <span class="grow"><Pinyin p={c.item.p} /><br /><span class="small muted ell">{meaning(c.item, 1)}</span></span>
                <LevelChip level={c.level} />
              </button>
            ))}
          </div>
        )}
        <div class="label">{L('Вид карты', 'Map view')}</div>
        <Seg full value={p.view} onChange={(view) => setP({ view })} options={[{ v: 'islands', label: <span class="row"><Icon name="globe" size={15} />{L('Архипелаг', 'Islands')}</span> }, { v: 'rings', label: <span class="row"><Icon name="target" size={15} />{L('Мандала', 'Mandala')}</span> }, { v: 'blocks', label: <span class="row"><Icon name="grid" size={15} />{L('Блоки', 'Blocks')}</span> }]} />
        <div class="label">{L('Версия HSK', 'HSK version')}</div>
        <Seg full value={p.version} onChange={(version) => { setLevelFilter(0); setP({ version }); }} options={[{ v: 3, label: 'HSK 3.0 (2021)' }, { v: 2, label: 'HSK 2.0' }]} />
        <div class="label">{L('Иероглифы', 'Script')}</div>
        <Seg full value={s.script} onChange={(script) => settings.set((x) => ({ ...x, script }))} options={[{ v: 'simp', label: L('Упрощённые 学', 'Simplified 学') }, { v: 'trad', label: L('Традиционные 學', 'Traditional 學') }]} />
        <div class="label">{L('Плитки', 'Tiles')}</div>
        <Switch checked={p.pinyin} onChange={(pinyin) => setP({ pinyin })}>{L('Пиньинь на плитках', 'Pinyin on tiles')}</Switch>
        <Switch checked={p.toneTiles} onChange={(toneTiles) => setP({ toneTiles })}>{L('Цвета тонов на плитках', 'Tone colours on tiles')}</Switch>
        <Switch checked={p.hideKnown} onChange={(hideKnown) => setP({ hideKnown })}>{L('Скрыть известные', 'Hide known')}</Switch>
        <div class="label">{L('Уровни', 'Levels')}</div>
        <div class="levels">
          {prog.per.map((x, l) => l > 0 && x.n > 0 && (
            <div key={l} class={'lvl-row' + (levelFilter === l ? ' on' : '')}>
              <button class="lvl-name" onClick={() => goLevel(l)} style={`--c:var(--l${l})`}>
                <span class="dot" />{p.version === 3 ? LEVEL_NAMES[l] : 'HSK ' + l}
                <span class="grow" />
                <span class="small muted">{x.k} / {x.n}</span>
              </button>
              <div class="bar"><i style={`width:${(x.k / x.n) * 100}%;background:var(--l${l})`} /></div>
              <div class="lvl-actions">
                <button class="btn sm ghost" onClick={() => { const list = items.filter((it) => levelOf(it, p.version) === l).map((it) => it.h); if (confirm(Lf('Отметить все {0} как известные?', 'Mark all {0} as known?', list.length))) setManyKnown(p.mode, list, true); }}>{L('Знаю все', 'Know all')}</button>
                <button class="btn sm ghost" onClick={() => { const list = items.filter((it) => levelOf(it, p.version) === l).map((it) => it.h); if (confirm(L('Снять все отметки этого уровня?', 'Clear all marks on this level?'))) setManyKnown(p.mode, list, false); }}>{L('Сбросить', 'Clear')}</button>
              </div>
            </div>
          ))}
        </div>
        <div class="row wrap" style="margin-top:12px">
          <button class="btn sm primary" onClick={() => setPractice(true)}><Icon name="play" size={15} />{L('Практика', 'Practice')}</button>
          <button class="btn sm" onClick={() => { const pool = (layout?.cells || []).filter((c) => !k[c.item.kind + ':' + c.item.h] && (!levelFilter || levelOf(c.item, p.version) === levelFilter)); if (pool.length) select(pool[Math.floor(Math.random() * pool.length)]); }}><Icon name="shuffle" size={15} />{L('Случайный', 'Random')}</button>
          <button class="btn sm" onClick={exportProgress}><Icon name="download" size={15} />{L('Список известных', 'Known list')}</button>
        </div>
        <p class="small muted" style="margin-top:14px">{L('Двойной клик по плитке — «знаю». Клавиши: / поиск, K знаю, стрелки, + − 0.', 'Double-click a tile to mark it. Keys: / search, K know, arrows, + − 0.')}</p>
      </aside>
      <main class="map-main">
        <button class="btn sm icon panel-toggle no-print" onClick={() => setPanelOpen(!panelOpen)} aria-label={L('Панель', 'Panel')}><Icon name={panelOpen ? 'back' : 'list'} size={15} /></button>
        <div class="map-canvas"><canvas ref={canvasRef} aria-label={L('Карта HSK', 'HSK map')} /><div ref={tipRef} class="map-tip" hidden /></div>
        {!hsk && <div class="map-loading">{L('Загружаю 14 000 слов…', 'Loading 14,000 words…')}</div>}
        <div ref={progRef} class="progress-card card">
          <div class="small"><b>{L('Знаю', 'I know')} {prog.k} {L('из', 'of')} {prog.n}</b> {p.mode === 'c' ? L('иероглифов', 'characters') : L('слов', 'words')} ({fmtPct(prog.k, prog.n)})</div>
          <div class="stack-bar">{prog.per.map((x, l) => l > 0 && <i key={l} style={`flex:${x.n};background:linear-gradient(90deg,var(--l${l}) ${x.n ? (x.k / x.n) * 100 : 0}%,color-mix(in srgb,var(--l${l}) 22%,transparent) 0)`} />)}</div>
          <div class="lvl-chips">
            <button class={'lchip' + (levelFilter === 0 ? ' on' : '')} onClick={() => { setLevelFilter(0); viewRef.current?.fit(); }}>{L('Все', 'All')}</button>
            {prog.per.map((x, l) => l > 0 && x.n > 0 && (
              <button key={l} class={'lchip' + (levelFilter === l ? ' on' : '')} style={`--c:var(--l${l})`} onClick={() => goLevel(l)}>
                <b>{p.version === 3 ? LEVEL_NAMES[l].replace('HSK ', '') : l}</b><span>{fmtPct(x.k, x.n)}</span>
              </button>
            ))}
          </div>
        </div>
        <div class="zoom-ctl no-print">
          <button class="btn icon" onClick={() => viewRef.current?.zoomBy(1.5)} aria-label={L('Приблизить', 'Zoom in')}><Icon name="plus" /></button>
          <button class="btn icon" onClick={() => viewRef.current?.zoomBy(1 / 1.5)} aria-label={L('Отдалить', 'Zoom out')}><Icon name="minus" /></button>
          <button class="btn icon" onClick={() => viewRef.current?.fit()} aria-label={L('Вся карта', 'Fit map')} title={L('Вся карта (0)', 'Fit (0)')}><Icon name="fit" /></button>
          {sel && <button class="btn icon" onClick={() => viewRef.current?.focusCell(sel, 4)} aria-label={L('К выбранной', 'To selection')}><Icon name="target" /></button>}
        </div>
        {sel && hsk && <Detail cell={sel} hsk={hsk} version={p.version} onClose={() => setSel(null)} onOpen={openWord} onToggle={() => { toggleKnown(sel.item.kind, sel.item.h); viewRef.current?.pulse(sel); }} known={!!k[sel.item.kind + ':' + sel.item.h]} />}
      </main>
      <Tour id="map" steps={steps} open={tour} onClose={() => setTour(false)} />
      {practice && hsk && <Practice items={(layout?.cells || []).map((c) => c.item).filter((it) => !levelFilter || levelOf(it, p.version) === levelFilter)} version={p.version} onClose={() => setPractice(false)} onShow={(h) => { const c = layout?.cells.find((x) => x.item.h === h); if (c) select(c); }} />}
    </div>
  );
}

export function meaning(it: Item, max = 3): string {
  const m = settings.get().meaning;
  const ru = it.ru.slice(0, max).join('; '), en = it.en.slice(0, max).join('; ');
  if (m === 'en') return en || ru;
  if (m === 'both') return [ru, en].filter(Boolean).join(' · ');
  return ru || en;
}

function Meanings({ it }: { it: Item }) {
  const m = useSettings().meaning;
  const block = (list: string[], tag: string) => list.length > 0 && (
    <div class="meanings">
      {m === 'both' && <div class="label" style="margin:8px 0 2px">{tag}</div>}
      <ol>{list.map((x, i) => <li key={i}>{x}</li>)}</ol>
    </div>
  );
  return <>{(m === 'ru' || m === 'both') && block(it.ru.length ? it.ru : it.en, 'RU')}{(m === 'en' || m === 'both') && block(it.en.length ? it.en : it.ru, 'EN')}</>;
}

function Detail({ cell, hsk, version, onClose, onOpen, onToggle, known: isK }: {
  cell: Cell; hsk: Hsk; version: 2 | 3; onClose: () => void; onOpen: (h: string, kind: 'c' | 'w') => void; onToggle: () => void; known: boolean;
}) {
  const s = useSettings();
  const k = useStore(known);
  const it = cell.item;
  const main = s.script === 'trad' && it.t ? it.t : it.h;
  const other = s.script === 'trad' ? (it.t ? it.h : '') : it.t;
  const words = useMemo(() => it.kind === 'c'
    ? hsk.words.filter((w) => levelOf(w, version) && w.h.includes(it.h)).sort((a, b) => levelOf(a, version) - levelOf(b, version) || a.f - b.f)
    : [], [it, version]);
  const parts = it.kind === 'w' ? [...it.h].map((c) => hsk.charMap.get(c)).filter(Boolean) as Item[] : [];
  const [more, setMore] = useState(false);
  const l3 = it.l3, l2 = it.l2;
  const cmp = l3 && l2 ? (l3 < l2 ? L('Легче в HSK 3.0', 'Easier in HSK 3.0') : l3 > l2 ? L('Сложнее в HSK 3.0', 'Harder in HSK 3.0') : L('Тот же уровень', 'Same level')) : !l2 ? L('Новое в HSK 3.0', 'New in HSK 3.0') : L('Нет в HSK 3.0', 'Not in HSK 3.0');
  return (
    <div class="detail card" role="dialog" aria-label={it.h}>
      <div class="row" style="align-items:flex-start">
        <div class="grow">
          <div class="hz detail-hz">{main}{other && <span class="muted" style="font-size:.5em"> ({other})</span>}</div>
          <div class="row" style="font-size:18px"><Pinyin p={it.p} /><SpeakBtn text={it.h} />{it.alt && <span class="small muted">{L('также', 'also')} {it.alt}</span>}</div>
        </div>
        <button class="btn ghost icon sm" onClick={onClose} aria-label={L('Закрыть', 'Close')}><Icon name="close" size={16} /></button>
      </div>
      <Meanings it={it} />
      <div class="label">{L('Уровень', 'Level')}</div>
      <div class="lvl-compare">
        <div class={version === 2 ? 'on' : ''}><span class="small muted">HSK 2.0</span><b>{l2 ? L('Уровень ', 'Level ') + l2 : '—'}</b></div>
        <div class={version === 3 ? 'on' : ''}><span class="small muted">HSK 3.0</span><b>{l3 ? LEVEL_NAMES[l3] : '—'}</b></div>
      </div>
      <div class="small muted" style="margin-top:4px">{cmp}</div>
      <button class={'btn ' + (isK ? '' : 'primary') + ' know-btn'} onClick={onToggle}><Icon name="check" size={16} />{isK ? L('Знаю ✓ — снять отметку', 'Known ✓ — undo') : L('Я это знаю', 'I know it')} <kbd>K</kbd></button>
      {it.kind === 'c' && (
        <div class="row" style="align-items:flex-start;gap:14px;margin-top:6px">
          <StrokeAnim ch={main} size={120} />
          <div class="small" style="display:grid;gap:4px">
            {it.sc ? <div><span class="muted">{L('Черт', 'Strokes')}:</span> {it.sc}</div> : null}
            {it.rad ? <div><span class="muted">{L('Ключ', 'Radical')}:</span> <a class="hz" style="font-size:18px" href={'#/radicals?r=' + encodeURIComponent(it.rad)}>{it.rad}</a></div> : null}
            {it.dec && [...it.dec.replace(/[⿰-⿿？]/g, '')].length > 1 ? (
              <div><span class="muted">{L('Состав', 'Parts')}:</span>{' '}
                {[...it.dec.replace(/[⿰-⿿？]/g, '')].map((c, i) => <button key={i} class={'part-chip hz' + (c === it.sem ? ' sem' : c === it.phon ? ' phon' : '')} onClick={() => hsk.charMap.has(c) && onOpen(c, 'c')} title={c === it.sem ? L('смысл', 'meaning') : c === it.phon ? L('звук', 'sound') : ''}>{c}</button>)}
              </div>
            ) : null}
            {it.etyT ? <div class="muted">{it.etyT === 'pictophonetic' ? L('Фоноидеограмма: одна часть даёт смысл, другая — звук', 'Phono-semantic: one part gives meaning, one gives sound') : it.etyT === 'pictographic' ? L('Пиктограмма: рисунок предмета', 'Pictograph: a picture of the thing') : L('Идеограмма: смысл из сочетания частей', 'Ideograph: meaning from combined parts')}</div> : null}
            {it.ety && s.meaning !== 'ru' ? <div class="muted">{it.ety}</div> : null}
            <a class="small" href={'#/sheets?w=' + encodeURIComponent(it.h)}>{L('Прописи для', 'Practice sheet for')} {it.h} →</a>
          </div>
        </div>
      )}
      {parts.length > 0 && <>
        <div class="label">{L('Иероглифы слова', 'Characters')}</div>
        <div class="chips-list">{parts.map((c) => <button key={c.h} class={'wchip' + (k['c:' + c.h] ? ' known' : '')} onClick={() => onOpen(c.h, 'c')}><span class="hz">{c.h}</span><Pinyin p={c.p} /></button>)}</div>
      </>}
      {words.length > 0 && <>
        <div class="label">{L('Слова с этим иероглифом', 'Words with this character')} ({words.length})</div>
        <div class="word-list">
          {(more ? words : words.slice(0, 12)).map((w) => (
            <button key={w.h} class={'wrow' + (k['w:' + w.h] ? ' known' : '')} onClick={() => onOpen(w.h, 'w')}>
              <span class="hz" style="font-size:19px">{s.script === 'trad' && w.t ? w.t : w.h}</span>
              <span class="grow ell"><Pinyin p={w.p} /> <span class="small muted">{meaning(w, 1)}</span></span>
              <span class="small" style={`color:var(--l${levelOf(w, version)});font-weight:700`}>{version === 3 ? LEVEL_NAMES[levelOf(w, version)].replace('HSK ', '') : levelOf(w, version)}</span>
            </button>
          ))}
          {words.length > 12 && !more && <button class="btn sm ghost" onClick={() => setMore(true)}>{L('Показать все', 'Show all')} ({words.length})</button>}
        </div>
      </>}
      <div class="row wrap" style="margin-top:10px">
        <button class="btn sm" onClick={() => copyText(`${it.h}\t${it.p}\t${meaning(it, 3)}`)}><Icon name="copy" size={14} />{L('Копировать', 'Copy')}</button>
        <button class="btn sm" onClick={() => { navigator.clipboard?.writeText(location.href.split('#')[0] + '#/map'); toast(L('Ссылка на карту скопирована', 'Map link copied')); }}><Icon name="share" size={14} />{L('Ссылка', 'Link')}</button>
      </div>
    </div>
  );
}

function Practice({ items, version, onClose, onShow }: { items: Item[]; version: number; onClose: () => void; onShow: (h: string) => void }) {
  const k = useStore(known);
  const [queue, setQueue] = useState<Item[]>(() => {
    const unknown = items.filter((it) => !k[it.kind + ':' + it.h]);
    const pool = unknown.length ? unknown : items;
    return [...pool].sort(() => Math.random() - 0.5).slice(0, 20);
  });
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState({ know: 0, again: 0 });
  const cur = queue[0];
  const next = (knowIt: boolean) => {
    if (!cur) return;
    if (knowIt) toggleKnown(cur.kind, cur.h, true);
    setDone((d) => (knowIt ? { ...d, know: d.know + 1 } : { ...d, again: d.again + 1 }));
    setQueue((qq) => (knowIt ? qq.slice(1) : [...qq.slice(1), qq[0]]));
    setShown(false);
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === ' ') { e.preventDefault(); setShown(true); }
      else if (shown && (e.key === 'k' || e.key === 'ArrowRight')) next(true);
      else if (shown && (e.key === 'r' || e.key === 'ArrowLeft')) next(false);
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  });
  return (
    <Modal onClose={onClose} label={L('Практика', 'Practice')}>
      <div class="row" style="justify-content:space-between"><b>{L('Практика', 'Practice')}</b><span class="small muted">{Lf('знаю {0} · повторить {1} · осталось {2}', 'known {0} · again {1} · left {2}', done.know, done.again, queue.length)}</span></div>
      {!cur ? (
        <div style="text-align:center;padding:24px 0">
          <div class="big-score">✓</div>
          <p>{L('Серия пройдена. Новые отметки уже на карте.', 'Round done. New marks are on the map.')}</p>
          <button class="btn primary" onClick={onClose}>{L('К карте', 'Back to the map')}</button>
        </div>
      ) : (
        <div style="text-align:center;padding:10px 0">
          <div class="small" style={`color:var(--l${cur.l3})`}>{LEVEL_NAMES[version === 2 ? 0 : cur.l3] || (version === 2 && cur.l2 ? 'HSK ' + cur.l2 : '')}</div>
          <div class="hz" style={`font-size:${[...cur.h].length > 2 ? 64 : 104}px;line-height:1.2`}>{cur.h}</div>
          {shown ? <>
            <div style="font-size:20px"><Pinyin p={cur.p} /> <SpeakBtn text={cur.h} /></div>
            <div>{gloss(cur, 2)}</div>
            <div class="quiz-opts">
              <button class="btn" onClick={() => next(false)}>↺ {L('Повторить', 'Again')} <kbd>R</kbd></button>
              <button class="btn primary" onClick={() => next(true)}><Icon name="check" size={16} />{L('Знаю', 'Know it')} <kbd>K</kbd></button>
            </div>
            <button class="btn sm ghost" style="margin-top:8px" onClick={() => { onShow(cur.h); onClose(); }}>{L('Показать на карте', 'Show on the map')}</button>
          </> : <button class="btn primary" style="margin-top:12px;min-width:200px" onClick={() => setShown(true)}>{L('Показать ответ', 'Show answer')} <kbd>Space</kbd></button>}
        </div>
      )}
    </Modal>
  );
}

/** 1 of 3000 shows as 0.03%, not 0%; whole numbers once the share is big enough to read. */
function fmtPct(k: number, n: number) {
  if (!n || !k) return '0%';
  const v = (k / n) * 100;
  if (v >= 100) return '100%';
  return (v < 1 ? +v.toPrecision(1) : v < 10 ? +v.toFixed(1) : Math.floor(v)) + '%';
}
