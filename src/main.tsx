import { render } from 'preact';
import './styles.css';
import { App } from './app';
import { loadHsk } from './lib/data';

render(<App />, document.getElementById('app')!);

// Splash: stay at least ~1.1 s (the brand moment), then fade once the HSK data is in.
const started = performance.now();
const hide = () => {
  const el = document.getElementById('splash');
  if (!el) return;
  el.classList.add('hide');
  setTimeout(() => el.remove(), 600);
};
loadHsk()
  .catch(() => undefined)
  .then(() => setTimeout(hide, Math.max(0, 1100 - (performance.now() - started))));

// Offline cache on a hosted site; skipped on file:// and in development.
if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const register = () => navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  // after the first paint and data load, so caching does not compete with them
  if (document.readyState === 'complete') setTimeout(register, 2000);
  else window.addEventListener('load', () => setTimeout(register, 2000));
}
