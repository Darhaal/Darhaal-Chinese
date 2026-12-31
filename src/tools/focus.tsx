import { useEffect, useState } from 'preact/hooks';
import { L, persisted, useStore } from '../lib/store';
import { AMBIENTS, SONGS, STYLES, bookChime, cancelChime, playMusic, ringNow, setAmbient, setMusicVolume, stopAllAmbient, stopMusic, type Amb, type Style } from '../lib/audio';
import { FocusScene } from './focus-scene';
import { Icon, Seg, Switch, Tour, toast, useTour } from '../ui/kit';

type Mode = 'focus' | 'short' | 'long';
interface Task { id: number; text: string; done: boolean; poms: number }
interface FocusPrefs {
  dur: Record<Mode, number>; auto: boolean; notify: boolean; scene: boolean; task: string; tasks: Task[]; stats: Record<string, { min: number; n: number }>;
  style: Style; song: number; vol: number; amb: Partial<Record<Amb, number>>; marks: string[]; panel: 'music' | 'sounds' | 'tasks' | 'stats';
}
const prefs = persisted<FocusPrefs>('dc.focus', { dur: { focus: 25, short: 5, long: 15 }, auto: false, notify: false, scene: true, task: '', tasks: [], stats: {}, style: 'guzheng', song: 0, vol: 0.5, amb: {}, marks: [], panel: 'music' });

// timer state lives in memory (and survives route changes while the tab is open)
const run = { mode: 'focus' as Mode, round: 1, endAt: 0, left: 25 * 60, running: false };
const today = () => new Date().toISOString().slice(0, 10);
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const MODE_NAME: Record<Mode, () => string> = { focus: () => L('Фокус', 'Focus'), short: () => L('Короткий перерыв', 'Short break'), long: () => L('Длинный перерыв', 'Long break') };

// for the people in the picture: whether a finished break has already got them on their feet
let roused = false;

// The clock runs outside the component, so the bell also rings while another tool is open.
let redraw: (() => void) | null = null;
let ticker = 0;
function start() {
  run.endAt = Date.now() + run.left * 1000; run.running = true;
  bookChime(run.left); // called from a click, which also unlocks audio
  ticker ||= window.setInterval(tick, 250);
  redraw?.();
}
function stop() {
  run.running = false; roused = false;
  cancelChime();
  clearInterval(ticker); ticker = 0;
}
function tick() {
  if (run.running && run.endAt - Date.now() <= 0) finish();
  redraw?.();
}
function finish() {
  const p = prefs.get(), wasFocus = run.mode === 'focus';
  const news = wasFocus ? L('Время перерыва', 'Break time') : L('Снова за работу', 'Back to focus');
  ringNow();
  stop();
  if (!redraw) toast(news);
  if (p.notify && 'Notification' in window && Notification.permission === 'granted') new Notification(news, { body: 'Darhaal Chinese', icon: './brand/seal.svg' });
  if (wasFocus) {
    prefs.set((x) => {
      const d = today(), st = x.stats[d] || { min: 0, n: 0 };
      const tasks = x.tasks.map((t, i) => (i === x.tasks.findIndex((q) => !q.done) ? { ...t, poms: t.poms + 1 } : t));
      return { ...x, tasks, stats: { ...x.stats, [d]: { min: st.min + x.dur.focus, n: st.n + 1 } } };
    });
  }
  const next: Mode = wasFocus ? (run.round % 4 === 0 ? 'long' : 'short') : 'focus';
  if (!wasFocus) run.round = run.round % 4 + 1;
  run.mode = next; run.left = p.dur[next] * 60; roused = next === 'focus';
  if (p.auto) start();
}

