import { useEffect, useMemo, useState } from 'preact/hooks';
import { loadHsk, type Hsk, type Item } from '../lib/data';
import { L, Lf, gloss, known, persisted, useStore } from '../lib/store';
import { RADICALS } from '../lib/radicals';
import { speak } from '../lib/speech';
import { Icon, LEVEL_NAMES, Modal, Pinyin, Seg, Tour, useTour } from '../ui/kit';

type Band = 0 | 1 | 3 | 5 | 7;
const BANDS: { v: Band; label: string; lv: number[] }[] = [
  { v: 0, label: 'HSK 1–9', lv: [1, 2, 3, 4, 5, 6, 7] },
  { v: 1, label: '1–2', lv: [1, 2] },
  { v: 3, label: '3–4', lv: [3, 4] },
  { v: 5, label: '5–6', lv: [5, 6] },
  { v: 7, label: '7–9', lv: [7] },
];
interface Prefs { band: Band; sort: 'count' | 'level'; tab: 'browse' | 'quiz'; best: Record<string, number> }
const prefs = persisted<Prefs>('dc.radicals', { band: 0, sort: 'count', tab: 'browse', best: {} });

interface Group { r: string; chars: Item[]; minLevel: number }
const nameOf = (r: string) => { const i = RADICALS.get(r); return i ? L(i.ru, i.en) : ''; };

