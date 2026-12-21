import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { L, Lf, persisted, useStore } from '../lib/store';
import { generate, latin, MBTI, rankChars, TRAITS, TRAIT_NAMES, type Gender, type GenOpts, type NameChar, type Trait, type Variant } from '../lib/names';
import { speak } from '../lib/speech';
import { Icon, Modal, Seg, Tour, copyText, download, toast, useTour } from '../ui/kit';

interface NamePrefs { tab: 'me' | 'friend' | 'class'; name: string; surname: string; gender: Gender; traits: Trait[]; mbti: string; useMbti: boolean; balance: number; count: 1 | 2; style: CardStyle; format: CardFormat; classList: string }
type CardStyle = 'seal' | 'ink' | 'jade' | 'gold';
type CardFormat = 'post' | 'story' | 'wide';
const prefs = persisted<NamePrefs>('dc.names', { tab: 'me', name: '', surname: '', gender: 'n', traits: [], mbti: 'INFP', useMbti: false, balance: 60, count: 2, style: 'seal', format: 'post', classList: '' });

const tr = (t: Trait) => L(TRAIT_NAMES[t][0], TRAIT_NAMES[t][1]);
const meaning = (c: NameChar) => L(c.ru, c.en);
const fullName = (v: Variant) => (v.surname ? v.surname.c : '') + v.given.map((g) => g.char.c).join('');
const fullPinyin = (v: Variant) => {
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  const given = v.given.map((g) => g.char.p).join('');
  return (v.surname ? cap(v.surname.p) + ' ' : '') + cap(given);
};
/** A guess from the name's ending, used for class lists. */
const guessGender = (n: string): Gender => (/(a|я|ia|ie|ya|ine|elle|ette|ina)$/i.test(n.trim()) && !/^(ilya|nikita|sasha|misha|luca|andrea)$/i.test(latin(n)) ? 'f' : 'm');

