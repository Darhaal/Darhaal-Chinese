// WebAudio: generative pentatonic music (6 styles) and synthesized ambient sounds. Nothing is downloaded.

let ctx: AudioContext | null = null;
let master: GainNode, musicBus: GainNode, ambBus: GainNode, reverb: ConvolverNode;
export function ac(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.5;
    ambBus = ctx.createGain(); ambBus.gain.value = 1; ambBus.connect(master);
    reverb = ctx.createConvolver(); reverb.buffer = impulse(3.2, 2.4);
    const wet = ctx.createGain(); wet.gain.value = 0.35;
    musicBus.connect(master); musicBus.connect(reverb); reverb.connect(wet); wet.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function impulse(sec: number, decay: number) {
  const c = ctx!, len = c.sampleRate * sec, b = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
  return b;
}
function noiseBuffer(kind: 'white' | 'pink' | 'brown', sec = 4) {
  const c = ctx!, len = c.sampleRate * sec, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
  let last = 0, b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'white') d[i] = w;
    else if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    else { b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
  }
  return b;
}

// ---------- chime ----------
let booked: { at: number; nodes: OscillatorNode[] } | null = null;
/** Ring the end-of-timer bell in `delay` seconds. It is booked on the audio clock, which keeps
 *  running when the browser slows down the timers of a background tab. */
export function bookChime(delay: number) {
  cancelChime();
  const c = ac(), at = c.currentTime + Math.max(0, delay);
  const nodes: OscillatorNode[] = [];
  for (const strike of [0, 1.9]) [880, 1318.5, 1760].forEach((f, i) => {
    const t = at + strike + i * 0.18;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 1.8);
    nodes.push(o);
  });
  booked = { at, nodes };
}
export function cancelChime() {
  booked?.nodes.forEach((o) => { try { o.stop(); } catch { /* already over */ } o.disconnect(); });
  booked = null;
}
/** The timer is up: ring now unless the booked bell has rung. The audio clock stands still while the
 *  computer sleeps, and then the booked bell is still ahead. */
export function ringNow() {
  const rang = !!booked && ac().currentTime > booked.at - 0.5;
  if (!rang) bookChime(0);
  booked = null;
}

// ---------- music ----------
export type Style = 'guzheng' | 'dizi' | 'lofi' | 'bells' | 'erhu' | 'pad';
export const STYLES: { id: Style; zh: string; ru: string; en: string; bpm: number }[] = [
  { id: 'guzheng', zh: '古筝', ru: 'Гучжэн', en: 'Guzheng', bpm: 72 },
  { id: 'dizi', zh: '笛子', ru: 'Флейта', en: 'Bamboo flute', bpm: 60 },
  { id: 'lofi', zh: '低保真', ru: 'Lo-fi', en: 'Lo-fi', bpm: 78 },
  { id: 'bells', zh: '编钟', ru: 'Колокола', en: 'Bells', bpm: 54 },
  { id: 'erhu', zh: '二胡', ru: 'Эрху', en: 'Erhu', bpm: 56 },
  { id: 'pad', zh: '云', ru: 'Облака', en: 'Clouds', bpm: 40 },
];
export const SONGS: Record<Style, { zh: string; ru: string; en: string; key: number }[]> = {
  guzheng: [{ zh: '高山流水', ru: 'Высокие горы, текущие воды', en: 'High mountains, flowing water', key: 0 }, { zh: '渔舟唱晚', ru: 'Песня рыбаков на закате', en: 'Fishermen’s evening song', key: 5 }, { zh: '春江花月', ru: 'Весенняя река в лунную ночь', en: 'Spring river under the moon', key: 2 }, { zh: '竹林清风', ru: 'Ветер в бамбуковой роще', en: 'Breeze in the bamboo', key: 7 }],
  dizi: [{ zh: '牧童晚归', ru: 'Пастушок идёт домой', en: 'Shepherd boy returns', key: 2 }, { zh: '山间晨雾', ru: 'Утренний туман в горах', en: 'Morning mist in the hills', key: 9 }, { zh: '鹧鸪飞', ru: 'Летят куропатки', en: 'Partridges in flight', key: 4 }, { zh: '湖心亭', ru: 'Беседка посреди озера', en: 'Pavilion on the lake', key: 0 }],
  lofi: [{ zh: '夜读', ru: 'Чтение ночью', en: 'Reading at night', key: 3 }, { zh: '雨窗', ru: 'Дождь за окном', en: 'Rain on the window', key: 8 }, { zh: '茶馆', ru: 'Чайная', en: 'Teahouse', key: 10 }, { zh: '写字', ru: 'Пишу иероглифы', en: 'Writing hanzi', key: 5 }],
  bells: [{ zh: '寺钟', ru: 'Колокол храма', en: 'Temple bell', key: 0 }, { zh: '风铃', ru: 'Колокольчики на ветру', en: 'Wind chimes', key: 7 }, { zh: '星河', ru: 'Звёздная река', en: 'River of stars', key: 4 }, { zh: '雪夜', ru: 'Снежная ночь', en: 'Snowy night', key: 9 }],
  erhu: [{ zh: '月夜', ru: 'Лунная ночь', en: 'Moonlit night', key: 2 }, { zh: '江河水', ru: 'Воды реки', en: 'River waters', key: 9 }, { zh: '长城谣', ru: 'Песня о Великой стене', en: 'Ballad of the Wall', key: 5 }, { zh: '秋思', ru: 'Осенние думы', en: 'Autumn thoughts', key: 0 }],
  pad: [{ zh: '云海', ru: 'Море облаков', en: 'Sea of clouds', key: 0 }, { zh: '深呼吸', ru: 'Глубокий вдох', en: 'Deep breath', key: 5 }, { zh: '静水', ru: 'Тихая вода', en: 'Still water', key: 3 }, { zh: '远山', ru: 'Далёкие горы', en: 'Distant hills', key: 7 }],
};