export function Radicals() {
  const p = useStore(prefs);
  const set = (patch: Partial<Prefs>) => prefs.set((x) => ({ ...x, ...patch }));
  const k = useStore(known);
  const [hsk, setHsk] = useState<Hsk | null>(null);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string>(() => new URLSearchParams(location.hash.split('?')[1] || '').get('r') || '');
  const [tour, setTour] = useTour('radicals');
  useEffect(() => { const f = () => setTour(true); window.addEventListener('dc:tour', f); return () => window.removeEventListener('dc:tour', f); }, []);
  useEffect(() => { loadHsk().then(setHsk); }, []);
  useEffect(() => { if (location.hash.includes('?')) history.replaceState(null, '', '#/radicals'); }, []);

  const lv = BANDS.find((b) => b.v === p.band)!.lv;
  const groups = useMemo(() => {
    if (!hsk) return [] as Group[];
    const m = new Map<string, Group>();
    for (const c of hsk.chars) {
      if (!c.rad || !lv.includes(c.l3)) continue;
      const g = m.get(c.rad) || { r: c.rad, chars: [], minLevel: 9 };
      g.chars.push(c); g.minLevel = Math.min(g.minLevel, c.l3 || 9);
      m.set(c.rad, g);
    }
    const arr = [...m.values()];
    arr.forEach((g) => g.chars.sort((a, b) => (a.l3 || 9) - (b.l3 || 9) || a.f - b.f));
    return arr.sort((a, b) => (p.sort === 'count' ? b.chars.length - a.chars.length : a.minLevel - b.minLevel || b.chars.length - a.chars.length));
  }, [hsk, p.band, p.sort]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return groups;
    return groups.filter((g) => {
      const i = RADICALS.get(g.r);
      return g.r === s || i?.full === s || g.chars.some((c) => c.h === s) || (i && (i.ru.includes(s) || i.en.toLowerCase().includes(s) || i.p.normalize('NFD').replace(/[̀-ͯ]/g, '').startsWith(s)));
    });
  }, [groups, q]);

  const cur = groups.find((g) => g.r === sel) || null;
  const info = cur ? RADICALS.get(cur.r) : undefined;
  const [open, setOpen] = useState<Item | null>(null);
  const knownIn = cur ? cur.chars.filter((c) => k['c:' + c.h]).length : 0;

  const steps = [
    { title: L('Ключи иероглифов', 'Character radicals'), text: L('Ключ — часть иероглифа, которая часто подсказывает смысл: 氵 — вода, 扌 — рука. Выберите ключ и посмотрите все иероглифы HSK с ним.', 'A radical is the part of a character that often hints at meaning: 氵 water, 扌 hand. Pick one to see every HSK character with it.') },
    { title: L('Проверьте себя', 'Test yourself'), text: L('Во вкладке «Тренировка» угадайте ключ иероглифа из четырёх вариантов.', 'In Practice, pick the radical of a character from four options.') },
  ];

  return (
    <div class="center-col rad-tool" style="max-width:1180px">
      <div class="row wrap" style="gap:10px;margin-bottom:14px;justify-content:center">
        <Seg value={p.tab} onChange={(tab) => set({ tab })} options={[{ v: 'browse', label: L('Все ключи', 'All radicals') }, { v: 'quiz', label: L('Тренировка', 'Practice') }]} />
        <Seg value={p.band} onChange={(band) => set({ band })} options={BANDS.map((b) => ({ v: b.v, label: b.label }))} />
      </div>
      {!hsk ? <div class="empty">{L('Загружаю…', 'Loading…')}</div> : p.tab === 'quiz' ? <Quiz groups={groups} band={p.band} best={p.best[String(p.band)] || 0} onBest={(n) => set({ best: { ...p.best, [String(p.band)]: n } })} /> : (
        <div class="rad-layout">
          <div>
            <div class="row" style="gap:8px;margin-bottom:10px">
              <div class="search-box grow"><Icon name="search" size={16} /><input class="input" value={q} placeholder={L('Ключ, значение или иероглиф: вода, 氵, 海', 'Radical, meaning or character: water, 氵, 海')} onInput={(e) => setQ((e.target as HTMLInputElement).value)} aria-label={L('Поиск ключа', 'Find a radical')} /></div>
              <Seg value={p.sort} onChange={(sort) => set({ sort })} options={[{ v: 'count', label: L('Частые', 'Common') }, { v: 'level', label: L('По уровню', 'By level') }]} />
            </div>
            <div class="small muted" style="margin-bottom:8px">{Lf('{0} ключей', '{0} radicals', shown.length)}</div>
            <div class="rad-grid">
              {shown.map((g) => (
                <button key={g.r} class={'rad-tile' + (g.r === sel ? ' on' : '')} onClick={() => { setSel(g.r); if (innerWidth < 860) setTimeout(() => document.querySelector('.rad-panel')?.scrollIntoView({ behavior: 'smooth' }), 30); }}>
                  <span class="hz">{g.r}</span>
                  <small>{nameOf(g.r) || '—'}</small>
                  <i>{g.chars.length}</i>
                </button>
              ))}
              {!shown.length && <div class="small muted">{L('Ничего не найдено', 'Nothing found')}</div>}
            </div>
          </div>
          <div class="rad-panel card">
            {!cur ? <div class="empty small">{L('Выберите ключ слева, чтобы увидеть его иероглифы', 'Pick a radical to see its characters')}</div> : <>
              <div class="rad-hero">
                <div class="hz rad-big">{cur.r}</div>
                <div>
                  <div class="kicker">{L('Ключ', 'Radical')}{info?.full ? <> · {L('полная форма', 'full form')} <span class="hz">{info.full}</span></> : null}</div>
                  <h2 style="margin:2px 0">{nameOf(cur.r) || cur.r}</h2>
                  {info && <div><Pinyin p={info.p} /> <button class="btn sm icon ghost" onClick={() => speak(info.full || cur.r)} aria-label={L('Слушать', 'Listen')}><Icon name="sound" size={16} /></button></div>}
                  <div class="small muted">{Lf('{0} иероглифов · знаю {1}', '{0} characters · known {1}', cur.chars.length, knownIn)}</div>
                  <div class="meter" style="margin-top:6px"><i style={`width:${(knownIn / cur.chars.length) * 100}%`} /></div>
                </div>
              </div>
              <div class="rad-chars">
                {cur.chars.map((c) => (
                  <button key={c.h} class={'rad-char' + (k['c:' + c.h] ? ' known' : '')} style={`--lc:var(--l${c.l3})`} onClick={() => setOpen(c)}>
                    <span class="hz">{c.h}</span>
                    <Pinyin p={c.p} />
                    <small>{gloss(c, 1)}</small>
                  </button>
                ))}
              </div>
              <div class="row wrap" style="gap:8px;margin-top:12px">
                <a class="btn sm" href={'#/sheets?w=' + encodeURIComponent(cur.chars.slice(0, 40).map((c) => c.h).join(','))}><Icon name="print" size={14} />{L('Прописи для этих иероглифов', 'Practice sheet')}</a>
              </div>
            </>}
          </div>
        </div>
      )}
      {open && (
        <Modal onClose={() => setOpen(null)} label={open.h}>
          <div class="rad-hero">
            <div class="hz rad-big">{open.h}</div>
            <div>
              <div><Pinyin p={open.p} /> <button class="btn sm icon ghost" onClick={() => speak(open.h)} aria-label={L('Слушать', 'Listen')}><Icon name="sound" size={16} /></button></div>
              <div class="small" style={`color:var(--l${open.l3})`}>{LEVEL_NAMES[open.l3] || ''}</div>
              <div>{gloss(open, 3)}</div>
            </div>
          </div>
          <div class="row wrap" style="gap:8px;margin-top:12px">
            <a class="btn sm primary" href={'#/map?w=' + encodeURIComponent(open.h)}><Icon name="globe" size={14} />{L('На карте', 'On the map')}</a>
            <a class="btn sm" href={'#/sheets?w=' + encodeURIComponent(open.h)}><Icon name="print" size={14} />{L('Прописи', 'Sheet')}</a>
          </div>
        </Modal>
      )}
      <Tour id="radicals" steps={steps} open={tour} onClose={() => setTour(false)} />
    </div>
  );
}

