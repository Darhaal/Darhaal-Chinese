import { useEffect, useMemo, useState } from 'preact/hooks';
import { loadHsk, type Hsk, type Item } from '../lib/data';
import { L, Lf, gloss, persisted, useStore } from '../lib/store';
import { INITIALS, parseSyllable, splitPinyinRun, toneClass, unmark } from '../lib/pinyin';
import { speak } from '../lib/speech';
import { Icon, LEVEL_NAMES, Modal, Pinyin, Seg, Tour, copyText, toast, useTour } from '../ui/kit';

type Lv = 'a' | 'b' | 'c';
const LEVELS: Record<Lv, { lv: number[]; label: string }> = { a: { lv: [1, 2], label: 'HSK 1–2' }, b: { lv: [3, 4], label: 'HSK 3–4' }, c: { lv: [5, 6], label: 'HSK 5–6' } };
const TRIES = 6;
interface Syl { c: string; i: string; f: string; t: number; p: string }
interface Word { h: string; syl: [Syl, Syl]; it: Item }
type Mark = 'ok' | 'near' | 'no';
interface Game { key: string; guesses: string[]; hints: number; done: 'win' | 'lose' | null }
interface Stats { played: number; wins: number; streak: number; best: number; dist: number[]; lastDay: string }
interface DailyPrefs { level: Lv; mode: 'daily' | 'practice'; games: Record<string, Game>; stats: Record<Lv, Stats>; practice: Record<Lv, string> }
const emptyStats = (): Stats => ({ played: 0, wins: 0, streak: 0, best: 0, dist: [0, 0, 0, 0, 0, 0], lastDay: '' });
const prefs = persisted<DailyPrefs>('dc.daily', { level: 'a', mode: 'daily', games: {}, stats: { a: emptyStats(), b: emptyStats(), c: emptyStats() }, practice: { a: '', b: '', c: '' } });

const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const EPOCH = Date.UTC(2026, 0, 1);
const puzzleNo = () => Math.floor((Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()) - EPOCH) / 864e5) + 1;
function hash(s: string) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