export function Names() {
  const p = useStore(prefs);
  const set = (patch: Partial<NamePrefs>) => prefs.set((x) => ({ ...x, ...patch }));
  const [idx, setIdx] = useState(0);
  const [overrides, setOverrides] = useState<Record<number, NameChar>>({});
  const [replace, setReplace] = useState<number | null>(null);
  const [card, setCard] = useState<'card' | 'ask' | null>(null);
  const [gift, setGift] = useState<string | null>(null);
  const [tour, setTour] = useTour('names');
  useEffect(() => { const f = () => setTour(true); window.addEventListener('dc:tour', f); return () => window.removeEventListener('dc:tour', f); }, []);

  // a gift link: #/names?n=Anna&s=&g=f&t=kg&c=2&v=0&from=Max
  useEffect(() => {
    const qs = new URLSearchParams(location.hash.split('?')[1] || '');
    if (!qs.get('n')) return;
    set({ tab: 'me', name: qs.get('n')!, surname: qs.get('s') || '', gender: (qs.get('g') as Gender) || 'n', traits: (qs.get('t') || '').split('').filter((x) => (TRAITS as readonly string[]).includes(x)) as Trait[], useMbti: false, count: qs.get('c') === '1' ? 1 : 2, balance: +(qs.get('b') || 60) });
    setIdx(+(qs.get('v') || 0));
    setGift(qs.get('from') || '');
    history.replaceState(null, '', '#/names');
  }, []);

  const opts: GenOpts = { gender: p.gender, traits: p.useMbti ? MBTI[p.mbti] : p.traits, balance: p.balance, count: p.count };
  const variants = useMemo(() => (p.name.trim() ? generate(p.name, p.surname, opts, 8) : []), [p.name, p.surname, p.gender, p.traits.join(), p.useMbti, p.mbti, p.balance, p.count]);
  useEffect(() => { setOverrides({}); if (idx >= variants.length) setIdx(0); }, [variants]);
  const base = variants[Math.min(idx, variants.length - 1)];
  const v: Variant | undefined = base && { ...base, given: base.given.map((g, i) => (overrides[i] ? { ...g, char: overrides[i] } : g)) };
  const go = (d: number) => { setIdx((idx + d + variants.length) % variants.length); setOverrides({}); };

  const toggleTrait = (t: Trait) => {
    const has = p.traits.includes(t);
    if (!has && p.traits.length >= 2) { set({ traits: [p.traits[1], t] }); return; }
    set({ traits: has ? p.traits.filter((x) => x !== t) : [...p.traits, t] });
  };

  const shareLink = () => {
    if (!v) return;
    const qs = new URLSearchParams({ n: p.name, s: p.surname, g: p.gender, t: (p.useMbti ? MBTI[p.mbti] : p.traits).join(''), c: String(p.count), b: String(p.balance), v: String(idx) });
    copyText(location.href.split('#')[0] + '#/names?' + qs.toString());
  };

  const steps = [
    { title: L('Китайское имя', 'A Chinese name'), text: L('Введите имя латиницей или кириллицей. Мы подберём иероглифы, похожие по звучанию и с хорошим смыслом.', 'Type your name in Latin or Cyrillic letters. We pick characters that sound alike and mean something good.') },
    { title: L('Характер', 'Character'), text: L('Выберите до двух черт или тип MBTI. Ползунок решает, что важнее: звучание или смысл.', 'Choose up to two traits or an MBTI type. The slider sets what matters more: sound or meaning.') },
    { title: L('Ваш вариант', 'Your pick'), text: L('Нажмите на иероглиф, чтобы заменить его. Листайте варианты, слушайте, скачивайте карточку или спросите друзей, какой лучше.', 'Tap a character to swap it. Browse variants, listen, download a card or ask friends which is best.') },
  ];

  return (
    <div class="center-col names-tool" style="max-width:1100px">
      <div style="display:flex;justify-content:center;margin-bottom:16px">
        <Seg value={p.tab} onChange={(tab) => set({ tab })} options={[{ v: 'me', label: L('Для себя', 'For me') }, { v: 'friend', label: L('Для друга', 'For a friend') }, { v: 'class', label: L('Для класса', 'For a class') }]} />
      </div>
      {gift !== null && (
        <div class="gift-banner"><span class="hz" style="font-size:28px">礼</span><div class="grow"><b>{gift ? Lf('{0} подобрал(а) вам китайское имя', '{0} picked a Chinese name for you', gift) : L('Вам подарили китайское имя', 'Someone picked a Chinese name for you')}</b><div class="small muted">{L('Можно оставить его или подобрать своё.', 'Keep it or make your own.')}</div></div><button class="btn sm ghost icon" onClick={() => setGift(null)} aria-label={L('Закрыть', 'Close')}><Icon name="close" size={14} /></button></div>
      )}
      {p.tab === 'class' ? <ClassBadges p={p} set={set} /> : (
        <div class="names-grid">
          <div class="card names-form">
            <label class="label" for="nm-name">{p.tab === 'friend' ? L('Имя друга', 'Friend’s name') : L('Ваше имя', 'Your name')}</label>
            <input id="nm-name" class="input big-input" value={p.name} placeholder={L('Анна, Max, Sophia…', 'Anna, Max, Sophia…')} onInput={(e) => set({ name: (e.target as HTMLInputElement).value })} />
            <label class="label" for="nm-sur">{L('Фамилия', 'Surname')} <span class="muted small">({L('необязательно', 'optional')})</span></label>
            <input id="nm-sur" class="input" value={p.surname} placeholder={L('Иванова, Smith…', 'Smith, Ivanova…')} onInput={(e) => set({ surname: (e.target as HTMLInputElement).value })} />
            <div class="label">{L('Пол', 'Gender')}</div>
            <Seg full value={p.gender} onChange={(gender) => set({ gender })} options={[{ v: 'f', label: L('Женский', 'Female') }, { v: 'n', label: L('Любой', 'Neutral') }, { v: 'm', label: L('Мужской', 'Male') }]} />
            <div class="row" style="margin-top:14px"><div class="label grow" style="margin:0">{L('Характер', 'Character')}</div>
              <Seg value={p.useMbti ? 'mbti' : 'traits'} onChange={(x) => set({ useMbti: x === 'mbti' })} options={[{ v: 'traits', label: L('Черты', 'Traits') }, { v: 'mbti', label: 'MBTI' }]} />
            </div>
            {p.useMbti ? (
              <div class="mbti-grid">{Object.keys(MBTI).map((m) => <button key={m} class={'chip-btn' + (p.mbti === m ? ' on' : '')} onClick={() => set({ mbti: m })}>{m}</button>)}</div>
            ) : (
              <div class="trait-grid">{TRAITS.map((t) => (
                <button key={t} class={'chip-btn' + (p.traits.includes(t) ? ' on' : '')} onClick={() => toggleTrait(t)} aria-pressed={p.traits.includes(t)}>
                  <span class="hz">{TRAIT_NAMES[t][2]}</span>{tr(t)}
                </button>
              ))}</div>
            )}
            <div class="small muted" style="margin-top:4px">{p.useMbti ? `${p.mbti}: ${MBTI[p.mbti].map(tr).join(', ')}` : L('До двух черт', 'Up to two traits')}</div>
            <div class="label">{L('Что важнее', 'What matters more')}</div>
            <div class="balance"><span>{L('Смысл', 'Meaning')}</span><input type="range" min="0" max="100" value={p.balance} onInput={(e) => set({ balance: +(e.target as HTMLInputElement).value })} aria-label={L('Звучание или смысл', 'Sound or meaning')} /><span>{L('Звучание', 'Sound')}</span></div>
            <div class="label">{L('Иероглифов в имени', 'Characters in the name')}</div>
            <Seg full value={p.count} onChange={(count) => set({ count })} options={[{ v: 1, label: '1' }, { v: 2, label: '2' }]} />
          </div>
          <div class="names-result">
            {!v ? (
              <div class="card name-empty">
                <div class="hz" style="font-size:80px;color:var(--line-2)">名</div>
                <p class="muted">{L('Введите имя, и здесь появится его китайский вариант.', 'Type a name and its Chinese version appears here.')}</p>
                <div class="row wrap" style="justify-content:center">{['Anna', 'Max', 'Sophia', 'Иван', 'Дарья', 'David'].map((x) => <button key={x} class="chip btn sm" onClick={() => set({ name: x })}>{x}</button>)}</div>
              </div>
            ) : <>
              <div class={'name-badge style-' + p.style}>
                <div class="nb-top"><span>{p.name}{p.surname ? ' ' + p.surname : ''}</span><span class="nb-seal hz">{fullName(v).slice(-1)}</span></div>
                <div class="nb-chars">
                  {v.surname && <div class="nb-char sur"><small>{v.surname.p}</small><b class="hz">{v.surname.c}</b><span>{L('фамилия', 'surname')}</span></div>}
                  {v.given.map((g, i) => (
                    <button key={i} class="nb-char" onClick={() => setReplace(i)} title={L('Заменить иероглиф', 'Replace this character')}>
                      <small>{g.char.p}</small><b class="hz">{g.char.c}</b><span>{meaning(g.char)}</span><i class="swap"><Icon name="swap" size={12} /></i>
                    </button>
                  ))}
                </div>
                <div class="nb-py">{fullPinyin(v)}</div>
              </div>
              <div class="row wrap name-actions">
                <button class="btn sm icon" onClick={() => go(-1)} aria-label={L('Предыдущий вариант', 'Previous variant')}><Icon name="back" size={16} /></button>
                <span class="small">{L('Вариант', 'Variant')} <b>{idx + 1}</b> {L('из', 'of')} {variants.length}</span>
                <button class="btn sm icon" onClick={() => go(1)} aria-label={L('Следующий вариант', 'Next variant')}><span style="display:inline-flex;transform:scaleX(-1)"><Icon name="back" size={16} /></span></button>
                <span class="grow" />
                <button class="btn sm" onClick={() => speak(fullName(v))}><Icon name="sound" size={14} />{L('Слушать', 'Listen')}</button>
                <button class="btn sm" onClick={() => copyText(`${fullName(v)} (${fullPinyin(v)})`)}><Icon name="copy" size={14} />{L('Копировать', 'Copy')}</button>
                <a class="btn sm" href={'#/sheets?w=' + encodeURIComponent(fullName(v))}><Icon name="pen" size={14} />{L('Прописи', 'Practise')}</a>
              </div>
              <div class="row wrap name-actions">
                <button class="btn primary sm" onClick={() => setCard('card')}><Icon name="download" size={14} />{L('Карточка-картинка', 'Image card')}</button>
                <button class="btn sm" onClick={() => setCard('ask')}><Icon name="list" size={14} />{L('Спросить друзей', 'Ask friends')}</button>
                <button class="btn sm" onClick={shareLink}><Icon name="share" size={14} />{p.tab === 'friend' ? L('Подарить ссылкой', 'Gift as a link') : L('Ссылка', 'Link')}</button>
              </div>
              <div class="card explain-card">
                <div class="kicker">{L('Почему так', 'Why this name')}</div>
                {v.surname && <p class="small"><b class="hz">{v.surname.c}</b> {v.surname.p} — {L('распространённая китайская фамилия, ближе всего по звучанию к', 'a common Chinese surname, closest in sound to')} «{p.surname}».</p>}
                {v.given.map((g, i) => (
                  <div key={i} class="ex-row">
                    <span class="ex-src">{g.syl.src}</span><span class="muted">→</span><b class="hz" style="font-size:24px">{g.char.c}</b><span>{g.char.p}</span>
                    <span class="grow small">{meaning(g.char)}{g.char.t ? ' · ' + [...g.char.t].map((t) => tr(t as Trait).toLowerCase()).join(', ') : ''}</span>
                    <span class="meter" title={L('Похожесть звучания', 'Sound match')}><i style={`width:${Math.round(Math.min(1, g.sound) * 100)}%`} /></span>
                  </div>
                ))}
                <p class="small muted">{L('Полоска — насколько слог похож по звучанию. В китайском имени фамилия идёт первой.', 'The bar shows how close the sound is. In Chinese the surname comes first.')}</p>
              </div>
              {variants.length > 1 && <>
                <div class="label">{L('Другие варианты', 'Other variants')}</div>
                <div class="variants">
                  {variants.map((x, i) => (
                    <button key={i} class={'var-chip' + (i === idx ? ' on' : '')} onClick={() => { setIdx(i); setOverrides({}); }}>
                      <b class="hz">{fullName(x)}</b><span class="small">{x.given.map((g) => meaning(g.char)).join(' + ')}</span>
                    </button>
                  ))}
                </div>
              </>}
            </>}
          </div>
        </div>
      )}
      {replace !== null && v && <ReplaceModal v={v} i={replace} opts={opts} onClose={() => setReplace(null)} onPick={(c) => { setOverrides({ ...overrides, [replace]: c }); setReplace(null); }} />}
      {card && v && <CardModal kind={card} v={v} variants={variants} p={p} set={set} onClose={() => setCard(null)} />}
      <Tour id="names" steps={steps} open={tour} onClose={() => setTour(false)} />
    </div>
  );
}