const ROUNDS = 10;
function Quiz({ groups, band, best, onBest }: { groups: Group[]; band: Band; best: number; onBest: (n: number) => void }) {
  const pool = useMemo(() => groups.filter((g) => RADICALS.has(g.r) && g.chars.length >= 2), [groups]);
  const make = () => {
    const g = pool[Math.floor(Math.random() * pool.length)];
    const ch = g.chars[Math.floor(Math.random() * g.chars.length)];
    const opts = new Set([g.r]);
    while (opts.size < 4 && opts.size < pool.length) opts.add(pool[Math.floor(Math.random() * Math.min(pool.length, 60))].r);
    return { ch, answer: g.r, opts: [...opts].sort(() => Math.random() - 0.5) };
  };
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [q, setQ] = useState(() => (pool.length ? make() : null));
  const [picked, setPicked] = useState('');
  useEffect(() => { setRound(0); setScore(0); setPicked(''); setQ(pool.length ? make() : null); }, [band, pool.length]);
  if (!q) return <div class="empty">{L('Мало данных для этого уровня', 'Not enough data for this level')}</div>;
  const finished = round >= ROUNDS;
  const pick = (r: string) => {
    if (picked) return;
    setPicked(r);
    const ok = r === q.answer;
    const ns = score + (ok ? 1 : 0);
    if (ok) setScore(ns);
    setTimeout(() => {
      const nr = round + 1;
      setRound(nr); setPicked('');
      if (nr >= ROUNDS) { if (ns > best) onBest(ns); } else setQ(make());
    }, ok ? 650 : 1400);
  };
  if (finished) return (
    <div class="card quiz-card" style="text-align:center">
      <div class="kicker">{L('Результат', 'Result')}</div>
      <div class="big-score">{score}/{ROUNDS}</div>
      <div class="small muted">{L('Рекорд', 'Best')}: {Math.max(best, score)}</div>
      <button class="btn primary" style="margin-top:12px" onClick={() => { setRound(0); setScore(0); setQ(make()); }}>{L('Ещё раз', 'Again')}</button>
    </div>
  );
  return (
    <div class="card quiz-card" style="text-align:center">
      <div class="row" style="justify-content:space-between"><span class="small muted">{L('Вопрос', 'Question')} {round + 1}/{ROUNDS}</span><span class="small muted">{L('Счёт', 'Score')} {score} · {L('рекорд', 'best')} {best}</span></div>
      <div class="meter" style="margin:8px 0 14px"><i style={`width:${(round / ROUNDS) * 100}%`} /></div>
      <div class="small muted">{L('Какой ключ у этого иероглифа?', 'Which radical does this character have?')}</div>
      <div class="hz" style="font-size:96px;line-height:1.2">{q.ch.h}</div>
      <div><Pinyin p={q.ch.p} /> · <span class="small">{gloss(q.ch, 1)}</span></div>
      <div class="quiz-opts">
        {q.opts.map((r) => (
          <button key={r} class={'btn quiz-opt' + (picked ? (r === q.answer ? ' right' : r === picked ? ' wrong' : '') : '')} onClick={() => pick(r)}>
            <span class="hz" style="font-size:30px">{r}</span><small>{nameOf(r)}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
