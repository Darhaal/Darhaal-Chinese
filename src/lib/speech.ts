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

export function speak(text: string, rate?: number) {
  if (typeof speechSynthesis === 'undefined') return false;
  refresh();
  const v = chineseVoice();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'zh-CN';
  if (v) u.voice = v;
  u.rate = rate ?? settings.get().rate;
  speechSynthesis.speak(u);
  return !!v;
}