function Cup({ level, running, mode, onClick }: { level: number; running: boolean; mode: Mode; onClick: () => void }) {
  const y = 70 + (1 - level) * 120; // tea surface, 70 (full) … 190 (empty)
  const tea = mode === 'focus' ? 'url(#tea)' : 'url(#tea2)';
  return (
    <button class={'cup' + (running ? ' running' : '')} onClick={onClick} aria-label={running ? L('Пауза', 'Pause') : L('Старт', 'Start')}>
      <svg viewBox="0 0 300 260" width="100%" height="100%">
        <defs>
          <linearGradient id="tea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d6a14a" /><stop offset="1" stop-color="#9a5f1c" /></linearGradient>
          <linearGradient id="tea2" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#9bcf8f" /><stop offset="1" stop-color="#4f8f5a" /></linearGradient>
          <clipPath id="cupIn"><path d="M58 64 h184 l-14 118 a40 40 0 0 1 -40 34 h-76 a40 40 0 0 1 -40 -34 z" /></clipPath>
        </defs>
        <g class="steam" opacity={running ? 1 : 0}>
          <path d="M120 50 q-12 -16 0 -30 q12 -14 0 -28" /><path d="M150 46 q-12 -16 0 -30 q12 -14 0 -28" /><path d="M180 50 q-12 -16 0 -30 q12 -14 0 -28" />
        </g>
        <ellipse cx="150" cy="238" rx="120" ry="12" fill="var(--line)" />
        <path d="M242 92 q44 0 40 38 q-4 36 -54 40" fill="none" stroke="var(--cup)" stroke-width="14" stroke-linecap="round" />
        <path d="M50 58 h200 l-16 126 a46 46 0 0 1 -46 38 h-76 a46 46 0 0 1 -46 -38 z" fill="var(--cup)" />
        <g clip-path="url(#cupIn)">
          <rect x="40" y="40" width="220" height="200" fill="var(--cup-in)" />
          <path class="wave" d={`M30 ${y} q30 -8 60 0 t60 0 t60 0 t60 0 t60 0 V260 H30 Z`} fill={tea} />
        </g>
        <path d="M50 58 h200" stroke="var(--cup-rim)" stroke-width="6" stroke-linecap="round" />
        <text x="150" y="152" text-anchor="middle" class="cup-glyph">{mode === 'focus' ? '专' : '休'}</text>
      </svg>
    </button>
  );
}