function ReplaceModal({ v, i, opts, onClose, onPick }: { v: Variant; i: number; opts: GenOpts; onClose: () => void; onPick: (c: NameChar) => void }) {
  const others = v.given.filter((_, j) => j !== i).map((g) => g.char.c);
  const list = rankChars(v.given[i].syl, { ...opts, balance: Math.min(opts.balance, 75) }, others).slice(0, 16);
  return (
    <Modal onClose={onClose} label={L('Заменить иероглиф', 'Replace a character')}>
      <h2>{L('Заменить', 'Replace')} <span class="hz">{v.given[i].char.c}</span></h2>
      <p class="small muted">{L('Иероглифы со звучанием', 'Characters that sound like')} «{v.given[i].syl.src}»</p>
      <div class="rep-grid">
        {list.map((x) => (
          <button key={x.char.c} class={'rep' + (x.char.c === v.given[i].char.c ? ' on' : '')} onClick={() => onPick(x.char)}>
            <b class="hz">{x.char.c}</b><span>{x.char.p}</span><small>{meaning(x.char)}</small>
          </button>
        ))}
      </div>
    </Modal>
  );
}

// ---------- image cards ----------
const STYLES: Record<CardStyle, { bg: string[]; ink: string; sub: string; accent: string; label: () => string }> = {
  seal: { bg: ['#f7f1e6', '#efe4d0'], ink: '#1f1c18', sub: '#7a6f60', accent: '#c23a2b', label: () => L('Печать', 'Seal') },
  ink: { bg: ['#1c1a18', '#2c2824'], ink: '#f3ebdd', sub: '#b6a993', accent: '#e0563f', label: () => L('Тушь', 'Ink') },
  jade: { bg: ['#1f6f62', '#2f9e6e'], ink: '#ffffff', sub: '#d6efe6', accent: '#f4d27a', label: () => L('Нефрит', 'Jade') },
  gold: { bg: ['#fff4dc', '#f1d58e'], ink: '#4a3410', sub: '#8a6a2c', accent: '#b8402b', label: () => L('Золото', 'Gold') },
};
const FORMATS: Record<CardFormat, { w: number; h: number; label: () => string }> = {
  post: { w: 1080, h: 1080, label: () => L('Пост 1:1', 'Post 1:1') },
  story: { w: 1080, h: 1920, label: () => L('Сторис 9:16', 'Story 9:16') },
  wide: { w: 1600, h: 900, label: () => L('Широкая 16:9', 'Wide 16:9') },
};
const hanziFont = () => getComputedStyle(document.documentElement).getPropertyValue('--hanzi').trim() || 'serif';
const sansFont = '"Segoe UI", system-ui, sans-serif';

