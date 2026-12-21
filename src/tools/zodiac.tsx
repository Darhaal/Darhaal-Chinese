import { useEffect, useMemo } from 'preact/hooks';
import { L, Lf, persisted, settings, useStore } from '../lib/store';
import { ANIMALS, BRANCHES, BRANCH_PY, CONTROLS, ELEMENTS, GENERATES, REL_SCORE, REL_TEXT, STEMS, STEM_PY, friendsOf, fromLunar, hourAnimal, newYearDate, relation, toLunar, yearFor, yearInfo, type Bi, type YearInfo } from '../lib/zodiac';
import { speak } from '../lib/speech';
import { Icon, Seg, Tour, copyText, useTour } from '../ui/kit';

interface ZPrefs { tab: 'me' | 'all' | 'match'; date: string; time: string; cal: 'solar' | 'lunar'; ly: number; lm: number; ld: number; pick: number; a: number; b: number }
const prefs = persisted<ZPrefs>('dc.zodiac', { tab: 'me', date: '', time: '', cal: 'solar', ly: 1995, lm: 1, ld: 1, pick: 0, a: 0, b: 1 });
const t = (x: Bi) => L(x[0], x[1]);
const NOW_YEAR = yearInfo(toLunar(new Date()).year);
/** "Fire Horse" / «Огненная Лошадь» with Russian gender agreement. */
function signName(elem: number, animal: number, cap = true): string {
  const a = ANIMALS[animal].name, e = ELEMENTS[elem].adj;
  const fem = /[аяь]$/.test(a[0]);
  const ru = (fem ? e[0].replace(/(ый|ой|ий)$/, 'ая') : e[0]) + ' ' + a[0].toLowerCase();
  const en = e[1] + ' ' + a[1];
  const ui = settings.get().ui;
  // other languages: a word-order template, e.g. es "{1} de {0}" → "Caballo de Fuego"
  const s = ui === 'ru' || ui === 'en' ? L(ru, en) : Lf(ru, '{0} {1}', t(ELEMENTS[elem].name), t(a));
  return cap ? s : s.toLowerCase();
}

function Glyph({ i, size = 64, elem }: { i: number; size?: number; elem?: number }) {
  const c = ELEMENTS[elem ?? ANIMALS[i].elem].color;
  return <span class="z-glyph hz" style={`--c:${c};width:${size}px;height:${size}px;font-size:${size * 0.62}px`}>{ANIMALS[i].zh}</span>;
}