export function Focus() {
  const p = useStore(prefs);
  const set = (patch: Partial<FocusPrefs>) => prefs.set((x) => ({ ...x, ...patch }));
  const [, force] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [newTask, setNewTask] = useState('');
  const [tour, setTour] = useTour('focus');
  useEffect(() => { const f = () => setTour(true); window.addEventListener('dc:tour', f); return () => window.removeEventListener('dc:tour', f); }, []);
  const total = p.dur[run.mode] * 60;
  if (!run.running && run.left > total) run.left = total;
  const left = run.running ? Math.max(0, (run.endAt - Date.now()) / 1000) : run.left;
  const level = run.mode === 'focus' ? left / total : 1 - left / total;

  const pause = () => { run.left = Math.max(0, (run.endAt - Date.now()) / 1000); stop(); force((n) => n + 1); };
  const toggle = () => { if (run.running) pause(); else start(); };
  const reset = () => { stop(); run.left = p.dur[run.mode] * 60; force((n) => n + 1); };
  const skip = () => { finish(); force((n) => n + 1); };
  const setMode = (m: Mode) => { run.mode = m; stop(); run.left = p.dur[m] * 60; force((n) => n + 1); };
  const adjust = (d: number) => {
    const v = Math.max(1, Math.min(120, p.dur[run.mode] + d));
    set({ dur: { ...p.dur, [run.mode]: v } });
    if (run.running) { run.endAt += d * 60000; bookChime((run.endAt - Date.now()) / 1000); } else run.left = v * 60;
    force((n) => n + 1);
  };

  useEffect(() => { redraw = () => force((n) => n + 1); return () => { redraw = null; }; }, []);
  useEffect(() => {
    const base = document.title.replace(/^\d\d:\d\d · /, '');
    document.title = (run.running ? mmss(left) + ' · ' : '') + base;
  });
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT' || document.querySelector('.overlay')) return;
      if (e.code === 'Space') { e.preventDefault(); toggle(); }
      if (e.key === 'r' || e.key === 'к') reset();
      if (e.key === 's' || e.key === 'ы') skip();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  // stop sound when leaving the tool
  useEffect(() => () => { stopMusic(); stopAllAmbient(); }, []);

  const toggleMusic = () => { if (playing) { stopMusic(); setPlaying(false); } else { setMusicVolume(p.vol); playMusic(p.style, p.song); setPlaying(true); } };
  const pickSong = (style: Style, song: number) => { set({ style, song }); setMusicVolume(p.vol); playMusic(style, song); setPlaying(true); };
  const markKey = `${p.style}:${p.song}`;

  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); const k = d.toISOString().slice(0, 10); return { k, d, v: p.stats[k]?.min || 0 }; });
  const maxV = Math.max(25, ...days.map((d) => d.v));
  let streak = 0; { const d = new Date(); for (;;) { const k = d.toISOString().slice(0, 10); if (p.stats[k]?.n) { streak++; d.setDate(d.getDate() - 1); } else break; } }
  const totalMin = Object.values(p.stats).reduce((a, b) => a + b.min, 0);

  const steps = [
    { title: L('Чашка чая для фокуса', 'A cup of tea for focus'), text: L('Нажмите на чашку или пробел — таймер пошёл. Пока вы работаете, чай убывает; в перерыв чашка снова наполняется.', 'Tap the cup or press Space to start. While you work the tea drains; on a break the cup refills.') },
    { title: L('Раунды', 'Rounds'), text: L('4 раунда по 25 минут с короткими перерывами, после четвёртого — длинный перерыв. Время меняется кнопками ±5.', '4 rounds of 25 minutes with short breaks, then a long break. Change the time with ±5.') },
    { title: L('Звук', 'Sound'), text: L('Генеративная музыка в китайском духе и фоновые звуки (дождь, камин, чайная) со своей громкостью. Всё создаётся в браузере, без загрузок.', 'Generative Chinese-style music and ambient sounds with their own volumes. Everything is made in the browser, no downloads.') },
  ];

  return (
    <div class={'center-col focus-tool' + (p.scene ? ' with-scene' : '')} style="max-width:1080px">
      {p.scene && <FocusScene working={run.running && run.mode === 'focus'} up={run.mode === 'focus' && (run.running || roused)} />}
      <div class="focus-grid">
        <div class={'focus-main mode-' + run.mode}>
          <Seg value={run.mode} onChange={setMode} options={[{ v: 'focus', label: L('Фокус', 'Focus') }, { v: 'short', label: L('Перерыв', 'Break') }, { v: 'long', label: L('Длинный', 'Long') }]} />
          <Cup level={level} running={run.running} mode={run.mode} onClick={toggle} />
          <div class="f-time" aria-live="off">{mmss(left)}</div>
          <div class="f-sub">{MODE_NAME[run.mode]()} · {L('раунд', 'round')} {run.round} {L('из', 'of')} 4
            <span class="f-dots">{[1, 2, 3, 4].map((i) => <i key={i} class={i < run.round || (i === run.round && run.mode !== 'focus') ? 'done' : i === run.round ? 'cur' : ''} />)}</span>
          </div>
          <div class="f-controls">
            <button class="btn icon" onClick={() => adjust(-5)} aria-label={L('Минус 5 минут', 'Minus 5 minutes')}>−5</button>
            <button class="btn icon" onClick={reset} title={L('Сначала (R)', 'Restart (R)')} aria-label={L('Сначала', 'Restart')}><Icon name="reset" /></button>
            <button class="btn primary f-play" onClick={toggle}>{run.running ? <><Icon name="pause" />{L('Пауза', 'Pause')}</> : <><Icon name="play" />{L('Старт', 'Start')}</>}</button>
            <button class="btn icon" onClick={skip} title={L('Пропустить (S)', 'Skip (S)')} aria-label={L('Пропустить', 'Skip')}><Icon name="skip" /></button>
            <button class="btn icon" onClick={() => adjust(5)} aria-label={L('Плюс 5 минут', 'Plus 5 minutes')}>+5</button>
          </div>
          <input class="input f-task" value={p.task} placeholder={L('Над чем вы работаете?', 'What are you working on?')} onInput={(e) => set({ task: (e.target as HTMLInputElement).value })} />
          <div class="row wrap f-opts">
            <Switch checked={p.scene} onChange={(scene) => set({ scene })}>{L('Пейзаж', 'Scenery')}</Switch>
            <Switch checked={p.auto} onChange={(auto) => set({ auto })}>{L('Автостарт', 'Auto-start')}</Switch>
            <Switch checked={p.notify} onChange={async (notify) => { if (notify && 'Notification' in window && Notification.permission !== 'granted') { const r = await Notification.requestPermission(); if (r !== 'granted') { toast(L('Браузер не разрешил уведомления', 'The browser blocked notifications')); return; } } set({ notify }); }}>{L('Уведомления', 'Notifications')}</Switch>
          </div>
        </div>
        <div class="card focus-panel">
          <Seg full value={p.panel} onChange={(panel) => set({ panel })} options={[{ v: 'music', label: L('Музыка', 'Music') }, { v: 'sounds', label: L('Звуки', 'Sounds') }, { v: 'tasks', label: L('Задачи', 'Tasks') }, { v: 'stats', label: L('Итоги', 'Stats') }]} />
          {p.panel === 'music' && <>
            <div class="now-playing">
              <button class="btn primary icon f-mplay" onClick={toggleMusic} aria-label={playing ? L('Остановить музыку', 'Stop music') : L('Включить музыку', 'Play music')}><Icon name={playing ? 'pause' : 'play'} /></button>
              <div class="grow"><b class="hz">{SONGS[p.style][p.song].zh}</b><div class="small muted">{L(SONGS[p.style][p.song].ru, SONGS[p.style][p.song].en)} · {L(STYLES.find((s) => s.id === p.style)!.ru, STYLES.find((s) => s.id === p.style)!.en)}</div></div>
              <button class={'btn icon ghost' + (p.marks.includes(markKey) ? ' marked' : '')} onClick={() => set({ marks: p.marks.includes(markKey) ? p.marks.filter((m) => m !== markKey) : [...p.marks, markKey] })} aria-label={L('В закладки', 'Bookmark')}><Icon name="bookmark" /></button>
            </div>
            <label class="vol"><Icon name="sound" size={14} /><input type="range" min="0" max="1" step="0.01" value={p.vol} onInput={(e) => { const v = +(e.target as HTMLInputElement).value; set({ vol: v }); setMusicVolume(v); }} aria-label={L('Громкость музыки', 'Music volume')} /></label>
            <div class="style-grid">{STYLES.map((s) => <button key={s.id} class={'style-btn' + (p.style === s.id ? ' on' : '')} onClick={() => pickSong(s.id, 0)}><span class="hz">{s.zh}</span>{L(s.ru, s.en)}</button>)}</div>
            <div class="songs">{SONGS[p.style].map((so, i) => (
              <button key={i} class={'song' + (p.song === i ? ' on' : '')} onClick={() => pickSong(p.style, i)}><span class="hz">{so.zh}</span><span class="small muted grow">{L(so.ru, so.en)}</span>{p.marks.includes(`${p.style}:${i}`) && <Icon name="bookmark" size={12} />}</button>
            ))}</div>
            {p.marks.length > 0 && <><div class="label">{L('Закладки', 'Bookmarks')}</div><div class="row wrap">{p.marks.map((m) => { const [st, i] = m.split(':'); const so = SONGS[st as Style]?.[+i]; return so && <button key={m} class="chip btn sm hz" onClick={() => pickSong(st as Style, +i)}>{so.zh}</button>; })}</div></>}
            <p class="small muted">{L('Музыка сочиняется на лету в пентатонике — каждый раз немного по-новому.', 'Music is composed on the fly in the pentatonic scale — a bit different every time.')}</p>
          </>}
          {p.panel === 'sounds' && <div class="amb-list">
            {AMBIENTS.map((a) => (
              <div key={a.id} class={'amb' + ((p.amb[a.id] || 0) > 0 ? ' on' : '')}>
                <button class="amb-btn" onClick={() => { const v = (prefs.get().amb[a.id] || 0) > 0 ? 0 : 0.5; prefs.set((x) => ({ ...x, amb: { ...x.amb, [a.id]: v } })); setAmbient(a.id, v); }}><span class="hz">{a.zh}</span>{L(a.ru, a.en)}</button>
                <input type="range" min="0" max="1" step="0.01" value={p.amb[a.id] || 0} onInput={(e) => { const v = +(e.target as HTMLInputElement).value; prefs.set((x) => ({ ...x, amb: { ...x.amb, [a.id]: v } })); setAmbient(a.id, v); }} aria-label={L(a.ru, a.en)} />
              </div>
            ))}
            <button class="btn sm ghost" onClick={() => { stopAllAmbient(); set({ amb: {} }); }}>{L('Выключить все', 'Turn all off')}</button>
          </div>}
          {p.panel === 'tasks' && <>
            <form class="row" style="margin:10px 0" onSubmit={(e) => { e.preventDefault(); if (!newTask.trim()) return; set({ tasks: [...p.tasks, { id: Date.now(), text: newTask.trim(), done: false, poms: 0 }] }); setNewTask(''); }}>
              <input class="input grow" value={newTask} placeholder={L('Новая задача', 'New task')} onInput={(e) => setNewTask((e.target as HTMLInputElement).value)} />
              <button class="btn icon" aria-label={L('Добавить', 'Add')}><Icon name="plus" /></button>
            </form>
            <div class="tasks">{p.tasks.map((t) => (
              <div key={t.id} class={'task' + (t.done ? ' done' : '')}>
                <input type="checkbox" checked={t.done} onChange={() => set({ tasks: p.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) })} aria-label={t.text} />
                <span class="grow">{t.text}</span>
                <span class="small muted" title={L('Помидоров', 'Pomodoros')}>{'●'.repeat(Math.min(t.poms, 8))}{t.poms > 8 ? '+' : ''}</span>
                <button class="btn sm icon ghost" onClick={() => set({ tasks: p.tasks.filter((x) => x.id !== t.id) })} aria-label={L('Удалить', 'Delete')}><Icon name="trash" size={14} /></button>
              </div>
            ))}</div>
            {!p.tasks.length && <div class="empty small">{L('Каждый завершённый фокус засчитывается первой незакрытой задаче.', 'Each finished focus counts for the first open task.')}</div>}
          </>}
          {p.panel === 'stats' && <>
            <div class="stat-row">
              <div><b>{p.stats[today()]?.min || 0}</b><span>{L('мин сегодня', 'min today')}</span></div>
              <div><b>{p.stats[today()]?.n || 0}</b><span>{L('раундов сегодня', 'rounds today')}</span></div>
              <div><b>{streak}</b><span>{L('дней подряд', 'day streak')}</span></div>
              <div><b>{Math.round(totalMin / 60)}</b><span>{L('часов всего', 'hours total')}</span></div>
            </div>
            <div class="bars">{days.map((d) => (
              <div key={d.k} class="bar-col"><div class="bar" style={`height:${(d.v / maxV) * 100}%`} title={`${d.v} ${L('мин', 'min')}`} /><small>{d.d.toLocaleDateString(L('ru-RU', 'en-GB'), { weekday: 'short' })}</small></div>
            ))}</div>
            <p class="small muted">{L('Минуты фокуса за последние 7 дней. Данные хранятся только в этом браузере.', 'Focus minutes for the last 7 days. Data stays in this browser.')}</p>
          </>}
        </div>
      </div>
      <Tour id="focus" steps={steps} open={tour} onClose={() => setTour(false)} />
    </div>
  );
}