const PENTA = [0, 2, 4, 7, 9];
const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
function rng(seed: number) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function voice(style: Style, f: number, t: number, dur: number, vel: number) {
  const c = ctx!, g = c.createGain(); g.connect(musicBus);
  const env = (a: number, r: number, peak: number) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + r); };
  const osc = (type: OscillatorType, freq: number, to: AudioNode = g) => { const o = c.createOscillator(); o.type = type; o.frequency.value = freq; o.connect(to); o.start(t); o.stop(t + dur + 3); return o; };
  if (style === 'guzheng') {
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(700, t + 1.2); lp.connect(g);
    osc('triangle', f, lp); osc('sawtooth', f * 1.003, lp).detune.value = 4; env(0.005, 2.2, 0.22 * vel);
  } else if (style === 'dizi' || style === 'erhu') {
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = style === 'erhu' ? 1800 : 3000; lp.connect(g);
    const o = osc(style === 'erhu' ? 'sawtooth' : 'sine', f, lp);
    if (style === 'dizi') osc('triangle', f * 2, lp).frequency.value = f * 2;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5.2; lg.gain.value = f * 0.012; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t + 0.25); lfo.stop(t + dur + 3);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime((style === 'erhu' ? 0.11 : 0.13) * vel, t + 0.18); g.gain.setValueAtTime((style === 'erhu' ? 0.1 : 0.12) * vel, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
  } else if (style === 'lofi') {
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.connect(g);
    osc('sine', f, lp); osc('triangle', f * 2, lp); env(0.01, 1.6, 0.16 * vel);
  } else if (style === 'bells') {
    [1, 2.76, 5.4].forEach((r, i) => { const gg = c.createGain(); gg.gain.value = [1, 0.4, 0.15][i]; gg.connect(g); osc('sine', f * r, gg); });
    env(0.003, 3.5, 0.14 * vel);
  } else {
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(g);
    osc('sawtooth', f, lp).detune.value = -7; osc('sawtooth', f, lp).detune.value = 7;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05 * vel, t + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 2);
  }
}

let timer: number | null = null;
let crackle: AudioBufferSourceNode | null = null;
export function playMusic(style: Style, song: number) {
  stopMusic();
  const c = ac();
  const st = STYLES.find((s) => s.id === style)!;
  const key = 57 + SONGS[style][song].key - 12 * (style === 'pad' ? 1 : 0);
  const rand = rng(style.length * 97 + song * 7919 + 13);
  const beat = 60 / st.bpm;
  let next = c.currentTime + 0.1, step = 0, deg = 2;
  if (style === 'lofi') { crackle = c.createBufferSource(); crackle.buffer = noiseBuffer('white', 2); crackle.loop = true; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3000; const g = c.createGain(); g.gain.value = 0.012; crackle.connect(hp); hp.connect(g); g.connect(musicBus); crackle.start(); }
  const tick = () => {
    while (next < c.currentTime + 0.6) {
      const bar = Math.floor(step / 8);
      // phrase: a random walk over the pentatonic scale, rests keep it calm
      if (style === 'pad') {
        if (step % 8 === 0) { const root = [0, 3, 1, 4][bar % 4]; [0, 2, 4].forEach((d) => { const i = root + d; voice(style, midi(key + 12 * Math.floor(i / 5) + PENTA[i % 5]), next, beat * 8, 1); }); }
      } else {
        const restP = style === 'bells' ? 0.55 : style === 'dizi' || style === 'erhu' ? 0.35 : 0.3;
        const long = style === 'dizi' || style === 'erhu';
        if (!(long && step % 2) && rand() > restP) {
          deg = Math.max(0, Math.min(11, deg + Math.round((rand() - 0.5) * 4)));
          const m = key + 12 + 12 * Math.floor(deg / 5) + PENTA[deg % 5];
          voice(style, midi(m), next, beat * (long ? 2 : 1), 0.7 + rand() * 0.3);
        }
        if (step % 8 === 0) voice(style === 'bells' ? 'bells' : style === 'lofi' ? 'lofi' : 'pad', midi(key - 12 + PENTA[[0, 3, 4, 0][bar % 4] % 5]), next, beat * 8, 0.6);
      }
      next += beat / 2; step++;
    }
  };
  tick();
  timer = window.setInterval(tick, 200);
}
export function stopMusic() { if (timer) clearInterval(timer); timer = null; if (crackle) { try { crackle.stop(); } catch { /* */ } crackle = null; } }
export function setMusicVolume(v: number) { ac(); musicBus.gain.value = v; }