export function Zodiac() {
  const p = useStore(prefs);
  const set = (patch: Partial<ZPrefs>) => prefs.set((x) => ({ ...x, ...patch }));
  const [tour, setTour] = useTour('zodiac');
  useEffect(() => { const f = () => setTour(true); window.addEventListener('dc:tour', f); return () => window.removeEventListener('dc:tour', f); }, []);

  const birth = useMemo(() => {
    if (p.cal === 'lunar') {
      const g = fromLunar(p.ly, p.lm, p.ld);
      return { year: yearInfo(p.ly), greg: g, lunar: { year: p.ly, month: p.lm, day: p.ld, leap: false } };
    }
    if (!p.date) return null;
    const [y, m, d] = p.date.split('-').map(Number);
    if (!y || y < 1900 || y > 2100) return null;
    const g = new Date(Date.UTC(y, m - 1, d, 4));
    const l = toLunar(g);
    return { year: yearInfo(l.year), greg: g, lunar: l };
  }, [p.cal, p.date, p.ly, p.lm, p.ld]);
  const hour = p.time ? +p.time.split(':')[0] : null;

  const steps = [
    { title: L('Китайский гороскоп', 'Chinese zodiac'), text: L('Введите дату рождения. Знак считается по китайскому Новому году, а не по 1 января, — поэтому январские и февральские дни рождения часто удивляют.', 'Enter your birth date. The sign follows Chinese New Year, not January 1, so January and February birthdays often surprise.') },
    { title: L('Стихия и время', 'Element and hour'), text: L('Каждый год — это стихия плюс животное (например, 丙午 — Огненная Лошадь). Час рождения даёт «внутреннее» животное.', 'Each year is an element plus an animal (丙午 is the Fire Horse). The birth hour gives your “inner” animal.') },
    { title: L('Совместимость', 'Compatibility'), text: L('Узнайте тайного друга, союзников и противоположный знак, или сравните двух людей.', 'Find your secret friend, allies and opposite sign, or compare two people.') },
  ];

  return (
    <div class="center-col zodiac-tool" style="max-width:1040px">
      <div style="display:flex;justify-content:center;margin-bottom:16px">
        <Seg value={p.tab} onChange={(tab) => set({ tab })} options={[{ v: 'me', label: L('Мой знак', 'My sign') }, { v: 'all', label: L('Все знаки', 'All signs') }, { v: 'match', label: L('Совместимость', 'Compatibility') }]} />
      </div>
      {p.tab === 'me' && <>
        <div class="card z-form">
          <div class="row wrap" style="gap:12px;align-items:flex-end">
            <div>
              <div class="label" style="margin-top:0">{L('Календарь', 'Calendar')}</div>
              <Seg value={p.cal} onChange={(cal) => set({ cal })} options={[{ v: 'solar', label: L('Обычный', 'Solar') }, { v: 'lunar', label: L('Лунный', 'Lunar') }]} />
            </div>
            {p.cal === 'solar' ? (
              <label class="grow"><div class="label" style="margin-top:0">{L('Дата рождения', 'Birth date')}</div><input class="input" type="date" min="1900-01-31" max="2100-12-31" value={p.date} onInput={(e) => set({ date: (e.target as HTMLInputElement).value })} /></label>
            ) : (
              <div class="row grow" style="gap:6px">
                <label><div class="label" style="margin-top:0">{L('Год', 'Year')}</div><input class="input" type="number" min="1900" max="2100" value={p.ly} onInput={(e) => set({ ly: +(e.target as HTMLInputElement).value })} style="width:96px" /></label>
                <label><div class="label" style="margin-top:0">{L('Месяц', 'Month')}</div><select class="input" value={p.lm} onChange={(e) => set({ lm: +(e.target as HTMLSelectElement).value })}>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
                <label><div class="label" style="margin-top:0">{L('День', 'Day')}</div><select class="input" value={p.ld} onChange={(e) => set({ ld: +(e.target as HTMLSelectElement).value })}>{Array.from({ length: 30 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
              </div>
            )}
            <label><div class="label" style="margin-top:0">{L('Время', 'Time')} <span class="muted small">({L('если знаете', 'optional')})</span></div><input class="input" type="time" value={p.time} onInput={(e) => set({ time: (e.target as HTMLInputElement).value })} /></label>
          </div>
          {birth && <BoundaryNote birth={birth} />}
        </div>
        {birth ? <SignDetails y={birth.year} hour={hour} personal /> : (
          <div class="card empty">
            <div class="z-wheel">{ANIMALS.map((a, i) => <span key={i} class="hz" style={`--a:${i * 30}deg`}>{a.zh}</span>)}</div>
            <p>{L('Введите дату рождения, чтобы узнать свой знак, стихию и год.', 'Enter your birth date to see your sign, element and year.')}</p>
            <div class="row wrap" style="justify-content:center">{[1990, 1995, 2000, 2008].map((y) => <button key={y} class="chip btn sm" onClick={() => set({ date: `${y}-06-15`, cal: 'solar' })}>{y}</button>)}</div>
          </div>
        )}
      </>}
      {p.tab === 'all' && <>
        <div class="z-grid">
          {ANIMALS.map((a, i) => (
            <button key={i} class={'z-tile' + (p.pick === i ? ' on' : '')} onClick={() => set({ pick: i })}>
              <Glyph i={i} size={54} /><b>{t(a.name)}</b><span class="small muted">{a.py} · {L('место', 'place')} {a.race}</span>
            </button>
          ))}
        </div>
        <SignDetails y={nearestYear(p.pick)} hour={null} />
      </>}
      {p.tab === 'match' && <Match p={p} set={set} />}
      <Tour id="zodiac" steps={steps} open={tour} onClose={() => setTour(false)} />
    </div>
  );
}

function nearestYear(animal: number): YearInfo {
  let y = NOW_YEAR.year;
  while (yearInfo(y).animal !== animal) y--;
  return yearInfo(y);
}

function BoundaryNote({ birth }: { birth: { year: YearInfo; greg: Date | null; lunar: { year: number; month: number; day: number } } }) {
  if (!birth.greg) return null;
  const gy = birth.greg.getUTCFullYear();
  const ny = newYearDate(gy);
  const dateStr = (d: Date) => d.toLocaleDateString(L('ru-RU', 'en-GB'), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return (
    <div class="small z-note">
      <Icon name="history" size={14} />
      <span>
        {L('Лунная дата', 'Lunar date')}: {birth.lunar.year} · {birth.lunar.month} {L('мес.', 'mo.')} · {birth.lunar.day} {L('день', 'day')}.{' '}
        {ny && <>{L('Китайский Новый год в', 'Chinese New Year in')} {gy}: <b>{dateStr(ny)}</b>. {birth.lunar.year < gy ? Lf('Вы родились до него, поэтому ваш знак — по {0} году.', 'You were born before it, so your sign follows {0}.', gy - 1) : ''}</>}
      </span>
    </div>
  );
}

function SignDetails({ y, hour, personal }: { y: YearInfo; hour: number | null; personal?: boolean }) {
  const a = ANIMALS[y.animal];
  const e = ELEMENTS[y.elem];
  const fr = friendsOf(y.animal);
  const yr = yearFor(y.animal, NOW_YEAR);
  const stemBranch = STEMS[y.stem] + BRANCHES[y.animal];
  const phrase = `我属${a.zh}。`;
  const years = useMemo(() => { const out: YearInfo[] = []; for (let yy = 1924; yy <= 2043; yy++) { const yi = yearInfo(yy); if (yi.animal === y.animal) out.push(yi); } return out; }, [y.animal]);
  const share = () => copyText(Lf('Я — {0} ({1}, {2}). {3} — Darhaal Chinese', 'I am a {0} ({1}, {2}). {3} — Darhaal Chinese', signName(y.elem, y.animal, settings.get().ui !== 'ru'), stemBranch, y.year, phrase) + ' ' + location.href.split('#')[0] + '#/zodiac');
  return (
    <div class="z-details">
      <div class="z-hero" style={`--c:${e.color}`}>
        <div class="z-hero-glyph hz">{a.zh}</div>
        <div class="grow">
          <div class="kicker" style="color:rgba(255,255,255,.8)">{personal ? L('Ваш знак', 'Your sign') : L('Знак', 'Sign')} · {y.year}</div>
          <h2>{personal ? signName(y.elem, y.animal) : t(a.name)}</h2>
          <div class="z-sub"><span class="hz">{stemBranch}</span> {STEM_PY[y.stem]}{BRANCH_PY[y.animal]} · <span class="hz">{e.zh}{a.zh}</span> · {y.yang ? L('Ян', 'Yang') : L('Инь', 'Yin')}</div>
          <div class="row wrap" style="margin-top:10px;gap:6px">{a.traits.map((x) => <span key={x[0]} class="z-pill">{t(x)}</span>)}</div>
        </div>
        <div class="z-hero-actions">
          <button class="btn sm" onClick={share}><Icon name="share" size={14} />{L('Поделиться', 'Share')}</button>
        </div>
      </div>
      {personal && (
        <div class={'card z-year ' + yr.tone}>
          <div class="kicker">{L('Ваш', 'Your')} {NOW_YEAR.year} — <span class="hz">{STEMS[NOW_YEAR.stem]}{BRANCHES[NOW_YEAR.animal]}</span> {signName(NOW_YEAR.elem, NOW_YEAR.animal)}</div>
          <h3><span class="hz">{yr.zh}</span> · {t(yr.name)}</h3>
          <p>{t(yr.text)}</p>
        </div>
      )}
      <div class="z-cols">
        <div class="card z-sec"><div class="kicker">{L('Характер', 'Character')}</div><p>{t(a.story)}</p>
          <dl><dt>{L('Сильные стороны', 'Strengths')}</dt><dd>{t(a.strengths)}</dd><dt>{L('Над чем работать', 'Watch out for')}</dt><dd>{t(a.watch)}</dd></dl>
        </div>
        <div class="card z-sec"><div class="kicker">{L('Любовь и работа', 'Love and work')}</div>
          <dl><dt>{L('В любви', 'In love')}</dt><dd>{t(a.love)}</dd><dt>{L('В работе', 'At work')}</dt><dd>{t(a.work)}</dd><dt>{L('Профессии', 'Careers')}</dt><dd>{t(a.jobs)}</dd></dl>
        </div>
        <div class="card z-sec" style={`--c:${e.color}`}><div class="kicker">{L('Стихия', 'Element')} · <span class="hz" style="color:var(--c)">{e.zh}</span> {e.py}</div>
          <p>{t(e.text)}</p>
          <div class="z-cycle">
            <span><b class="hz" style={`color:${ELEMENTS[GENERATES[y.elem]].color}`}>{ELEMENTS[GENERATES[y.elem]].zh}</b> {L('питает', 'feeds')}: {t(ELEMENTS[GENERATES[y.elem]].name)}</span>
            <span><b class="hz" style={`color:${ELEMENTS[CONTROLS[y.elem]].color}`}>{ELEMENTS[CONTROLS[y.elem]].zh}</b> {L('сдерживает', 'controls')}: {t(ELEMENTS[CONTROLS[y.elem]].name)}</span>
            <span><b class="hz">{y.yang ? '阳' : '阴'}</b> {y.yang ? L('Ян — активная энергия', 'Yang — active energy') : L('Инь — мягкая энергия', 'Yin — receptive energy')}</span>
          </div>
        </div>
        <div class="card z-sec"><div class="kicker">{L('Друзья и соперники', 'Friends and rivals')}</div>
          <div class="z-rel">
            <RelRow label={L('Тайный друг', 'Secret friend')} zh="六合" list={[fr.secret]} />
            <RelRow label={L('Союзники', 'Allies')} zh="三合" list={fr.allies} />
            <RelRow label={L('Скрытое трение', 'Friction')} zh="六害" list={[fr.harm]} />
            <RelRow label={L('Противоположность', 'Opposite')} zh="六冲" list={[fr.clash]} />
          </div>
        </div>
        <div class="card z-sec"><div class="kicker">{L('На удачу', 'Lucky things')}</div>
          <dl class="z-lucky">
            <dt>{L('Числа', 'Numbers')}</dt><dd>{a.numbers.join(', ')}</dd>
            <dt>{L('Цвета', 'Colours')}</dt><dd>{t(a.colours)}</dd>
            <dt>{L('Цветы', 'Flowers')}</dt><dd>{t(a.flowers)}</dd>
            <dt>{L('Стороны света', 'Directions')}</dt><dd>{t(a.dirs)}</dd>
          </dl>
        </div>
        <div class="card z-sec"><div class="kicker">{L('Скажите по-китайски', 'Say it in Chinese')}</div>
          <button class="z-phrase" onClick={() => speak(phrase)}><span class="hz">{phrase}</span><span class="small">wǒ shǔ {a.py}. — {Lf('Я — {0}.', 'I am a {0}.', t(a.name))}</span><Icon name="sound" size={16} /></button>
          <button class="z-phrase" onClick={() => speak(a.idiom.zh)}><span class="hz">{a.idiom.zh}</span><span class="small">{a.idiom.py} — {t(a.idiom.m)}</span><Icon name="sound" size={16} /></button>
          {personal && hour !== null && <p class="small" style="margin-bottom:0">{L('Час рождения', 'Birth hour')} → {L('внутреннее животное', 'inner animal')}: <b class="hz">{ANIMALS[hourAnimal(hour)].zh}</b> {t(ANIMALS[hourAnimal(hour)].name)} ({BRANCHES[hourAnimal(hour)]}时)</p>}
        </div>
      </div>
      <div class="card z-sec">
        <div class="kicker">{L('Годы этого знака', 'Years of this sign')}</div>
        <div class="z-years">
          {years.map((yy) => (
            <span key={yy.year} class={'z-yr' + (yy.year === y.year ? ' on' : '')} style={`--c:${ELEMENTS[yy.elem].color}`}>
              <b>{yy.year}</b><span class="hz">{STEMS[yy.stem]}{BRANCHES[yy.animal]}</span><small>{t(ELEMENTS[yy.elem].name)}</small>
            </span>
          ))}
        </div>
        <p class="small muted" style="margin-bottom:0">{L('Год начинается с китайского Нового года (январь–февраль).', 'Each year starts at Chinese New Year (January–February).')}</p>
      </div>
    </div>
  );
}

function RelRow({ label, zh, list }: { label: string; zh: string; list: number[] }) {
  return (
    <div class="z-rel-row"><span class="small grow">{label} <span class="hz muted">{zh}</span></span>
      {list.map((i) => <span key={i} class="z-rel-chip"><Glyph i={i} size={30} />{t(ANIMALS[i].name)}</span>)}
    </div>
  );
}

function Match({ p, set }: { p: ZPrefs; set: (x: Partial<ZPrefs>) => void }) {
  const r = relation(p.a, p.b);
  const score = REL_SCORE[r];
  const ea = ANIMALS[p.a].elem, eb = ANIMALS[p.b].elem;
  const elemNote = GENERATES[ea] === eb || GENERATES[eb] === ea ? L('Стихии питают друг друга — это добавляет тепла.', 'Their elements feed each other, which adds warmth.') : CONTROLS[ea] === eb || CONTROLS[eb] === ea ? L('Одна стихия сдерживает другую — нужен баланс.', 'One element restrains the other — balance is needed.') : ea === eb ? L('Одна стихия — похожий темперамент.', 'Same element — a similar temperament.') : '';
  const Picker = ({ v, on }: { v: number; on: (i: number) => void }) => (
    <div class="z-picker">{ANIMALS.map((a, i) => <button key={i} class={'z-mini' + (v === i ? ' on' : '')} onClick={() => on(i)} title={t(a.name)} aria-label={t(a.name)}><span class="hz">{a.zh}</span></button>)}</div>
  );
  return (
    <div class="z-match">
      <div class="z-pair">
        <div class="card z-side"><Glyph i={p.a} size={80} /><b>{t(ANIMALS[p.a].name)}</b><Picker v={p.a} on={(a) => set({ a })} /></div>
        <div class="z-score">
          <svg viewBox="0 0 120 120" width="140" height="140"><circle cx="60" cy="60" r="52" fill="none" stroke="var(--line)" stroke-width="10" /><circle cx="60" cy="60" r="52" fill="none" stroke={score > 80 ? 'var(--jade)' : score > 55 ? '#c9952b' : 'var(--red)'} stroke-width="10" stroke-linecap="round" stroke-dasharray={`${(score / 100) * 327} 327`} transform="rotate(-90 60 60)" /></svg>
          <div class="z-score-n"><b>{score}%</b><span class="hz">{REL_TEXT[r].zh}</span></div>
        </div>
        <div class="card z-side"><Glyph i={p.b} size={80} /><b>{t(ANIMALS[p.b].name)}</b><Picker v={p.b} on={(b) => set({ b })} /></div>
      </div>
      <div class="card z-sec" style="text-align:center">
        <h3 style="margin:0 0 6px">{t(REL_TEXT[r].name)}</h3>
        <p style="margin:0">{t(REL_TEXT[r].text)} {elemNote}</p>
      </div>
      <div class="card z-sec">
        <div class="kicker">{L('Таблица совместимости', 'Compatibility table')} · {t(ANIMALS[p.a].name)}</div>
        <div class="z-table">
          {ANIMALS.map((x, i) => { const rr = relation(p.a, i); return (
            <button key={i} class={'z-cell ' + rr} onClick={() => set({ b: i })}><span class="hz">{x.zh}</span><small>{REL_SCORE[rr]}%</small></button>
          ); })}
        </div>
      </div>
    </div>
  );
}
