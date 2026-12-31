import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { L, persisted, useStore } from '../lib/store';
import { cnPinyin, cnToNum, digitsToCn, groups4, GROUP_UNIT, intToCn, moneyToCn, newsStyle, numToCn, percentToCn } from '../lib/numbers';
import { sandhi, toneClass, unmark } from '../lib/pinyin';
import { speak, stopSpeaking } from '../lib/speech';
import { Icon, Seg, Switch, Tour, copyText, useTour } from '../ui/kit';

type Mode = 'num' | 'money' | 'pct' | 'digits';
type PMode = 'listen' | 'read' | 'pick';
interface NumPrefs { tab: 'convert' | 'reverse' | 'practice'; mode: Mode; value: string; liang: boolean; yao: boolean; history: { v: string; m: Mode }[]; best: Record<string, number>; pmode: PMode; plevel: number }
const prefs = persisted<NumPrefs>('dc.numbers', { tab: 'convert', mode: 'num', value: '2026', liang: true, yao: true, history: [], best: {}, pmode: 'read', plevel: 1 });
const MAX = 16;

function CnLine({ cn, big }: { cn: string; big?: boolean }) {
  const py = cnPinyin(cn);
  const tones = sandhi([...cn], py.map((p) => unmark(p)[1] || 5));
  return (
    <div class={'cn-line' + (big ? ' big' : '')}>
      {[...cn].map((c, i) => (
        <ruby key={i} class="hz"><span>{c}</span><rt class={toneClass(tones[i])}>{py[i] === c ? '' : py[i]}</rt></ruby>
      ))}
    </div>
  );
}

function ResultCard({ title, cn, note }: { title: string; cn: string; note?: string }) {
  return (
    <div class="card num-card">
      <div class="row"><span class="kicker grow">{title}</span>
        <button class="btn sm icon ghost" onClick={() => speak(cn)} aria-label={L('Слушать', 'Listen')}><Icon name="sound" size={16} /></button>
        <button class="btn sm icon ghost" onClick={() => copyText(cn)} aria-label={L('Копировать', 'Copy')}><Icon name="copy" size={16} /></button>
      </div>
      <CnLine cn={cn} />
      {note && <div class="small muted">{note}</div>}
    </div>
  );
}

