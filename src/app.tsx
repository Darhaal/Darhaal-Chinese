import { useEffect, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import { L, settings, useSettings, known, UI_LANGS, type UiLang } from './lib/store';
import { Icon, Modal, Seal, Seg, Switch, download, toast } from './ui/kit';
import { CATS, TOOLS, toolById, type ToolId } from './tools/registry';
import { hasChineseVoice } from './lib/speech';
import { HskMap } from './tools/map/HskMap';
import { Sheets } from './tools/sheets';
import { Deck } from './tools/deck';
import { PinyinTool } from './tools/pinyin';
import { Numbers } from './tools/numbers';
import { Names } from './tools/names';
import { Zodiac } from './tools/zodiac';
import { Focus } from './tools/focus';
import { Daily } from './tools/daily';
import { Radicals } from './tools/radicals';

const VIEWS: Record<ToolId, ComponentType> = {
  map: HskMap, sheets: Sheets, deck: Deck, pinyin: PinyinTool, numbers: Numbers, names: Names, zodiac: Zodiac, focus: Focus, daily: Daily, radicals: Radicals,
};

export function useRoute(): [string, string] {
  const parse = (): [string, string] => {
    const h = location.hash.replace(/^#\/?/, '');
    const [path, query = ''] = h.split('?');
    return [path.split('/')[0] || '', query];
  };
  const [r, setR] = useState(parse);
  useEffect(() => {
    const f = () => setR(parse());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return r;
}

function applyTheme() {
  const s = settings.get();
  const dark = s.theme === 'dark' || (s.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.tones = s.tones;
  document.documentElement.lang = s.ui;
}

export function App() {
  const s = useSettings();
  const [route] = useRoute();
  const [showSettings, setShowSettings] = useState(false);
  const [panel, setPanel] = useState(false);
  useEffect(() => { document.body.classList.toggle('panel-open', panel); }, [panel]);
  useEffect(() => setPanel(false), [route]);
  useEffect(() => { const f = () => setPanel((x) => !x); window.addEventListener('dc:panel', f); return () => window.removeEventListener('dc:panel', f); }, []);
  useEffect(applyTheme, [s.theme, s.tones, s.ui]);
  const tool = toolById(route);
  const View = tool ? VIEWS[tool.id] : null;
  useEffect(() => {
    document.title = tool ? `${tool.name()} · Darhaal Chinese` : 'Darhaal Chinese — ' + L('китайский без хаоса', 'Chinese without the chaos');
    window.scrollTo(0, 0);
  }, [route, s.ui]);
  return (
    <>
      <header class="topbar no-print">
        <a class="brand" href="#/" aria-label="Darhaal Chinese">
          <Seal />
          {!tool && <span>Darhaal <span style="color:var(--red)">Chinese</span><small>{L('Китайский без хаоса', 'Chinese without the chaos')}</small></span>}
        </a>
        {tool && <>
          <a class="btn ghost icon" href="#/" aria-label={L('Все инструменты', 'All tools')} title={L('Все инструменты', 'All tools')}><Icon name="grid" /></a>
          <h1>{tool.name()}</h1>
        </>}
        <div class="grow" />
        {tool?.panel && <button class={'btn ghost icon panel-btn' + (panel ? ' on' : '')} title={L('Параметры', 'Options')} aria-label={L('Параметры', 'Options')} aria-expanded={panel} onClick={() => setPanel(!panel)}><Icon name="sliders" /></button>}
        {tool && <button class="btn ghost icon" title={L('Обучение', 'Tutorial')} aria-label={L('Обучение', 'Tutorial')} onClick={() => window.dispatchEvent(new Event('dc:tour'))}><Icon name="bulb" /></button>}
        <button class="btn ghost icon" title={L('Настройки', 'Settings')} aria-label={L('Настройки', 'Settings')} onClick={() => setShowSettings(true)}><Icon name="gear" /></button>
      </header>
      <div class="page">{View ? <View key={route} /> : <Hub />}</div>
      {panel && <div class="panel-backdrop no-print" onClick={() => setPanel(false)} />}
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </>
  );
}

function SettingsModal({ onClose }: { onClose: () => void }) {
  const s = useSettings();
  const set = (patch: Partial<typeof s>) => settings.set((p) => ({ ...p, ...patch }));
  const exportAll = () => {
    const data = { app: 'darhaal-chinese', v: 1, exported: new Date().toISOString(), known: known.get(), settings: settings.get(),
      extra: Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dc.') && k !== 'dc.known' && k !== 'dc.settings').map((k) => [k, localStorage.getItem(k)])) };
    download('darhaal-chinese-progress.json', JSON.stringify(data, null, 1), 'application/json');
  };
  const importAll = () => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => {
      const f = inp.files?.[0]; if (!f) return;
      try {
        const d = JSON.parse(await f.text());
        if (d.app !== 'darhaal-chinese') throw new Error('bad file');
        known.set({ ...known.get(), ...d.known });
        for (const [k, v] of Object.entries(d.extra || {})) localStorage.setItem(k, v as string);
        toast(L('Прогресс загружен', 'Progress restored'));
      } catch { toast(L('Это не файл прогресса Darhaal Chinese', 'Not a Darhaal Chinese progress file')); }
    };
    inp.click();
  };
  const voice = hasChineseVoice();
  return (
    <Modal onClose={onClose} label={L('Настройки', 'Settings')}>
      <h2>{L('Настройки', 'Settings')}</h2>
      <div class="label">{L('Язык интерфейса', 'Interface language')}</div>
      <div class="lang-grid" role="radiogroup" aria-label="Language">
        {UI_LANGS.map((o) => (
          <button key={o.v} role="radio" aria-checked={s.ui === o.v} class={'lang-opt' + (s.ui === o.v ? ' on' : '')} lang={o.v} onClick={() => set({ ui: o.v })}>
            <Flag lang={o.v} /><span>{o.label}</span>
          </button>
        ))}
      </div>
      <div class="label">{L('Значения слов', 'Meanings')}</div>
      <Seg full value={s.meaning} onChange={(meaning) => set({ meaning })} options={[{ v: 'ru', label: L('Русский', 'Russian') }, { v: 'en', label: L('Английский', 'English') }, { v: 'both', label: L('Оба', 'Both') }]} />
      <div class="label">{L('Иероглифы', 'Characters')}</div>
      <Seg full value={s.script} onChange={(script) => set({ script })} options={[{ v: 'simp', label: L('Упрощённые 学', 'Simplified 学') }, { v: 'trad', label: L('Традиционные 學', 'Traditional 學') }]} />
      <div class="label">{L('Тема', 'Theme')}</div>
      <Seg full value={s.theme} onChange={(theme) => set({ theme })} options={[{ v: 'light', label: L('Светлая', 'Light') }, { v: 'dark', label: L('Тёмная', 'Dark') }, { v: 'auto', label: L('Как в системе', 'System') }]} />
      <div class="label">{L('Цвета тонов', 'Tone colours')}</div>
      <Seg full value={s.tones} onChange={(tones) => set({ tones })} options={[{ v: 'classic', label: L('Классика', 'Classic') }, { v: 'pleco', label: 'Pleco' }, { v: 'soft', label: L('Мягкие', 'Soft') }, { v: 'off', label: L('Без цвета', 'Off') }]} />
      <div class="row" style="margin-top:8px;font-size:18px">
        <span class="tone1">mā</span><span class="tone2">má</span><span class="tone3">mǎ</span><span class="tone4">mà</span><span class="tone5">ma</span>
      </div>
      <div class="label">{L('Озвучка', 'Speech')}</div>
      <div class="small muted">{voice ? L('Китайский голос найден.', 'A Chinese voice is available.') : L('Китайского голоса в этом браузере нет: озвучка заработает в Edge или Chrome на Windows.', 'No Chinese voice in this browser: speech works in Edge or Chrome.')}</div>
      <label class="small">{L('Скорость', 'Rate')}: {s.rate.toFixed(1)}
        <input type="range" min="0.5" max="1.2" step="0.1" value={s.rate} onInput={(e) => set({ rate: +(e.target as HTMLInputElement).value })} />
      </label>
      <div class="label">{L('Прогресс', 'Progress')}</div>
      <div class="small muted" style="margin-bottom:8px">{L('Всё хранится только на этом устройстве. Отмечено как известное: ', 'Everything stays on this device. Marked as known: ')}{Object.keys(known.get()).length}</div>
      <div class="row wrap">
        <button class="btn sm" onClick={exportAll}><Icon name="download" size={15} />{L('Сохранить в файл', 'Save to file')}</button>
        <button class="btn sm" onClick={importAll}><Icon name="upload" size={15} />{L('Загрузить из файла', 'Load from file')}</button>
      </div>
      <Switch checked={!Object.keys(s.seenTour).length} onChange={(v) => set({ seenTour: v ? {} : Object.fromEntries(TOOLS.map((t) => [t.id, true])) })}>
        {L('Показывать обучение при первом входе', 'Show tutorials on first visit')}
      </Switch>
    </Modal>
  );
}

function AppIcon({ id, size }: { id: ToolId; size?: number }) {
  const t = toolById(id)!;
  return <span class="app-icon" style={`background:${t.color}` + (size ? `;width:${size}px;height:${size}px;font-size:${size * 0.58}px` : '')}>{t.glyph}</span>;
}

function Hub() {
  useSettings();
  const [q, setQ] = useState('');
  const featured: { id: ToolId; kicker: string; title: string }[] = [
    { id: 'map', kicker: L('HSK с 1 по 9', 'HSK 1 to 9'), title: L('Все слова HSK на одной карте', 'Every HSK word on one map') },
    { id: 'sheets', kicker: L('Распечатайте сегодня', 'Print today'), title: L('Свои прописи за минуту', 'Your own practice sheets in a minute') },
    { id: 'names', kicker: L('Чаще всего делятся', 'Most shared'), title: L('Ваше имя по-китайски', 'Your name in Chinese') },
    { id: 'zodiac', kicker: L('Родились в январе или феврале?', 'Born in January or February?'), title: L('Возможно, вы не то животное', 'You may not be the animal you think') },
  ];
  const start: ToolId[] = ['map', 'sheets', 'deck', 'pinyin', 'names', 'zodiac'];
  const shown = TOOLS.filter((t) => !q || (t.name() + ' ' + t.short() + ' ' + t.long()).toLowerCase().includes(q.toLowerCase()));
  return (
    <div class="hub">
      <div class="hero">
        {featured.map((f) => {
          const t = toolById(f.id)!;
          return (
            <a key={f.id} class="hero-card" href={'#/' + f.id} style={`background:${t.color}`}>
              <span class="big">{t.glyph}</span>
              <span class="kicker">{f.kicker}</span>
              <h3>{f.title}</h3>
              <p>{t.name()} · {L('Открыть', 'Open')} →</p>
            </a>
          );
        })}
      </div>

      <div class="section-title">
        <h2>{L('Все инструменты', 'All tools')}</h2>
        <div style="width:min(320px,50%)"><input class="input" placeholder={L('Найти инструмент', 'Find a tool')} value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} /></div>
      </div>
      <p class="muted" style="margin-top:-6px">{L('Бесплатно, без регистрации, работает без интернета. Прогресс хранится на вашем устройстве.', 'Free, no account, works offline. Your progress stays on your device.')}</p>
      <div class="apps">
        {shown.map((t) => (
          <a key={t.id} class="app-tile" href={'#/' + t.id}>
            <AppIcon id={t.id} />
            <b>{t.name()}</b>
            <span>{t.short()}</span>
          </a>
        ))}
      </div>

      <div class="section-title"><h2>{L('Только начинаете? Начните здесь', 'Just starting? Start here')}</h2></div>
      <p class="muted" style="margin-top:-6px">{L('Шесть инструментов в том порядке, в каком они вам понадобятся.', 'Six tools in the order you will need them.')}</p>
      <div class="steps">
        {start.map((id, i) => {
          const t = toolById(id)!;
          return (
            <a key={id} class="card step" href={'#/' + id}>
              <span class="n">{i + 1}</span>
              <AppIcon id={id} size={48} />
              <span class="grow"><b>{t.name()}</b><br /><span class="small muted">{t.short()}</span></span>
              <span class="chev"><Icon name="back" size={16} /></span>
            </a>
          );
        })}
      </div>

      <div class="section-title"><h2>{L('Категории', 'Categories')}</h2></div>
      <div class="cats">
        {CATS.map((c) => (
          <div key={c.id} class="card cat">
            <h3>{c.name()}</h3>
            {TOOLS.filter((t) => t.cat === c.id).map((t) => (
              <a key={t.id} href={'#/' + t.id}><AppIcon id={t.id} size={34} /><span><b>{t.name()}</b><br /><span class="small muted">{t.long()}</span></span><span class="cat-go" aria-hidden="true">→</span></a>
            ))}
          </div>
        ))}
      </div>

      <footer class="footer">
        <div><b>Darhaal Chinese</b> · {L('открытый проект для некоммерческого использования', 'open source for non-commercial use')} (PolyForm Noncommercial 1.0.0).</div>
        <div>{L('Данные', 'Data')}: HSK 3.0 — {L('официальный стандарт GF0025-2021 через', 'official GF0025-2021 standard via')} ivankra/hsk30 (MIT); HSK 2.0 — drkameleon/complete-hsk-vocabulary (MIT);
          {' '}{L('английские значения', 'English meanings')} — CC-CEDICT (CC BY-SA 4.0); {L('русские значения', 'Russian meanings')} — {L('БКРС', 'BKRS')} (bkrs.info);
          {' '}{L('порядок черт', 'stroke order')} — Make Me a Hanzi (Arphic Public License).</div>
      </footer>
    </div>
  );
}

/** Small drawn flags: emoji flags show as plain letters on Windows. */
function Flag({ lang }: { lang: UiLang }) {
  const bars = (dir: 'h' | 'v', cols: string[], parts?: number[]) => {
    const w = parts || cols.map(() => 1), tot = w.reduce((a, b) => a + b, 0);
    let at = 0;
    return cols.map((c, i) => {
      const len = (w[i] / tot) * (dir === 'h' ? 20 : 30), pos = at; at += len;
      return dir === 'h' ? <rect key={i} x="0" y={pos} width="30" height={len + 0.05} fill={c} /> : <rect key={i} x={pos} y="0" width={len + 0.05} height="20" fill={c} />;
    });
  };
  let body;
  switch (lang) {
    case 'en': body = (<>
      <rect width="30" height="20" fill="#012169" />
      <path d="M0 0L30 20M30 0L0 20" stroke="#fff" stroke-width="4" />
      <path d="M0 0L30 20M30 0L0 20" stroke="#C8102E" stroke-width="1.4" />
      <path d="M15 0V20M0 10H30" stroke="#fff" stroke-width="6" />
      <path d="M15 0V20M0 10H30" stroke="#C8102E" stroke-width="3.4" />
    </>); break;
    case 'es': body = bars('h', ['#AA151B', '#F1BF00', '#AA151B'], [1, 2, 1]); break;
    case 'fr': body = bars('v', ['#0055A4', '#fff', '#EF4135']); break;
    case 'pt': body = (<>
      <rect width="30" height="20" fill="#009C3B" /><path d="M15 2.5L27 10L15 17.5L3 10Z" fill="#FFDF00" /><circle cx="15" cy="10" r="4.4" fill="#002776" />
    </>); break;
    case 'id': body = bars('h', ['#CE1126', '#fff']); break;
    case 'ru': body = bars('h', ['#fff', '#0039A6', '#D52B1E']); break;
    case 'uk': body = bars('h', ['#0057B7', '#FFD700']); break;
    case 'ja': body = (<><rect width="30" height="20" fill="#fff" /><circle cx="15" cy="10" r="6" fill="#BC002D" /></>); break;
    case 'ko': body = (<>
      <rect width="30" height="20" fill="#fff" />
      <path d="M10 10a5 5 0 0 1 10 0Z" fill="#CD2E3A" /><path d="M10 10a5 5 0 0 0 10 0Z" fill="#0047A0" />
      <path d="M4 4.5l3 -2M4.8 5.7l3 -2M5.6 6.9l3 -2M22.4 2.5l3 2M21.6 3.7l3 2M20.8 4.9l3 2M4 15.5l3 2M4.8 14.3l3 2M5.6 13.1l3 2M22.4 17.5l3 -2M21.6 16.3l3 -2M20.8 15.1l3 -2" stroke="#000" stroke-width="0.7" />
    </>); break;
    case 'th': body = bars('h', ['#A51931', '#F4F5F8', '#2D2A4A', '#F4F5F8', '#A51931'], [1, 1, 2, 1, 1]); break;
  }
  return <svg class="flag" viewBox="0 0 30 20" width="24" height="16" aria-hidden="true">{body}</svg>;
}
