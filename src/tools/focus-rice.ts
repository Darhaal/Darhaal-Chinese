// The rice of the focus scene. Every stalk has one life: it stands in its row, the blade cuts it at the moment it passes,
// it is carried along and falls, lies on the ground, and goes into the hand of the woman who picks it up.
// Lengths are body heights from the mower's feet, see focus-people.ts.
import { GATHER, GRAB, OUT, PIVOT, REACHING, STRIDE, flat, gripOf, mix, passes, random, smooth, sprite, wrap } from './focus-people';

export const RICE = { w: 1536, h: 75 }; // rice.webp
/** Rows of standing rice: `z` is the depth, `size` the scale of the picture. Nothing stands between the mower and the viewer. */
export const ROWS = [{ z: -1.06, size: 1.2, slip: 310 }, { z: -0.72, size: 1.24, slip: 905 }, { z: -0.38, size: 1.28, slip: 0 }, { z: -0.03, size: 1.33, slip: 1260 }, { z: 0.34, size: 1.38, slip: 640 }];
export const WOMEN = [-1.2, -2.35]; // where the two women walk
const TUFTS = 7; // how many tufts of a row one swing takes
const FALL = 0.17; // the part of the cycle a cut tuft needs to come to rest
const LAID = 0.16; // where the fresh end of the swath lies when a swing starts

const reach = ROWS.map(({ z }) => { const turn = Math.asin(Math.max(-0.96, Math.min(0.96, z / OUT))); return { at: passes(turn), x: PIVOT + OUT * Math.cos(turn) }; });
/** Tuft `m` of the swing `n` in the row `r`: its place in the field, and when in the cycle the blade gets to it. */
const placed = (r: number, n: number, m: number) => reach[r].x + STRIDE * (reach[r].at + n - 1 + m / TUFTS);
const cutAt = (r: number, m: number) => reach[r].at + m * 0.005;
/** Where the uncut rice of the row `r` begins now. */
export function edge(way: number, r: number): number {
  const n = Math.floor(way / STRIDE), f = wrap(way / STRIDE);
  let m = 0;
  while (m < TUFTS && f >= cutAt(r, m)) m++;
  return placed(r, n, m) - way;
}

/** All that was cut has landed and the next swing is still ahead: a good moment to stop. */
export const betweenSwings = (way: number) => { const f = wrap(way / STRIDE); return f > 0.58 && f < 0.85; };

/** Tufts out of the picture of the rows, with soft sides: this is what falls. */
let tufts: HTMLCanvasElement[] = [];
const WIDE = 28;
function cutTufts(rice: HTMLImageElement) {
  tufts = [140, 420, 700, 980, 1260].map((from) => {
    const c = document.createElement('canvas'), q = c.getContext('2d')!;
    c.width = WIDE; c.height = RICE.h; q.drawImage(rice, from, 0, WIDE, RICE.h, 0, 0, WIDE, RICE.h);
    const soft = q.createLinearGradient(0, 0, WIDE, 0);
    for (const [k, a] of [[0, 0], [0.32, 1], [0.68, 1], [1, 0]]) soft.addColorStop(k, `rgba(0,0,0,${a})`);
    q.globalCompositeOperation = 'destination-in'; q.fillStyle = soft; q.fillRect(0, 0, WIDE, RICE.h);
    return c;
  });
}