export function Numbers() {
  const p = useStore(prefs);
  const set = (patch: Partial<NumPrefs>) => prefs.set((x) => ({ ...x, ...patch }));
  const [tour, setTour] = useTour('numbers');
  useEffect(() => { const f = () => setTour(true); window.addEventListener('dc:tour', f); return () => window.removeEventListener('dc:tour', f); }, []);

  const v = p.value;
  const digitsOnly = v.replace(/[-.]/g, '');
  const press = (k: string) => prefs.set((st) => {
    let x = st.value;
    if (k === 'C') x = '';
    else if (k === '⌫') x = x.slice(0, -1);
    else if (k === '±') x = x.startsWith('-') ? x.slice(1) : '-' + x;
    else if (k === '.') { if (!x.includes('.') && st.mode !== 'digits') x = (x || '0') + '.'; }
    else if (/\d/.test(k)) {
      if (x.replace(/[-.]/g, '').length >= MAX) return st;
      if (st.mode === 'money' && /\.\d\d$/.test(x)) return st;
      x = x === '0' ? k : x === '-0' ? '-' + k : x + k;
    }
    return { ...st, value: x };
  });
  // keyboard
  useEffect(() => {
    if (p.tab !== 'convert') return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT' || document.querySelector('.overlay') || e.ctrlKey || e.metaKey) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === '.' || e.key === ',') press('.');
      else if (e.key === 'Backspace') press('⌫');
      else if (e.key === 'Escape' || e.key === 'Delete') press('C');
      else if (e.key === '-') press('±');
      else if (e.key === 'Enter') speak(main);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const clean = v.replace(/\.$/, '') || '0';
  const main = useMemo(() => {
    if (p.mode === 'money') return moneyToCn(clean).spoken;
    if (p.mode === 'pct') return percentToCn(clean);
    if (p.mode === 'digits') return digitsToCn(clean, p.yao);
    return numToCn(clean, { liang: p.liang });
  }, [clean, p.mode, p.liang, p.yao]);

  // remember in history after a pause
  useEffect(() => {
    if (!v || v === '-') return;
    const t = setTimeout(() => {
      prefs.set((x) => ({ ...x, history: [{ v, m: x.mode }, ...x.history.filter((h) => !(h.v === v && h.m === x.mode))].slice(0, 20) }));
    }, 1500);
    return () => clearTimeout(t);
  }, [v, p.mode]);

  const intPart = clean.replace('-', '').split('.')[0];
  const gs = groups4(intPart.replace(/^0+(?=\d)/, ''));
  const pretty = (s: string) => { const [i, f] = s.split('.'); return i.replace(/\B(?=(\d{4})+(?!\d))/g, ' ') + (f !== undefined ? '.' + f : ''); };

  const steps = [
    { title: L('Числа по-китайски', 'Numbers in Chinese'), text: L('Наберите число на клавиатуре или кнопками. Сразу видно, как его написать, произнести и прочитать вслух.', 'Type a number on the keyboard or the keypad and see how to write, say and hear it.') },
    { title: L('Группы по 4', 'Groups of 4'), text: L('Китайский считает десятками тысяч: 万 (10 000) и 亿 (100 000 000). Разбор покажет, как число делится на группы и где нужен 零.', 'Chinese counts in ten-thousands: 万 and 亿. The breakdown shows the groups and where 零 goes.') },
    { title: L('Режимы', 'Modes'), text: L('Деньги (块/元 и 大写 для чеков), проценты, цифры по одной для телефонов и годов. Есть обратный перевод и тренировка.', 'Money (块/元 and 大写 for cheques), percent, digit by digit for phones and years. Plus reverse and practice.') },
  ];

  return (
    <div class="center-col numbers-tool" style="max-width:1100px">
      <div style="display:flex;justify-content:center;margin-bottom:16px">
        <Seg value={p.tab} onChange={(tab) => set({ tab })} options={[{ v: 'convert', label: L('Цифры → китайский', 'Digits → Chinese') }, { v: 'reverse', label: L('Китайский → цифры', 'Chinese → digits') }, { v: 'practice', label: L('Тренировка', 'Practice') }]} />
      </div>
      {p.tab === 'convert' && (
        <div class="num-grid">
          <div class="num-left">
            <div class="card num-display">
              <div class="num-digits">{p.mode === 'money' && '¥'}{pretty(v || '0')}{p.mode === 'pct' && '%'}<span class="caret" /></div>
              <CnLine cn={main} big />
              <div class="row wrap" style="margin-top:10px">
                <button class="btn primary sm" onClick={() => speak(main)}><Icon name="sound" size={14} />{L('Слушать', 'Listen')}</button>
                <button class="btn sm" onClick={() => copyText(main)}><Icon name="copy" size={14} />{L('Копировать', 'Copy')}</button>
                <span class="grow" />
                <span class="small muted">{digitsOnly.length}/{MAX}</span>
              </div>
            </div>
            {p.mode === 'num' && <>
              <ResultCard title={L('Финансовая запись 大写', 'Financial 大写')} cn={numToCn(clean, { formal: true })} note={L('Пишут в чеках и договорах, чтобы цифру нельзя было подделать.', 'Used on cheques and contracts so the amount cannot be altered.')} />
              {newsStyle(clean) && <ResultCard title={L('Как в новостях', 'News style')} cn={newsStyle(clean)!} note={L('Так крупные числа пишут в СМИ и отчётах.', 'How media and reports write large numbers.')} />}
            </>}
            {p.mode === 'money' && <>
              <ResultCard title={L('Письменно', 'Written')} cn={moneyToCn(clean).written} note={L('元 · 角 · 分 — в ценниках и документах.', '元 · 角 · 分 — on price tags and documents.')} />
              <ResultCard title={L('В чеке 大写', 'Cheque 大写')} cn={moneyToCn(clean).formal} note={L('整 в конце значит «ровно», без копеек.', '整 at the end means “exactly”, no cents.')} />
            </>}
            {p.mode === 'num' && gs.length > 0 && intPart.length > 1 && (
              <div class="card num-card">
                <span class="kicker">{L('Разбор', 'Breakdown')}</span>
                <div class="groups">
                  {gs.map((g, i) => {
                    const unit = GROUP_UNIT[gs.length - 1 - i];
                    const zero = /^0+$/.test(g);
                    return (
                      <div key={i} class={'group' + (zero ? ' zero' : '')}>
                        <div class="g-digits">{g}</div>
                        <div class="hz g-cn">{zero ? '—' : intToCn(g, { liang: p.liang }, i === 0)}{unit && !zero ? unit : ''}</div>
                        <div class="small muted">{unit || L('единицы', 'units')}</div>
                      </div>
                    );
                  })}
                </div>
                <ol class="small explain">
                  <li>{L('Делим число на группы по 4 цифры справа: ', 'Split into groups of 4 from the right: ')}<b>{gs.join(' · ')}</b></li>
                  <li>{L('Каждую группу читаем как число до 9999 и добавляем её «разряд»: 万, 亿, 万亿.', 'Read each group as a number up to 9999 and add its unit: 万, 亿, 万亿.')}</li>
                  {/0/.test(intPart.replace(/0+$/, '')) && <li>{L('Нули внутри числа читаются одним 零, нули в конце не читаются.', 'Zeros inside are read as one 零; trailing zeros are silent.')}</li>}
                  {/^1\d$/.test(gs[0]) && <li>{L('В начале числа 10–19 говорят 十, а не 一十.', 'At the start, 10–19 is 十, not 一十.')}</li>}
                  {p.liang && /2/.test(intPart) && <li>{L('Перед 百, 千, 万, 亿 двойку обычно говорят 两.', 'Before 百, 千, 万, 亿 a two is usually 两.')}</li>}
                </ol>
                <PlaceTable digits={intPart} />
              </div>
            )}
          </div>
          <div class="num-right">
            <Seg full value={p.mode} onChange={(mode) => set({ mode, value: mode === 'digits' ? p.value.replace(/[-.]/g, '') : p.value })} options={[{ v: 'num', label: L('Число', 'Number') }, { v: 'money', label: L('Деньги', 'Money') }, { v: 'pct', label: '%' }, { v: 'digits', label: L('Цифры', 'Digits') }]} />
            <div class="keypad">
              {['7', '8', '9', '⌫', '4', '5', '6', 'C', '1', '2', '3', '±', '0', '00', '.', '万'].map((k) => (
                <button key={k} class={'key' + (/\d/.test(k) ? '' : ' fn')} onClick={() => (k === '00' ? (press('0'), press('0')) : k === '万' ? [0, 0, 0, 0].forEach(() => press('0')) : press(k))} disabled={(k === '.' && p.mode === 'digits') || (k === '±' && p.mode !== 'num')}>{k === '万' ? '×万' : k}</button>
              ))}
            </div>
            {p.mode === 'num' && <Switch checked={p.liang} onChange={(liang) => set({ liang })}>{L('两 вместо 二 перед 百/千/万', '两 instead of 二 before 百/千/万')}</Switch>}
            {p.mode === 'digits' && <Switch checked={p.yao} onChange={(yao) => set({ yao })}>{L('1 как 幺 (yāo) — в телефонах', '1 as 幺 (yāo) — phone style')}</Switch>}
            <div class="label">{L('Попробуйте', 'Try')}</div>
            <div class="row wrap">
              {(p.mode === 'money' ? ['9.9', '35.5', '128', '1999.99'] : p.mode === 'digits' ? ['2026', '13812345678', '110', '520'] : p.mode === 'pct' ? ['5', '12.5', '99.9', '300'] : ['15', '101', '2026', '10086', '100000', '12345678']).map((x) => (
                <button key={x} class="chip btn sm" onClick={() => set({ value: x })}>{x}</button>
              ))}
            </div>
            {p.history.length > 0 && <>
              <div class="row" style="margin-top:14px"><div class="label grow" style="margin:0">{L('История', 'History')}</div><button class="btn sm ghost" onClick={() => set({ history: [] })}>{L('Очистить', 'Clear')}</button></div>
              <div class="hist">
                {p.history.slice(0, 8).map((h) => (
                  <button key={h.m + h.v} class="hist-row" onClick={() => set({ value: h.v, mode: h.m })}>
                    <b>{h.v}{h.m === 'pct' ? '%' : ''}</b>
                    <span class="hz ell">{h.m === 'money' ? moneyToCn(h.v.replace(/\.$/, '')).spoken : h.m === 'pct' ? percentToCn(h.v.replace(/\.$/, '')) : h.m === 'digits' ? digitsToCn(h.v, p.yao) : numToCn(h.v.replace(/\.$/, '') || '0', { liang: p.liang })}</span>
                  </button>
                ))}
              </div>
            </>}
          </div>
        </div>
      )}
      {p.tab === 'reverse' && <Reverse />}
      {p.tab === 'practice' && <Practice p={p} set={set} />}
      <Tour id="numbers" steps={steps} open={tour} onClose={() => setTour(false)} />
    </div>
  );
}

function PlaceTable({ digits }: { digits: string }) {
  const d = digits.replace(/^0+(?=\d)/, '');
  if (d.length < 2) return null;
  const units = ['个', '十', '百', '千', '万', '十万', '百万', '千万', '亿', '十亿', '百亿', '千亿', '万亿', '十万亿', '百万亿', '千万亿'];
  const cols = [...d].map((c, i) => ({ c, u: units[d.length - 1 - i] }));
  return (
    <div class="place-wrap">
      <table class="place">
        <tbody>
          <tr>{cols.map((x, i) => <th key={i} class={'hz' + ((d.length - 1 - i) % 4 === 0 ? ' edge' : '')}>{x.u}</th>)}</tr>
          <tr>{cols.map((x, i) => <td key={i} class={(x.c === '0' ? 'z' : '') + ((d.length - 1 - i) % 4 === 0 ? ' edge' : '')}>{x.c}</td>)}</tr>
        </tbody>
      </table>
    </div>
  );
}

function Reverse() {
  const [s, setS] = useState('一千零二十四');
  const r = cnToNum(s);
  return (
    <div style="max-width:640px;margin:0 auto">
      <div class="card" style="padding:6px">
        <input class="input hz-sans" style="font-size:26px;height:60px;border:0" value={s} onInput={(e) => setS((e.target as HTMLInputElement).value)} placeholder="三千五百万" aria-label={L('Китайское число', 'Chinese number')} />
      </div>
      <div class="row wrap" style="margin:8px 0">
        {['两千零二十六', '十万零五', '三亿四千万', '百分之十二点五', '壹仟贰佰叁拾肆圆', '幺三八', '负零点五'].map((x) => <button key={x} class="chip btn sm hz-sans" onClick={() => setS(x)}>{x}</button>)}
      </div>
      <div class="card num-display" style="text-align:center">
        {r ? <>
          <div class="num-digits" style="justify-content:center">{r.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}</div>
          <div class="small muted">{L('Проверка обратно', 'Back check')}: <span class="hz">{r.endsWith('%') ? percentToCn(r.slice(0, -1)) : numToCn(r.replace('%', ''))}</span></div>
        </> : <div class="muted">{s.trim() ? L('Не похоже на китайское число. Используйте 零一二…九十百千万亿, 两, 点, 负, 百分之, 大写.', 'Not a Chinese number. Use 零一二…九十百千万亿, 两, 点, 负, 百分之, 大写.') : L('Введите китайское число', 'Type a Chinese number')}</div>}
      </div>
    </div>
  );
}

const LEVELS = [
  { n: 1, label: () => '0–99', gen: () => String(Math.floor(Math.random() * 100)) },
  { n: 2, label: () => '100–9 999', gen: () => String(100 + Math.floor(Math.random() * 9900)) },
  { n: 3, label: () => L('до 亿', 'up to 亿'), gen: () => { const d = 5 + Math.floor(Math.random() * 4); let s = String(1 + Math.floor(Math.random() * 9)); for (let i = 1; i < d; i++) s += Math.random() < 0.35 ? '0' : String(Math.floor(Math.random() * 10)); return s; } },
  { n: 4, label: () => L('亿 и дроби', '亿 & decimals'), gen: () => { if (Math.random() < 0.4) return (Math.floor(Math.random() * 1000) + Math.random()).toFixed(1 + Math.floor(Math.random() * 2)); const d = 9 + Math.floor(Math.random() * 4); let s = String(1 + Math.floor(Math.random() * 9)); for (let i = 1; i < d; i++) s += Math.random() < 0.45 ? '0' : String(Math.floor(Math.random() * 10)); return s; } },
];
const ROUNDS = 10;

function distractors(ans: string): string[] {
  const out = new Set<string>();
  const tries = [
    () => ans.replace(/0(?=[1-9])/, ''),
    () => ans + '0',
    () => ans.length > 1 ? ans.slice(0, -1) : ans + '1',
    () => { const i = Math.floor(Math.random() * ans.length); const c = ans[i]; if (!/\d/.test(c)) return ans; return ans.slice(0, i) + ((+c + 1 + Math.floor(Math.random() * 8)) % 10) + ans.slice(i + 1); },
    () => { const i = ans.indexOf('0'); return i > 0 ? ans.slice(0, i) + '1' + ans.slice(i + 1) : ans; },
  ];
  let guard = 0;
  while (out.size < 3 && guard++ < 60) {
    const x = tries[Math.floor(Math.random() * tries.length)]().replace(/^0+(?=\d)/, '');
    if (x !== ans && x && !x.startsWith('.') && !x.endsWith('.')) out.add(x);
  }
  return [...out];
}

function Practice({ p, set }: { p: NumPrefs; set: (x: Partial<NumPrefs>) => void }) {
  const level = LEVELS[p.plevel - 1];
  const key = p.pmode + p.plevel;
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [q, setQ] = useState(() => level.gen());
  const [answer, setAnswer] = useState('');
  const [state, setState] = useState<'ask' | 'right' | 'wrong'>('ask');
  const [opts, setOpts] = useState<string[]>([]);
  const soon = useRef(0);
  const restart = () => { setRound(0); setScore(0); next(); };
  const next = () => {
    clearTimeout(soon.current);
    stopSpeaking();
    const x = level.gen();
    setQ(x); setAnswer(''); setState('ask');
    setOpts([x, ...distractors(x)].sort(() => Math.random() - 0.5));
    if (p.pmode === 'listen') soon.current = window.setTimeout(() => speak(numToCn(x, { liang: true })), 250);
  };
  useEffect(restart, [p.pmode, p.plevel]);
  useEffect(() => () => { clearTimeout(soon.current); stopSpeaking(); }, []);
  const done = round >= ROUNDS;
  const check = (val: string) => {
    if (state !== 'ask') return;
    const ok = val.replace(/\s/g, '').replace(/^0+(?=\d)/, '') === q;
    setState(ok ? 'right' : 'wrong');
    const sc = score + (ok ? 1 : 0);
    if (ok) setScore(sc);
    if (round + 1 >= ROUNDS && sc > (p.best[key] || 0)) set({ best: { ...p.best, [key]: sc } });
  };
  const cn = numToCn(q, { liang: true });
  return (
    <div style="max-width:640px;margin:0 auto">
      <div class="row wrap" style="justify-content:center;gap:10px">
        <Seg value={p.pmode} onChange={(pmode) => set({ pmode })} options={[{ v: 'listen', label: L('На слух', 'Listen') }, { v: 'read', label: L('Прочитать', 'Read') }, { v: 'pick', label: L('Выбрать запись', 'Pick') }]} />
        <Seg value={p.plevel} onChange={(plevel) => set({ plevel })} options={LEVELS.map((l) => ({ v: l.n, label: l.label() }))} />
      </div>
      <div class="card practice">
        <div class="row small muted"><span class="grow">{L('Вопрос', 'Question')} {Math.min(round + 1, ROUNDS)} / {ROUNDS}</span><span>{L('Счёт', 'Score')}: <b>{score}</b> · {L('рекорд', 'best')}: {p.best[key] || 0}</span></div>
        <div class="pbar"><i style={`width:${(round / ROUNDS) * 100}%`} /></div>
        {done ? (
          <div class="empty">
            <div class="hz" style="font-size:56px">{score >= 9 ? '优秀' : score >= 6 ? '不错' : '加油'}</div>
            <h2>{score} / {ROUNDS}</h2>
            <button class="btn primary" onClick={restart}>{L('Ещё раз', 'Again')}</button>
          </div>
        ) : <>
          <div class="p-q">
            {p.pmode === 'listen' && <button class="btn big-sound" onClick={() => speak(cn)} aria-label={L('Слушать ещё раз', 'Listen again')}><Icon name="sound" size={34} /></button>}
            {p.pmode === 'read' && <CnLine cn={cn} big />}
            {p.pmode === 'pick' && <div class="num-digits" style="justify-content:center">{q}</div>}
          </div>
          {p.pmode === 'pick' ? (
            <div class="p-opts">
              {opts.map((o) => (
                <button key={o} class={'p-opt hz' + (state !== 'ask' && o === q ? ' right' : '') + (state === 'wrong' && o === answer ? ' wrong' : '')} onClick={() => { setAnswer(o); check(o); }}>{numToCn(o, { liang: true })}</button>
              ))}
            </div>
          ) : (
            <form class="row" onSubmit={(e) => { e.preventDefault(); if (state === 'ask') check(answer); else { setRound(round + 1); next(); } }}>
              <input class={'input p-in ' + state} inputMode="decimal" autoFocus value={answer} onInput={(e) => setAnswer((e.target as HTMLInputElement).value)} placeholder={L('Цифрами', 'In digits')} readOnly={state !== 'ask'} />
              <button class="btn primary">{state === 'ask' ? L('Проверить', 'Check') : L('Дальше', 'Next')}</button>
            </form>
          )}
          {state !== 'ask' && (
            <div class={'p-fb ' + state}>
              <b>{state === 'right' ? L('Верно!', 'Correct!') : L('Не совсем', 'Not quite')}</b> {q} = <span class="hz">{cn}</span>
              {p.pmode === 'pick' && <button class="btn sm" style="margin-left:auto" onClick={() => { setRound(round + 1); next(); }}>{L('Дальше', 'Next')} →</button>}
            </div>
          )}
        </>}
      </div>
    </div>
  );
}