function drawBg(ctx: CanvasRenderingContext2D, w: number, h: number, st: (typeof STYLES)[CardStyle]) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, st.bg[0]); g.addColorStop(1, st.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = st.accent; ctx.globalAlpha = 0.5; ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, w - 72, h - 72); ctx.globalAlpha = 1;
}
function drawSeal(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, ch: string, st: (typeof STYLES)[CardStyle]) {
  ctx.fillStyle = st.accent; ctx.beginPath(); ctx.roundRect(x, y, s, s, s * 0.14); ctx.fill();
  ctx.fillStyle = st.bg[0]; ctx.font = `${s * 0.66}px ${hanziFont()}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(ch, x + s / 2, y + s / 2 + s * 0.04);
}
function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number, font: string) {
  let s = size;
  do { ctx.font = `${s}px ${font}`; s -= 4; } while (ctx.measureText(text).width > maxW && s > 12);
}

export function drawNameCard(c: HTMLCanvasElement, v: Variant, src: string, style: CardStyle, format: CardFormat) {
  const { w, h } = FORMATS[format];
  const st = STYLES[style];
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  drawBg(ctx, w, h, st);
  const chars = [...(v.surname ? [{ c: v.surname.c, p: v.surname.p, m: '' }] : []), ...v.given.map((g) => ({ c: g.char.c, p: g.char.p, m: meaning(g.char) }))];
  const tall = h > w;
  const cell = Math.min((w - 200) / chars.length, tall ? 380 : h * 0.42);
  const top = tall ? h * 0.3 : h * 0.22;
  ctx.textAlign = 'center';
  ctx.fillStyle = st.sub; ctx.font = `600 ${Math.round(w * 0.028)}px ${sansFont}`; ctx.textBaseline = 'alphabetic';
  ctx.fillText(L('Моё китайское имя', 'My Chinese name').toUpperCase(), w / 2, top - cell * 0.32);
  chars.forEach((x, i) => {
    const cx = w / 2 + (i - (chars.length - 1) / 2) * cell;
    ctx.fillStyle = st.sub; ctx.font = `${Math.round(cell * 0.15)}px ${sansFont}`;
    ctx.fillText(x.p, cx, top);
    ctx.fillStyle = st.ink; ctx.font = `${Math.round(cell * 0.78)}px ${hanziFont()}`; ctx.textBaseline = 'top';
    ctx.fillText(x.c, cx, top + cell * 0.06);
    ctx.textBaseline = 'alphabetic';
    if (x.m) { ctx.fillStyle = st.sub; fitText(ctx, x.m, cell * 0.92, Math.round(cell * 0.11), sansFont); ctx.fillText(x.m, cx, top + cell * 1.05); }
  });
  ctx.fillStyle = st.ink; fitText(ctx, fullPinyin(v), w - 200, Math.round(w * 0.05), `600 ${sansFont}`.replace('600 ', ''));
  ctx.font = `600 ${ctx.font}`;
  ctx.fillText(fullPinyin(v), w / 2, top + cell * 1.3 + (tall ? 40 : 10));
  ctx.fillStyle = st.sub; ctx.font = `${Math.round(w * 0.026)}px ${sansFont}`;
  ctx.fillText(src, w / 2, top + cell * 1.3 + (tall ? 100 : 60));
  drawSeal(ctx, w - 160, h - 160, 92, '达', st);
  ctx.textAlign = 'left'; ctx.fillStyle = st.sub; ctx.font = `600 ${Math.round(Math.max(22, w * 0.02))}px ${sansFont}`; ctx.textBaseline = 'middle';
  ctx.fillText('Darhaal Chinese', 72, h - 114);
}

export function drawAskCard(c: HTMLCanvasElement, list: Variant[], src: string, style: CardStyle, format: CardFormat) {
  const { w, h } = FORMATS[format];
  const st = STYLES[style];
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  drawBg(ctx, w, h, st);
  const tall = h > w;
  ctx.textAlign = 'center'; ctx.fillStyle = st.ink; ctx.textBaseline = 'alphabetic';
  fitText(ctx, L('Какое китайское имя мне выбрать?', 'Which Chinese name should I pick?'), w - 180, Math.round(w * 0.048), `700 ${sansFont}`);
  ctx.fillText(L('Какое китайское имя мне выбрать?', 'Which Chinese name should I pick?'), w / 2, tall ? h * 0.18 : h * 0.17);
  ctx.fillStyle = st.sub; ctx.font = `${Math.round(w * 0.028)}px ${sansFont}`;
  ctx.fillText(src, w / 2, (tall ? h * 0.18 : h * 0.17) + w * 0.05);
  const items = list.slice(0, 3);
  items.forEach((v, i) => {
    const boxW = tall ? w - 200 : (w - 240) / 3, boxH = tall ? h * 0.18 : h * 0.5;
    const x = tall ? 100 : 100 + i * (boxW + 20), y = tall ? h * 0.3 + i * (boxH + 40) : h * 0.32;
    ctx.fillStyle = st.ink; ctx.globalAlpha = 0.07; ctx.beginPath(); ctx.roundRect(x, y, boxW, boxH, 28); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = st.accent; ctx.font = `800 ${Math.round(boxH * 0.16)}px ${sansFont}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('ABC'[i], x + 28, y + 22);
    ctx.textAlign = 'center'; ctx.fillStyle = st.ink;
    const name = fullName(v);
    fitText(ctx, name, boxW - 80, Math.round(boxH * (tall ? 0.48 : 0.34)), hanziFont());
    ctx.fillText(name, x + boxW / 2, y + boxH * 0.18);
    ctx.fillStyle = st.sub; ctx.textBaseline = 'alphabetic';
    fitText(ctx, fullPinyin(v), boxW - 60, Math.round(boxH * 0.09), sansFont);
    ctx.fillText(fullPinyin(v), x + boxW / 2, y + boxH * (tall ? 0.8 : 0.7));
    const m = v.given.map((g) => meaning(g.char)).join(' + ');
    fitText(ctx, m, boxW - 60, Math.round(boxH * 0.07), sansFont);
    ctx.fillText(m, x + boxW / 2, y + boxH * (tall ? 0.93 : 0.84));
  });
  drawSeal(ctx, w - 160, h - 160, 92, '达', st);
  ctx.textAlign = 'left'; ctx.fillStyle = st.sub; ctx.font = `600 ${Math.round(Math.max(22, w * 0.02))}px ${sansFont}`; ctx.textBaseline = 'middle';
  ctx.fillText('Darhaal Chinese', 72, h - 114);
}