/** The cut rice, drawn from the mower's feet. `tall`: a body height in the pixels of the picture. */
export function drawCut(g: CanvasRenderingContext2D, way: number, rice: HTMLImageElement, tall: number) {
  if (!tufts.length) { if (!rice.complete || !rice.naturalWidth) return; cutTufts(rice); }
  const now = way / STRIDE, base = g.globalAlpha;
  for (let n = Math.floor(now) - 9; n <= now; n++) for (let r = 0; r < ROWS.length; r++) for (let m = 0; m < TUFTS; m++) {
    const age = (now - n - cutAt(r, m)) / FALL;
    if (age < 0) continue;
    const id = n * 41 + r * 7.3 + m, a = random(id), b = random(id + 0.5), e = Math.min(1, age), move = smooth(e), fall = smooth((e - 0.05) / 0.9);
    // the foot of the tuft goes with the blade, then stays where it was left
    const lies = LAID + STRIDE * (n + (m + a) / TUFTS) - 0.2 - way, x0 = placed(r, n, m) + 0.06 - STRIDE * (n + cutAt(r, m) + FALL * e), depth = mix(ROWS[r].z, -0.34 + ROWS[r].z * 0.24 + (b - 0.5) * 0.16, move);
    let [x, y] = flat(mix(x0, lies, move), depth, Math.sin(e * Math.PI) * 0.03), turn = mix(-Math.PI / 2, (b - 0.5) * 0.5, fall), shown = smooth(e / 0.3);
    // into the hand of the woman who takes it
    const who = a < 0.6 ? 0 : 1, middle = lies + 0.2 + way - WOMEN[who], round = middle / GATHER - 0.45 + who * 0.5, c = Math.floor(round), late = (1 - (round - c)) * (GRAB - REACHING - 0.04);
    const q = way / GATHER + who * 0.5 - c, taken = (q - REACHING - late) / 0.05;
    if (taken >= 1) continue;
    if (taken > 0) { const [hx, hy] = gripOf(q), k = smooth(taken); x = mix(x, hx + WOMEN[who] - 0.1, k); y = mix(y, hy, k); turn = mix(turn, 0.1, k); shown *= 1 - smooth((taken - 0.7) / 0.3); }
    if (e < 1) {
      const pic = tufts[(m + r + n * 2) % tufts.length], size = ROWS[r].size / tall;
      g.save(); g.globalAlpha = base * (1 - smooth((e - 0.5) / 0.5)); g.translate(x, y); g.rotate(turn + Math.PI / 2); g.drawImage(pic, (-WIDE / 2) * size, -RICE.h * size * (1 - 0.3 * fall), WIDE * size, RICE.h * size * (1 - 0.3 * fall)); g.restore();
    }
    if (shown > 0) { g.globalAlpha = base * shown; sprite(g, 'stalk', [x, y], turn, 0.85 + a * 0.3); }
  }
  g.globalAlpha = base;
}

/** Bits of leaves and grains that fly up from under the blade, drawn over everyone. */
const BITS = 6, FLY = 0.28; // for one tuft; the longest flight, as a part of the cycle
const GREENS = ['#7d8f38', '#a3a443', '#dcb94c', '#64792f', '#efd277'];
export function drawBits(g: CanvasRenderingContext2D, way: number) {
  const n = Math.floor(way / STRIDE), f = wrap(way / STRIDE), base = g.globalAlpha;
  g.lineCap = 'round';
  for (let r = 0; r < ROWS.length; r++) for (let m = 0; m < TUFTS; m++) for (let i = 0; i < BITS; i++) {
    const id = n * 311 + r * 47 + m * 7.7 + i * 1.31, a = random(id), b = random(id + 0.37), c = random(id + 0.71), e = (f - cutAt(r, m)) / (FLY * (0.55 + 0.45 * b));
    if (e <= 0 || e >= 1) continue;
    // thrown along the way of the blade, up and into the field, slowed by the air
    const out = 1 - (1 - e) ** 1.7, high = 0.08 + 4 * (0.05 + 0.34 * a * a) * e * (1 - e);
    const [x, y] = flat(placed(r, n, m) - STRIDE * (n + cutAt(r, m)) + (b - 0.32) * 0.62 * out - STRIDE * (f - cutAt(r, m)), ROWS[r].z - (0.1 + 0.35 * c) * out, high * (1 - e * e * 0.5));
    const turn = c * 6 + e * (a - 0.5) * 16, long = i % 3 ? 0.012 + 0.02 * b : 0.005, dx = Math.cos(turn) * long, dy = Math.sin(turn) * long;
    g.globalAlpha = base * smooth(e / 0.08) * (1 - smooth((e - 0.75) / 0.25));
    g.strokeStyle = GREENS[Math.floor(c * GREENS.length)]; g.lineWidth = i % 3 ? 0.0065 : 0.012;
    g.beginPath(); g.moveTo(x - dx, y - dy); g.lineTo(x + dx, y + dy); g.stroke();
  }
  g.globalAlpha = base;
}
