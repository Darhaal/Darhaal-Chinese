import { useEffect, useRef } from 'preact/hooks';
import { TILT, drawGatherer, drawMower, preparePeople, smooth } from './focus-people';
import { RICE, ROWS, WOMEN, betweenSwings, drawBits, drawCut, edge } from './focus-rice';

// The painted valley (.f-scene in styles.css) with three people at the rice harvest (focus-people.ts), an endless walk:
// they step in place and the field goes back under them. Ahead of the grandfather the rice stands, behind him it is mown.
// While the timer rests they rest too.

const PLATE = { w: 1536, h: 1024 }; // valley.webp; it covers the screen and sticks to the bottom
const HORIZON = 698; // the far edge of the field in it
const TALL = 168, GROUND = 966; // the people, in the pixels of the picture
const PACE = 0.16; // body heights a second
const NEAR = TALL * PACE;
// The picture is cut into strips, the near ground runs faster than the far one.
const STRIPS = [{ from: 0, to: HORIZON, speed: 1.4 }, { from: HORIZON, to: 788, speed: NEAR * 0.38 }, { from: 788, to: 878, speed: NEAR * 0.62 }, { from: 878, to: PLATE.h, speed: NEAR }];

export function FocusScene({ working, up }: { working: boolean; up: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ working, up });
  live.current = { working, up };

  useEffect(() => {
    const el = canvas.current!, g = el.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const mist = document.createElement('canvas');
    mist.width = mist.height = 256;
    const f = mist.getContext('2d')!, haze = f.createRadialGradient(128, 128, 0, 128, 128, 128);
    haze.addColorStop(0, 'rgba(255,246,230,.55)'); haze.addColorStop(0.5, 'rgba(255,246,230,.22)'); haze.addColorStop(1, 'rgba(255,246,230,0)');
    f.fillStyle = haze; f.fillRect(0, 0, 256, 256);

    const plate = new Image();
    plate.src = './scene/valley.webp';
    const rice = new Image();
    rice.src = './scene/rice.webp';
    const rest: number[] = [0, 1, 2].map(() => (live.current.up ? 0 : 1)); // 0 on their feet, 1 at rest: the grandfather, the young woman, the grandmother
    let raf = 0, last = -1e4, wasUp = live.current.up, turned = -1e4, walked = 0, pace = 0; // `walked`: seconds of walking so far, `pace`: 0 standing, 1 walking; `turned`: when they were last told to get up or sit down

    const draw = (ms: number, dt: number) => {
      const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(2, devicePixelRatio || 1), now = live.current;
      if (!w || !h) return;
      if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) { el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); }
      const t = still.matches ? 12 : ms / 1000, dark = document.documentElement.dataset.theme === 'dark';
      const k = Math.max(w / PLATE.w, h / PLATE.h), at = (y: number) => h - (PLATE.h - y) * k, horizon = at(HORIZON);
      const plain = () => { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; };
      plain();
      g.clearRect(0, 0, w, h);
      // everyone sets off together once the last one is up, and stops when the timer does
      // a swing that has begun is finished first, so nothing hangs in the air
      const off = !still.matches && ((now.working && ms - turned > 2400) || (pace > 0.95 && !betweenSwings(walked * PACE)));
      pace = off ? Math.min(1, pace + dt / 1200) : Math.max(0, pace - dt / 500);
      walked += (pace * dt) / 1000;
      if (plate.complete && plate.naturalWidth) for (const { from, to, speed } of STRIPS) {
        // the picture and its mirror image take turns, so there is never a seam
        const wide = PLATE.w * k, gone = walked * speed * k + (PLATE.w * k - w) / 2, first = Math.floor(gone / wide), y = at(from), tall = (to - from) * k + 1;
        for (let i = first; i * wide - gone < w; i++) {
          const x = i * wide - gone, flip = i % 2 !== 0;
          g.setTransform(flip ? -dpr : dpr, 0, 0, dpr, (flip ? x + wide : x) * dpr, 0);
          g.drawImage(plate, 0, from, PLATE.w, Math.min(to - from + 1 / k, PLATE.h - from), -0.5, y, wide + 1, tall);
        }
      }
      plain();
      g.lineCap = g.lineJoin = 'round';

      // drifting mist
      g.globalAlpha = dark ? 0.25 : 1;
      for (let i = 0; i < 4; i++) {
        const r = w * (0.26 + 0.05 * i), x = ((i * 0.31 + t * (0.0035 + i * 0.0012)) % 1.6 - 0.3) * w, y = horizon - (0.045 + 0.05 * i) * h;
        g.drawImage(mist, x - r, y - r * 0.14, 2 * r, 0.28 * r);
      }
      // two flocks, one of them is always on its way
      g.strokeStyle = dark ? '#aab3cf' : '#5f6b63'; g.globalAlpha = dark ? 0.35 : 0.55;
      for (let j = 0; j < 2; j++) {
        const fly = (t / 44 + 0.18 + j * 0.5) % 1;
        for (let i = 0; i < 7 - j * 2; i++) {
          const side = i % 2 ? 1 : -1, n = Math.ceil(i / 2), z = (0.8 + 0.1 * (i % 3)) * (j ? 0.75 : 1), flap = Math.sin(t * 5 + i * 0.9 + j) * 4 * z;
          const x = (fly * 1.3 - 0.12) * w - n * 20 * z, y = h * (0.3 - 0.09 * fly - j * 0.1) + side * n * 9 * z + Math.sin(t + i) * 3;
          g.lineWidth = 1.5 * z;
          g.beginPath(); g.moveTo(x - 8 * z, y - flap); g.quadraticCurveTo(x - 3 * z, y - 2, x, y); g.quadraticCurveTo(x + 3 * z, y - 2, x + 8 * z, y - flap); g.stroke();
        }
      }

      if (now.up !== wasUp) { wasUp = now.up; turned = ms; }
      // one after another they stop and sit down, or get up
      if (!now.up && pace > 0) turned = ms;
      const since = ms - turned;
      rest.forEach((r, i) => { if (still.matches || since > 300 + i * 450) rest[i] = still.matches ? (now.up ? 0 : 1) : Math.max(0, Math.min(1, r + (now.up ? -dt : dt) / 1100)); });

      const unit = TALL * k, way = walked * PACE, x0 = Math.max(w * 0.5, Math.min(w - unit * 1.25, unit * 2.9));
      const place = (x: number) => g.setTransform(unit * dpr, 0, 0, unit * dpr, x * dpr, at(GROUND) * dpr);
      const row = ({ z, size, slip }: (typeof ROWS)[number], n: number) => {
        if (!rice.complete || !rice.naturalWidth) return;
        plain();
        const tall = RICE.h * size * k, wide = RICE.w * size * k, y = at(GROUND + z * TILT * TALL) - tall, gone = walked * NEAR * k + slip * k, from = x0 + edge(way, n) * unit;
        // the stalks do not end in a straight line
        g.save(); g.beginPath(); g.moveTo(from, y - 9);
        for (let i = 0; i <= 8; i++) g.lineTo(from + ((i * 5) % 3) * 2.5 * k, y + (tall * i) / 8);
        g.lineTo(w + 9, y + tall); g.lineTo(w + 9, y - 9); g.closePath();
        g.clip();
        for (let i = Math.floor((gone + from) / wide); i * wide - gone < w; i++) {
          const x = i * wide - gone, flip = i % 2 !== 0;
          g.setTransform(flip ? -dpr : dpr, 0, 0, dpr, (flip ? x + wide : x) * dpr, 0);
          g.drawImage(rice, -0.5, y, wide + 1, tall);
        }
        g.restore();
      };
      g.globalAlpha = 1;
      ROWS.forEach(row);
      if (preparePeople(unit * dpr)) {
        place(x0); drawCut(g, way, rice, TALL);
        place(x0 + WOMEN[1] * unit); drawGatherer(g, 'gran', 1, smooth(rest[2]), t, way);
        place(x0 + WOMEN[0] * unit); drawGatherer(g, 'young', 0, smooth(rest[1]), t, way);
        place(x0); drawMower(g, smooth(rest[0]), t, way); drawBits(g, way);
      }
      plain();
      // moonlight over everything
      if (dark) { g.globalCompositeOperation = 'multiply'; g.fillStyle = '#4c5891'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; }
    };

    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      if (still.matches && ms - last < 1000) return;
      const dt = Math.min(100, ms - last);
      last = ms;
      draw(ms, dt);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <div class="f-scene no-print" aria-hidden="true"><canvas ref={canvas} /></div>;
}
