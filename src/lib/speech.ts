import { settings } from './store';

// Text to speech through the browser's own voices. Chinese voices exist in Edge and Chrome on
// Windows (Microsoft Xiaoxiao / Google 普通话) and on phones; when none is found we say so.

let voices: SpeechSynthesisVoice[] = [];
function refresh() {
  if (typeof speechSynthesis === 'undefined') return;
  voices = speechSynthesis.getVoices();
}
if (typeof speechSynthesis !== 'undefined') {
  refresh();
  speechSynthesis.addEventListener?.('voiceschanged', refresh);
}

export function chineseVoice(): SpeechSynthesisVoice | null {
  const zh = voices.filter((v) => /^zh|cmn/i.test(v.lang));
  return zh.find((v) => /zh-CN|cmn-Hans/i.test(v.lang) && /Xiaoxiao|Natural|Google/i.test(v.name))
    || zh.find((v) => /zh-CN/i.test(v.lang)) || zh[0] || null;
}

export function hasChineseVoice() { refresh(); return !!chineseVoice(); }

// Online voices (Edge) start 0.2-0.5 s after the request, so people press again. Cutting a phrase in
// the middle and starting over sounds like extra syllables, so a phrase already on its way is left
// to finish, and a new phrase waits until the old one has gone quiet.
let now = '';
let until = 0;
let timer = 0;

export function stopSpeaking() {
  clearTimeout(timer);
  now = '';
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}

export function speak(text: string, rate?: number) {
  if (typeof speechSynthesis === 'undefined') return false;
  refresh();
  const v = chineseVoice();
  const r = rate ?? settings.get().rate;
  if (text === now && Date.now() < until) return !!v;
  const busy = speechSynthesis.speaking || speechSynthesis.pending;
  stopSpeaking();
  now = text;
  until = Date.now() + 1500 + (text.length * 450) / r; // in case the browser never reports the end
  const say = () => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    if (v) u.voice = v;
    u.rate = r;
    u.onend = () => { if (now === text) now = ''; };
    speechSynthesis.speak(u);
  };
  if (busy) timer = window.setTimeout(say, 200); else say();
  return !!v;
}