// ---------- ambient ----------
export type Amb = 'rain' | 'fire' | 'cafe' | 'train' | 'stream' | 'wind';
export const AMBIENTS: { id: Amb; zh: string; ru: string; en: string }[] = [
  { id: 'rain', zh: '雨', ru: 'Дождь', en: 'Rain' }, { id: 'fire', zh: '火', ru: 'Камин', en: 'Fire' }, { id: 'cafe', zh: '茶馆', ru: 'Чайная', en: 'Teahouse' },
  { id: 'train', zh: '火车', ru: 'Поезд', en: 'Train' }, { id: 'stream', zh: '溪', ru: 'Ручей', en: 'Stream' }, { id: 'wind', zh: '风', ru: 'Ветер', en: 'Wind' },
];
const live: Partial<Record<Amb, { gain: GainNode; stop: () => void }>> = {};
export function setAmbient(id: Amb, vol: number) {
  const c = ac();
  if (vol <= 0) { live[id]?.stop(); delete live[id]; return; }
  if (live[id]) { live[id]!.gain.gain.setTargetAtTime(vol, c.currentTime, 0.1); return; }
  const out = c.createGain(); out.gain.value = 0; out.gain.setTargetAtTime(vol, c.currentTime, 0.3); out.connect(ambBus);
  const nodes: AudioScheduledSourceNode[] = [];
  const src = (kind: 'white' | 'pink' | 'brown') => { const s = c.createBufferSource(); s.buffer = noiseBuffer(kind); s.loop = true; s.start(); nodes.push(s); return s; };
  const filt = (type: BiquadFilterType, f: number, q = 0.7) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const lfo = (rate: number, depth: number, target: AudioParam) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(target); o.start(); nodes.push(o); };
  let iv: number | null = null;
  const pops = (every: number, make: (t: number) => void) => { iv = window.setInterval(() => { if (Math.random() < 0.6) make(c.currentTime + Math.random() * every / 1000); }, every); };
  const ping = (t: number, f: number, dec: number, level: number, type: OscillatorType = 'sine') => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dec); o.connect(g); g.connect(out); o.start(t); o.stop(t + dec + 0.05); };
  if (id === 'rain') { const s = src('pink'); const hp = filt('highpass', 500), lp = filt('lowpass', 7000); const g = c.createGain(); g.gain.value = 0.7; s.connect(hp); hp.connect(lp); lp.connect(g); g.connect(out); pops(60, (t) => ping(t, 2500 + Math.random() * 3000, 0.03, 0.05)); }
  if (id === 'fire') { const s = src('brown'); const lp = filt('lowpass', 500); const g = c.createGain(); g.gain.value = 0.9; s.connect(lp); lp.connect(g); g.connect(out); lfo(0.3, 0.25, g.gain); pops(120, (t) => ping(t, 1200 + Math.random() * 2500, 0.015, 0.25, 'square')); }
  if (id === 'cafe') { const s = src('pink'); const bp = filt('bandpass', 700, 0.6); const g = c.createGain(); g.gain.value = 0.55; s.connect(bp); bp.connect(g); g.connect(out); lfo(0.17, 0.2, g.gain); lfo(0.07, 250, bp.frequency); pops(2500, (t) => ping(t, 2200 + Math.random() * 1200, 0.4, 0.05)); }
  if (id === 'train') { const s = src('brown'); const lp = filt('lowpass', 220); const g = c.createGain(); g.gain.value = 1.2; s.connect(lp); lp.connect(g); g.connect(out); let n = 0; iv = window.setInterval(() => { const t = c.currentTime + 0.02; const d = n++ % 4 < 2 ? 0 : 0.14; ping(t + d, 70, 0.12, 0.5, 'triangle'); }, 550); }
  if (id === 'stream') { const s = src('pink'); const bp = filt('bandpass', 1200, 0.9); const g = c.createGain(); g.gain.value = 0.9; s.connect(bp); bp.connect(g); g.connect(out); lfo(0.4, 400, bp.frequency); lfo(0.9, 0.15, g.gain); }
  if (id === 'wind') { const s = src('white'); const bp = filt('bandpass', 500, 2.5); const g = c.createGain(); g.gain.value = 0.35; s.connect(bp); bp.connect(g); g.connect(out); lfo(0.06, 300, bp.frequency); lfo(0.11, 0.2, g.gain); }
  live[id] = { gain: out, stop: () => { if (iv) clearInterval(iv); out.gain.setTargetAtTime(0, c.currentTime, 0.2); setTimeout(() => { nodes.forEach((n) => { try { n.stop(); } catch { /* */ } }); out.disconnect(); }, 800); } };
}
export function stopAllAmbient() { (Object.keys(live) as Amb[]).forEach((k) => setAmbient(k, 0)); }