function toWord(it: Item): Word | null {
  const chars = [...it.h];
  if (chars.length !== 2) return null;
  const parts = it.p.split(/[\s·'-]+/).flatMap((x) => splitPinyinRun(x)).filter(Boolean);
  if (parts.length !== 2) return null;
  const syl = parts.map((p, k) => {
    const [base, t] = unmark(p);
    const ps = parseSyllable(base.toLowerCase());
    return ps ? { c: chars[k], i: ps[0] || '∅', f: ps[1], t, p: p.toLowerCase() } : null;
  });
  if (!syl[0] || !syl[1]) return null;
  return { h: it.h, syl: syl as [Syl, Syl], it };
}

function judge(g: Word, a: Word): Mark[][] {
  return g.syl.map((s, k) => {
    const o = a.syl[1 - k];
    const m = (x: string | number, y: string | number, z: string | number): Mark => (x === y ? 'ok' : x === z ? 'near' : 'no');
    return [m(s.c, a.syl[k].c, o.c), m(s.i, a.syl[k].i, o.i), m(s.f, a.syl[k].f, o.f), m(s.t, a.syl[k].t, o.t)];
  });
}

export function Daily() {
  const p = useStore(prefs);
  const set = (patch: Partial<DailyPrefs>) => prefs.set((x) => ({ ...x, ...patch }));
  const [hsk, setHsk] = useState<Hsk | null>(null);
  const [q, setQ] = useState('');
  const [showStats, setShowStats] = useState(false);
  const [tour, setTour] = useTour('daily');
  useEffect(() => { const f = () => setTour(true); window.addEventListener('dc:tour', f); return () => window.removeEventListener('dc:tour', f); }, []);
  useEffect(() => { loadHsk().then(setHsk); }, []);

  const { all, pools } = useMemo(() => {
    const all = new Map<string, Word>();
    const pools: Record<Lv, Word[]> = { a: [], b: [], c: [] };
    if (!hsk) return { all, pools };
    for (const it of hsk.words) {
      const w = toWord(it);
      if (!w) continue;
      all.set(w.h, w);
      const lv = it.l2 || it.l3;
      for (const k of Object.keys(LEVELS) as Lv[]) if (LEVELS[k].lv.includes(lv) && !/[A-Z]/.test(it.p)) pools[k].push(w);
    }
    for (const k of Object.keys(pools) as Lv[]) pools[k].sort((x, y) => (x.h < y.h ? -1 : 1));
    return { all, pools };
  }, [hsk]);

  const pool = pools[p.level];
  const today = dayKey();
  const answer: Word | undefined = useMemo(() => {
    if (!pool.length) return undefined;
    if (p.mode === 'daily') return pool[hash(today + p.level + 'darhaal') % pool.length];
    return all.get(p.practice[p.level]) || pool[Math.floor(Math.random() * pool.length)];
  }, [pool, p.mode, p.level, p.practice[p.level], today]);
  useEffect(() => { if (p.mode === 'practice' && answer && p.practice[p.level] !== answer.h) set({ practice: { ...p.practice, [p.level]: answer.h } }); }, [answer]);

  const gkey = p.mode === 'daily' ? `d:${today}:${p.level}` : `p:${p.level}:${answer?.h}`;
  const game: Game = p.games[gkey] || { key: gkey, guesses: [], hints: 0, done: null };
  const saveGame = (g: Game) => prefs.set((x) => {
    const games = Object.fromEntries(Object.entries({ ...x.games, [gkey]: g }).filter(([k]) => k.startsWith('p:') || k.slice(2, 12) >= dayKey(new Date(Date.now() - 14 * 864e5))));
    return { ...x, games };
  });
  const rows = game.guesses.map((h) => all.get(h)!).filter(Boolean);

  const submit = (h: string) => {
    if (!answer || game.done) return;
    const w = all.get(h);
    if (!w) { toast(L('Такого слова из двух иероглифов нет в списке HSK', 'Not a two-character HSK word')); return; }
    if (game.guesses.includes(h)) { toast(L('Это слово уже было', 'Already tried')); return; }
    const guesses = [...game.guesses, h];
    const win = h === answer.h, lose = !win && guesses.length >= TRIES;
    const done = win ? 'win' : lose ? 'lose' : null;
    saveGame({ ...game, guesses, done });
    setQ('');
    if (done && p.mode === 'daily') {
      prefs.set((x) => {
        const st = { ...(x.stats[x.level] || emptyStats()) };
        const yesterday = dayKey(new Date(Date.now() - 864e5));
        st.played++; if (win) { st.wins++; st.dist = st.dist.map((n, i) => (i === guesses.length - 1 ? n + 1 : n)); st.streak = st.lastDay === yesterday || st.lastDay === today ? st.streak + 1 : 1; st.best = Math.max(st.best, st.streak); } else st.streak = 0;
        st.lastDay = today;
        return { ...x, stats: { ...x.stats, [x.level]: st } };
      });
    }
    if (done) setTimeout(() => setShowStats(true), 900);
  };

  // suggestions: pinyin without tones / with tone numbers, or hanzi
  const sugg = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return [];
    const plain = unmark(s.replace(/[1-5]/g, ''))[0].replace(/v/g, 'ü');
    const tones = (s.match(/[1-5]/g) || []).map(Number);
    const score = (w: Word) => {
      if (w.h === s) return 0;
      const base = w.syl.map((x) => unmark(x.p)[0]).join('');
      const toneOk = tones.every((t, i) => w.syl[i]?.t === t);
      return (base === plain ? 1 : 3) + (toneOk ? 0 : 4);
    };
    const out: Word[] = [];
    for (const w of all.values()) if (w.h.includes(s) || w.syl.map((x) => unmark(x.p)[0]).join('').startsWith(plain)) out.push(w);
    return out.sort((a, b) => score(a) - score(b) || a.it.f - b.it.f).slice(0, 8);
  }, [q, all]);

  // keyboard state
  const kb = useMemo(() => {
    const best: Record<string, Mark> = {};
    const rank = { ok: 3, near: 2, no: 1 };
    if (!answer) return best;
    rows.forEach((w) => judge(w, answer).forEach((ms, k) => {
      const s = w.syl[k];
      ([['i:' + s.i, ms[1]], ['f:' + s.f, ms[2]], ['t:' + s.t, ms[3]]] as [string, Mark][]).forEach(([key, m]) => { if (!best[key] || rank[m] > rank[best[key]]) best[key] = m; });
    }));
    return best;
  }, [rows.length, answer?.h]);

  const hint = () => {
    if (!answer || game.done) return;
    saveGame({ ...game, hints: game.hints + 1 });
  };
  const hintText = (n: number) => {
    if (!answer) return '';
    const list = [
      Lf('Первый слог начинается с «{0}»', 'The first syllable starts with “{0}”', answer.syl[0].i === '∅' ? L('гласной', 'a vowel') : answer.syl[0].i),
      Lf('Тоны: {0} и {1}', 'Tones: {0} and {1}', answer.syl[0].t, answer.syl[1].t),
      Lf('Второй иероглиф: {0}', 'Second character: {0}', answer.syl[1].c),
    ];
    return list[n];
  };
  const POS: Record<string, [string, string]> = { n: ['существительное', 'noun'], v: ['глагол', 'verb'], a: ['прилагательное', 'adjective'], d: ['наречие', 'adverb'], f: ['служебное слово', 'function word'], o: ['другое', 'other'] };
  const share = () => {
    if (!answer) return;
    const em = { ok: '🟩', near: '🟨', no: '⬜' };
    const grid = rows.map((w) => judge(w, answer).map((ms) => ms.map((m) => em[m]).join('')).join(' · ')).join('\n');
    copyText(`Darhaal 猜词 ${LEVELS[p.level].label} ${p.mode === 'daily' ? '#' + puzzleNo() : ''} ${game.done === 'win' ? rows.length : 'X'}/${TRIES}\n${grid}\n${location.href.split('#')[0]}#/daily`);
  };
  const nextPractice = () => { const w = pool[Math.floor(Math.random() * pool.length)]; set({ practice: { ...p.practice, [p.level]: w.h } }); setShowStats(false); };

  // midnight countdown
  const [, tick] = useState(0);
  useEffect(() => { const iv = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(iv); }, []);
  const mid = new Date(); mid.setHours(24, 0, 0, 0);
  const left = Math.max(0, mid.getTime() - Date.now()) / 1000;
  const countdown = `${String(Math.floor(left / 3600)).padStart(2, '0')}:${String(Math.floor((left % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(left % 60)).padStart(2, '0')}`;

  const steps = [
    { title: L('Слово дня', 'Word of the day'), text: L('Угадайте слово HSK из двух иероглифов за 6 попыток. Введите пиньинь (можно без тонов) и выберите слово из списка.', 'Guess a two-character HSK word in 6 tries. Type pinyin (tones optional) and pick a word from the list.') },
    { title: L('Подсказки цветом', 'Colour clues'), text: L('Каждый слог даёт 4 клетки: иероглиф, инициаль, финаль, тон. Нефрит — на месте, янтарь — есть в другом слоге, серый — нет в слове.', 'Each syllable gives 4 cells: character, initial, final, tone. Jade — right place, amber — in the other syllable, grey — not in the word.') },
    { title: L('Каждый день новое', 'New every day'), text: L('Новое слово в полночь для каждого уровня. В тренировке слова бесконечные.', 'A new word at midnight for each level. Practice gives endless words.') },
  ];

  const mark = (m: Mark) => (m === 'ok' ? 'ok' : m === 'near' ? 'near' : 'no');
  const finals = ['a', 'o', 'e', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng', 'ong', 'er', 'i', '-i', 'ia', 'ie', 'iao', 'iu', 'ian', 'in', 'iang', 'ing', 'iong', 'u', 'ua', 'uo', 'uai', 'ui', 'uan', 'un', 'uang', 'ü', 'üe', 'üan', 'ün'];
  return (
    <div class="center-col daily-tool" style="max-width:760px">
      <div class="row wrap" style="justify-content:center;gap:10px;margin-bottom:14px">
        <Seg value={p.level} onChange={(level) => set({ level })} options={(Object.keys(LEVELS) as Lv[]).map((k) => ({ v: k, label: LEVELS[k].label }))} />
        <Seg value={p.mode} onChange={(mode) => set({ mode })} options={[{ v: 'daily', label: L('Слово дня', 'Daily') }, { v: 'practice', label: L('Тренировка', 'Practice') }]} />
        <button class="btn icon" onClick={() => setShowStats(true)} aria-label={L('Статистика', 'Statistics')}><Icon name="chart" /></button>
      </div>
      <div class="d-head">{p.mode === 'daily' ? <>{L('Головоломка', 'Puzzle')} <b>#{puzzleNo()}</b> · {L('новая через', 'next in')} {countdown}</> : L('Бесконечная тренировка', 'Endless practice')}</div>
      {!answer ? <div class="empty">{L('Загружаю слова…', 'Loading words…')}</div> : <>
        <div class="d-board">
          {Array.from({ length: TRIES }, (_, r) => {
            const w = rows[r];
            const ms = w ? judge(w, answer) : null;
            return (
              <div key={r} class={'d-row' + (w ? ' filled' : '') + (r === rows.length && !game.done ? ' cur' : '')}>
                {[0, 1].map((k) => (
                  <div key={k} class="d-seal">
                    <div class={'d-char hz ' + (ms ? mark(ms[k][0]) : '')} style={`--d:${k * 0.25}s`}>{w ? w.syl[k].c : ''}</div>
                    <div class="d-parts">
                      <span class={ms ? mark(ms[k][1]) : ''} style={`--d:${k * 0.25 + 0.1}s`}>{w ? w.syl[k].i : ''}</span>
                      <span class={ms ? mark(ms[k][2]) : ''} style={`--d:${k * 0.25 + 0.15}s`}>{w ? w.syl[k].f : ''}</span>
                      <span class={ms ? mark(ms[k][3]) + ' ' + toneClass(w!.syl[k].t) : ''} style={`--d:${k * 0.25 + 0.2}s`}>{w ? '¯ˊˇˋ·'[w.syl[k].t - 1] || '·' : ''}</span>
                    </div>
                  </div>
                ))}
                {w && <div class="d-py small muted"><Pinyin p={w.it.p} /></div>}
              </div>
            );
          })}
        </div>
        {game.done ? (
          <div class={'card d-result ' + game.done}>
            <div class="hz d-answer">{answer.h}</div>
            <div><Pinyin p={answer.it.p} /> <button class="btn sm icon ghost" onClick={() => speak(answer.h)} aria-label={L('Слушать', 'Listen')}><Icon name="sound" size={16} /></button></div>
            <div>{gloss(answer.it, 2)}</div>
            <div class="row wrap" style="justify-content:center;margin-top:10px">
              <button class="btn primary sm" onClick={share}><Icon name="share" size={14} />{L('Поделиться', 'Share')}</button>
              <a class="btn sm" href={`#/map?w=${encodeURIComponent(answer.h)}`}><Icon name="globe" size={14} />{L('На карте', 'On the map')}</a>
              {p.mode === 'practice' && <button class="btn sm" onClick={nextPractice}>{L('Следующее слово', 'Next word')} →</button>}
            </div>
          </div>
        ) : <>
          <div class="d-input">
            <div class="search-box grow"><Icon name="search" size={16} />
              <input class="input" value={q} autoFocus placeholder={L('Пиньинь или иероглифы: pengyou, peng2you3, 朋友', 'Pinyin or hanzi: pengyou, peng2you3, 朋友')} onInput={(e) => setQ((e.target as HTMLInputElement).value)} onKeyDown={(e) => { if (e.key === 'Enter' && sugg[0]) submit(sugg[0].h); }} aria-label={L('Ваша догадка', 'Your guess')} />
            </div>
            <span class="small muted">{rows.length}/{TRIES}</span>
          </div>
          {q && <div class="results d-sugg">
            {sugg.map((w) => <button key={w.h} class="result" onClick={() => submit(w.h)}><span class="hz" style="font-size:24px">{w.h}</span><span class="grow"><Pinyin p={w.it.p} /></span><span class="small" style={`color:var(--l${w.it.l3})`}>{LEVEL_NAMES[w.it.l3] || ''}</span></button>)}
            {!sugg.length && <div class="small muted" style="padding:10px">{L('Нет слов из двух иероглифов с таким началом', 'No two-character words start like that')}</div>}
          </div>}
          {rows.length > 0 && (
            <div class="card d-clues">
              <div class="kicker">{L('Подсказки', 'Clues')}</div>
              <div class="small">{L('Часть речи', 'Word class')}: <b>{L(...POS[answer.it.pos] || POS.o)}</b> · {L('уровень', 'level')} <b>{LEVEL_NAMES[answer.it.l3] || '—'}</b></div>
              {rows.length >= 3 && <div class="small">{L('Значение', 'Meaning')}: <b>{gloss(answer.it, 1)}</b></div>}
              {Array.from({ length: game.hints }, (_, i) => <div key={i} class="small">💡 {hintText(i)}</div>)}
              {game.hints < 3 && <button class="btn sm ghost" style="margin-top:4px" onClick={hint}>{L('Ещё подсказка', 'Another hint')}</button>}
            </div>
          )}
        </>}
        <div class="d-kb">
          <div class="d-kb-row">{['∅', ...INITIALS].map((x) => <span key={x} class={'k ' + (kb['i:' + x] || '')}>{x}</span>)}</div>
          <div class="d-kb-row">{finals.map((x) => <span key={x} class={'k ' + (kb['f:' + x] || '')}>{x}</span>)}</div>
          <div class="d-kb-row">{[1, 2, 3, 4, 5].map((t) => <span key={t} class={'k tone ' + (kb['t:' + t] || '')}>{['ā', 'á', 'ǎ', 'à', 'a'][t - 1]}<small>{t === 5 ? L('нейтр.', 'neutral') : t}</small></span>)}</div>
        </div>
      </>}
      {showStats && <StatsModal st={p.stats[p.level] || emptyStats()} label={LEVELS[p.level].label} countdown={p.mode === 'daily' ? countdown : ''} onClose={() => setShowStats(false)} onShare={game.done ? share : undefined} />}
      <Tour id="daily" steps={steps} open={tour} onClose={() => setTour(false)} />
    </div>
  );
}

function StatsModal({ st, label, countdown, onClose, onShare }: { st: Stats; label: string; countdown: string; onClose: () => void; onShare?: () => void }) {
  const max = Math.max(1, ...st.dist);
  return (
    <Modal onClose={onClose} label={L('Статистика', 'Statistics')}>
      <h2>{L('Статистика', 'Statistics')} · {label}</h2>
      <div class="stat-row">
        <div><b>{st.played}</b><span>{L('сыграно', 'played')}</span></div>
        <div><b>{st.played ? Math.round((st.wins / st.played) * 100) : 0}%</b><span>{L('побед', 'wins')}</span></div>
        <div><b>{st.streak}</b><span>{L('серия', 'streak')}</span></div>
        <div><b>{st.best}</b><span>{L('рекорд', 'best')}</span></div>
      </div>
      <div class="label">{L('Попыток до победы', 'Guesses to win')}</div>
      <div class="dist">{st.dist.map((n, i) => <div key={i} class="dist-row"><span>{i + 1}</span><i style={`width:${Math.max(6, (n / max) * 100)}%`}>{n}</i></div>)}</div>
      {countdown && <p class="small muted">{L('Новое слово через', 'Next word in')} <b>{countdown}</b></p>}
      {onShare && <button class="btn primary" style="width:100%" onClick={onShare}><Icon name="share" size={16} />{L('Поделиться результатом', 'Share result')}</button>}
    </Modal>
  );
}