function CardModal({ kind, v, variants, p, set, onClose }: { kind: 'card' | 'ask'; v: Variant; variants: Variant[]; p: NamePrefs; set: (x: Partial<NamePrefs>) => void; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const src = p.name + (p.surname ? ' ' + p.surname : '');
  const list = [v, ...variants.filter((x) => fullName(x) !== fullName(v))].slice(0, 3);
  useEffect(() => {
    if (!ref.current) return;
    document.fonts?.ready.then(() => {
      if (kind === 'card') drawNameCard(ref.current!, v, src, p.style, p.format);
      else drawAskCard(ref.current!, list, src, p.style, p.format);
    });
  }, [p.style, p.format, kind, fullName(v)]);
  const save = () => ref.current!.toBlob((b) => b && download(`${fullName(v)}-${p.format}.png`, b));
  const share = async () => {
    ref.current!.toBlob(async (b) => {
      if (!b) return;
      const file = new File([b], `${fullName(v)}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: fullName(v) }); } catch { /* cancelled */ } }
      else { save(); toast(L('Картинка сохранена — отправьте её друзьям', 'Image saved — send it to friends')); }
    });
  };
  return (
    <Modal onClose={onClose} label={L('Картинка', 'Image')}>
      <h2>{kind === 'card' ? L('Карточка с именем', 'Name card') : L('Спросить друзей', 'Ask friends')}</h2>
      {kind === 'ask' && <p class="small muted">{L('Три варианта на одной картинке: выложите в сторис с опросом A / B / C.', 'Three options in one image: post it with an A / B / C poll.')}</p>}
      <div class="row wrap" style="margin:8px 0;gap:8px">
        <Seg value={p.style} onChange={(style) => set({ style })} options={(Object.keys(STYLES) as CardStyle[]).map((k) => ({ v: k, label: STYLES[k].label() }))} />
        <Seg value={p.format} onChange={(format) => set({ format })} options={(Object.keys(FORMATS) as CardFormat[]).map((k) => ({ v: k, label: FORMATS[k].label() }))} />
      </div>
      <canvas ref={ref} class="card-canvas" />
      <div class="row" style="margin-top:10px">
        <button class="btn primary grow" onClick={save}><Icon name="download" size={16} />{L('Скачать PNG', 'Download PNG')}</button>
        <button class="btn" onClick={share}><Icon name="share" size={16} />{L('Поделиться', 'Share')}</button>
      </div>
    </Modal>
  );
}

// ---------- class badges ----------
function ClassBadges({ p, set }: { p: NamePrefs; set: (x: Partial<NamePrefs>) => void }) {
  const rows = p.classList.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 60);
  const badges = rows.map((row) => {
    const m = row.match(/^(.*?)(?:\s+([жмfm]))?$/i)!;
    const parts = m[1].split(/\s+/);
    const g: Gender = m[2] ? (/[жf]/i.test(m[2]) ? 'f' : 'm') : guessGender(parts[0]);
    const v = generate(parts[0], parts.slice(1).join(' '), { gender: g, traits: [], balance: 75, count: 2 }, 1)[0];
    return { row: m[1], v };
  });
  return (
    <div>
      <div class="card no-print" style="padding:16px">
        <div class="label" style="margin-top:0">{L('Список учеников — по одному в строке', 'Students — one per line')}</div>
        <textarea class="input" rows={6} value={p.classList} placeholder={'Анна Петрова\nМаксим\nSophia Smith ж'} onInput={(e) => set({ classList: (e.target as HTMLTextAreaElement).value })} />
        <div class="row wrap small muted" style="margin-top:6px">
          <span class="grow">{L('Пол угадывается по имени; можно дописать «ж» или «м» в конце строки.', 'Gender is guessed from the name; add “f” or “m” at the end of a line.')}</span>
          <button class="btn primary sm" disabled={!badges.length} onClick={() => window.print()}><Icon name="print" size={14} />{L('Печать бейджей', 'Print badges')} · {badges.length}</button>
        </div>
      </div>
      <div class="badges">
        {badges.map((b, i) => b.v && (
          <div key={i} class="badge">
            <div class="hz badge-hz">{fullName(b.v)}</div>
            <div class="badge-py">{fullPinyin(b.v)}</div>
            <div class="badge-src">{b.row}</div>
            <div class="badge-m">{b.v.given.map((g) => meaning(g.char)).join(' · ')}</div>
          </div>
        ))}
      </div>
      {!badges.length && <div class="empty">{L('Вставьте имена — появятся бейджи для печати.', 'Paste names — printable badges appear here.')}</div>}
    </div>
  );
}

