// The three people of the focus scene: the grandfather mows, the young woman and the grandmother gather.
// They are painted puppets: people.webp holds the parts of the body, and the joints below put them together. The motion is
// worked out for the joints alone. Everything is in body heights: feet at 0,0, up is negative, everyone faces and walks right.
// `way` is how far the field has moved back under them; every motion of the work hangs on it, so nothing slides.

type Point = [number, number];
type Pen = CanvasRenderingContext2D;
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
export const mid = (a: Point, b: Point, k: number): Point => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
export const wrap = (x: number) => ((x % 1) + 1) % 1;
export const random = (n: number) => wrap(Math.sin(n * 127.1) * 43758.5453);
const heading = (a: Point, b: Point) => Math.atan2(b[1] - a[1], b[0] - a[0]);

// ---- the painted parts ---------------------------------------------------------------------------------------------
const SCALE = 440; // pixels of the sheet in one body height
// In the sheet: x, y, width, height; then, from the corner of the part, the joint it hangs on and the next one.
// <parts> generated together with people.webp from the painted sheets, which are kept outside the repository
const PARTS = {
  basket: [388, 0, 158, 194, 66, 124.1, 48.4, 185.7],
  bowl: [811, 535, 49, 30, 24.9, 15.8, 3, 3.6],
  bunch: [43, 535, 189, 67, 38.8, 27.4, 161.8, 27.4],
  granBlink: [0, 212, 125, 166, 43.6, 123.5, 98.5, 95.3],
  granBody: [130, 0, 128, 210, 85.7, 17, 64.2, 176.5],
  granFoot: [730, 535, 79, 32, 22, 5.9, 22, 28.6],
  granHand: [338, 535, 53, 53, 14.5, 7.5, 35.2, 35.2],
  granHead: [508, 212, 125, 166, 43.6, 123.5, 98.5, 95.3],
  granLower: [946, 380, 38, 93, 21.5, 19.7, 24.5, 84.2],
  granShin: [783, 380, 65, 124, 35.2, 21.9, 24.9, 121],
  granSmile: [127, 212, 125, 166, 43.6, 123.5, 98.5, 95.3],
  granSmileBlink: [254, 212, 125, 166, 43.6, 123.5, 98.5, 95.3],
  granThigh: [411, 380, 69, 148, 36.1, 29.8, 36.1, 122.2],
  granUpper: [608, 380, 52, 147, 26.3, 26, 25.6, 123],
  oldBlink: [805, 212, 168, 153, 63.4, 123.9, 113, 92],
  oldBody: [260, 0, 126, 201, 89.4, 22, 59.1, 174.2],
  oldFoot: [565, 535, 82, 33, 21.6, 7, 21.6, 30.4],
  oldHand: [234, 535, 47, 60, 13.5, 9.5, 27.6, 40],
  oldHead: [635, 212, 168, 153, 63.4, 123.9, 113, 92],
  oldLower: [0, 535, 41, 92, 20.1, 21.3, 22.4, 84.5],
  oldShin: [850, 380, 54, 122, 28.6, 21.3, 21.6, 120.4],
  oldSmile: [0, 380, 168, 153, 63.4, 123.9, 113, 92],
  oldSmileBlink: [170, 380, 168, 153, 63.4, 123.9, 113, 92],
  oldThigh: [482, 380, 70, 147, 32.1, 31.3, 38.6, 123.7],
  oldUpper: [662, 380, 52, 143, 26.7, 23.6, 27.5, 120.5],
  pipe: [862, 535, 117, 17, 1.6, 12.4, 42.4, 12.4],
  stalk: [393, 535, 170, 34, 2.1, 8.5, 114.1, 7.5],
  youngBlink: [548, 0, 125, 166, 43.6, 123.5, 101.7, 93.7],
  youngBody: [0, 0, 128, 210, 85.7, 17, 64.2, 176.5],
  youngFoot: [649, 535, 79, 32, 22, 5.9, 22, 28.6],
  youngHand: [283, 535, 53, 53, 14.5, 7.5, 35.2, 35.2],
  youngHead: [381, 212, 125, 166, 43.6, 123.5, 101.7, 93.7],
  youngLower: [906, 380, 38, 93, 21.5, 19.7, 24.5, 84.2],
  youngShin: [716, 380, 65, 124, 35.2, 21.9, 24.9, 121],
  youngSmile: [675, 0, 125, 166, 43.6, 123.5, 101.7, 93.7],
  youngSmileBlink: [802, 0, 125, 166, 43.6, 123.5, 101.7, 93.7],
  youngThigh: [340, 380, 69, 148, 36.1, 29.8, 36.1, 122.2],
  youngUpper: [554, 380, 52, 147, 26.3, 26, 25.6, 123],
  // </parts>
};
type Part = keyof typeof PARTS;
type Who = 'old' | 'young' | 'gran';
const sheet = new Image();
/** The parts at the size they are shown in, so they are neither blurred nor grainy. The second set is in the shade: the far arm and leg. */
let ready = new Map<string, HTMLCanvasElement>(), readyFor = 0;
/** `px`: pixels of the screen in one body height. False until the sheet has loaded. */
export function preparePeople(px: number): boolean {
  if (!sheet.src) sheet.src = './scene/people.webp';
  if (!sheet.complete || !sheet.naturalWidth) return false;
  if (Math.abs(px - readyFor) < 1) return true;
  readyFor = px; ready = new Map();
  const k = Math.min(1, (px * 1.25) / SCALE);
  for (const [name, [x, y, w, h]] of Object.entries(PARTS)) for (const far of [false, true]) {
    const c = document.createElement('canvas'), q = c.getContext('2d')!;
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    q.imageSmoothingQuality = 'high'; q.drawImage(sheet, x, y, w, h, 0, 0, c.width, c.height);
    if (far) { q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(44,34,48,.26)'; q.fillRect(0, 0, c.width, c.height); }
    ready.set(name + far, c);
  }
  return true;
}
/** A part with its first joint at `at`, turned by `turn`. */
export function sprite(g: Pen, name: Part, at: Point, turn: number, size = 1, far = false) {
  const c = ready.get(name + far), [, , w, h, x, y] = PARTS[name];
  if (!c) return;
  g.save(); g.translate(...at); g.rotate(turn); g.scale(size / SCALE, size / SCALE); g.drawImage(c, -x, -y, w, h); g.restore();
}
/** The way from the first joint of a part to the second: its length in body heights and its direction in the sheet. */
function bone(name: Part): { long: number; rest: number } { const [, , , , x, y, u, v] = PARTS[name]; return { long: Math.hypot(u - x, v - y) / SCALE, rest: Math.atan2(v - y, u - x) }; }
type Place = { at: Point; turn: number };
/** A part bent like cloth: it is drawn in thin slices, `along` says where the bone runs (0 at its first joint, 1 at the second). */
function bent(g: Pen, name: Part, far: boolean, along: (s: number) => Place, slices: number, wide = 1) {
  const c = ready.get(name + far), [, , w, h, x, y, u, v] = PARTS[name];
  if (!c) return;
  const rest = bone(name).rest, tall = h / slices, k = c.height / h;
  for (let i = 0; i < slices; i++) {
    const top = Math.max(0, (i - 0.35) * tall), low = Math.min(h, (i + 1.35) * tall), y0 = (i + 0.5) * tall, s = (y0 - y) / (v - y), { at, turn } = along(s);
    g.save(); g.translate(...at); g.rotate(turn - rest); g.scale(wide / SCALE, 1 / SCALE);
    g.drawImage(c, 0, top * k, c.width, (low - top) * k, -(x + (u - x) * s), top - y0, w, low - top); g.restore();
  }
}
const turnTo = (a: number, b: number) => { const d = wrap((b - a) / (2 * Math.PI)); return (d > 0.5 ? d - 1 : d) * 2 * Math.PI; };
/** Two parts from `a` towards `b`; `side` tells which way the knee or the elbow points. The joint is a soft bend. Gives the end that was reached. */
function limb(upper: Part, lower: Part, a: Point, b: Point, side: 1 | -1): { end: Point; turn: number; draw: (g: Pen, far: boolean) => void } {
  const p = bone(upper).long, q = bone(lower).long, d = Math.max(Math.abs(p - q) + 1e-3, Math.min(p + q - 1e-3, Math.hypot(b[0] - a[0], b[1] - a[1]))), to = heading(a, b);
  const first = to - Math.acos(Math.max(-1, Math.min(1, (p * p + d * d - q * q) / (2 * p * d)))) * side, end: Point = [a[0] + Math.cos(to) * d, a[1] + Math.sin(to) * d];
  const joint: Point = [a[0] + Math.cos(first) * p, a[1] + Math.sin(first) * p], second = heading(joint, end), bend = turnTo(first, second), soft = 0.055;
  const on = (l: number): Place => {
    const k = (l - p + soft) / (2 * soft), m = Math.max(0, Math.min(1, k)), o = l - p;
    if (k <= 0) return { at: [joint[0] + Math.cos(first) * o, joint[1] + Math.sin(first) * o], turn: first };
    if (k >= 1) return { at: [joint[0] + Math.cos(second) * o, joint[1] + Math.sin(second) * o], turn: second };
    const u: Point = [joint[0] - Math.cos(first) * soft, joint[1] - Math.sin(first) * soft], v: Point = [joint[0] + Math.cos(second) * soft, joint[1] + Math.sin(second) * soft];
    return { at: mid(mid(u, joint, m), mid(joint, v, m), m), turn: first + bend * m };
  };
  return { end, turn: second, draw(g, far) { bent(g, upper, far, (s) => on(s * p), 9); bent(g, lower, far, (s) => on(p + s * q), 8); } };
}
const ANKLE = 0.054;
/** `tip`: how far the heel is lifted. */
function leg(g: Pen, who: Who, hip: Point, [x, y, tip]: [number, number, number], far: boolean) {
  const l = limb(`${who}Thigh`, `${who}Shin`, hip, [x - Math.sin(tip) * ANKLE * 0.6, y - ANKLE - Math.max(0, tip) * 0.03], 1);
  sprite(g, `${who}Foot`, l.end, tip, 1, far); l.draw(g, far);
}
/** The arm ends in a hand that turns in the wrist: `flex` bends it forward. `grip` is what the fist holds. */
function arm(g: Pen, who: Who, shoulder: Point, grip: Point, far: boolean, flex = 0.35) {
  const hand = bone(`${who}Hand`), reach = (dir: number) => limb(`${who}Upper`, `${who}Lower`, shoulder, [grip[0] - Math.cos(dir) * hand.long, grip[1] - Math.sin(dir) * hand.long], -1);
  let dir = heading(shoulder, grip) - flex, l = reach(dir);
  for (let i = 0; i < 4; i++) { dir = l.turn + Math.max(-1, Math.min(0.5, turnTo(l.turn, dir))); l = reach(dir); } // a wrist only turns so far
  sprite(g, `${who}Hand`, l.end, dir - hand.rest, 1, far); l.draw(g, far);
}
const SPINE = 0.36;
/** The back: from the hip it leans by `lean` and is rounded by `curl`. Gives places on it, `down` from the neck and `out` to the front. */
function trunk(hip: Point, lean: number, curl: number) {
  const c = Math.abs(curl) < 0.01 ? 0.01 : curl, a = (u: number) => lean + c * (u - 0.5);
  const on = (down: number, out = 0): Point => {
    const u = 1 - down / SPINE, v = Math.max(0, Math.min(1, u)), t = a(v), more = (u - v) * SPINE;
    return [hip[0] + (SPINE * (Math.cos(a(0)) - Math.cos(t))) / c + Math.sin(t) * more + Math.cos(t) * out, hip[1] - (SPINE * (Math.sin(t) - Math.sin(a(0)))) / c - Math.cos(t) * more + Math.sin(t) * out];
  };
  return { on, wear(g: Pen, who: Who, wide = 1) { bent(g, `${who}Body`, false, (s) => ({ at: on(s * SPINE), turn: a(Math.max(0, Math.min(1, 1 - s))) + Math.PI / 2 }), 14, wide); } };
}

// ---- the faces -----------------------------------------------------------------------------------------------------
type Mood = 'Blink' | 'Smile' | 'SmileBlink';
/** Now and then the eyes close softly. */
function blink(t: number, seed: number): number {
  const beat = t / 3.4 + seed * 7.3, i = Math.floor(beat), into = (beat - i) * 3.4 - 0.6 - random(i + seed) * 2;
  return smooth(into / 0.12) - smooth((into - 0.16) / 0.2);
}
/** A slow wandering of the head, so nobody stares at one point. */
const wander = (t: number, seed: number) => Math.sin(t * 0.43 + seed * 9) * 0.045 + Math.sin(t * 0.71 + seed * 23) * 0.03;
/** The calm head on its neck, and over it the other faces, each as strong as its weight: they melt into one another. */
function headOn(g: Pen, who: Who, neck: Point, nod: number, faces: [Mood, number][]) {
  const base = g.globalAlpha;
  sprite(g, `${who}Head`, neck, nod);
  for (const [mood, k] of faces) if (k > 0.01) { g.globalAlpha = base * Math.min(1, k); sprite(g, `${who}${mood}`, neck, nod); }
  g.globalAlpha = base;
}
function line(g: Pen, points: Point[], width: number, color: string) {
  g.beginPath(); for (const p of points) g.lineTo(...p);
  g.strokeStyle = color; g.lineWidth = width; g.stroke();
}
function shadow(g: Pen, x = 0.03, wide = 0.27) { const a = g.globalAlpha; g.fillStyle = '#5a4522'; for (const k of [1, 0.75, 0.5]) { g.globalAlpha = a * 0.09; g.beginPath(); g.ellipse(x, 0.006, wide * k, 0.03 * k, 0, 0, 7); g.fill(); } g.globalAlpha = a; }
/** Steam and smoke: a soft ball. */
let puffs: HTMLCanvasElement | null = null;
function puff(g: Pen, x: number, y: number, r: number, alpha: number) {
  if (!puffs) {
    puffs = document.createElement('canvas'); puffs.width = puffs.height = 64;
    const q = puffs.getContext('2d')!, f = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    f.addColorStop(0, 'rgba(255,253,248,.9)'); f.addColorStop(0.45, 'rgba(255,253,248,.45)'); f.addColorStop(1, 'rgba(255,253,248,0)'); q.fillStyle = f; q.fillRect(0, 0, 64, 64);
  }
  const base = g.globalAlpha; g.globalAlpha = base * Math.max(0, alpha); g.drawImage(puffs, x - r, y - r, r * 2, r * 2); g.globalAlpha = base;
}

/** Where a foot is in the walk: on the ground it goes back exactly as fast as the field, then it is carried forward. */
export const STRIDE = 0.42;
const ON = 0.62; // the part of the cycle a foot spends on the ground
function foot(phase: number): [number, number, number] {
  const ph = wrap(phase), half = (ON * STRIDE) / 2;
  if (ph < ON) return [half - ph * STRIDE, 0, 0.35 * smooth((ph - ON + 0.12) / 0.12)];
  const e = (ph - ON) / (1 - ON);
  return [mix(-half, half, smooth(e)), -Math.sin(e * Math.PI) * 0.045, mix(0.35, -0.12, smooth(e * 1.25)) * (1 - smooth((e - 0.85) / 0.15))];
}
/** Points along a loop: each entry is [when, x, y], the last one leads back to the first. */
function along(keys: [number, number, number][], q: number): Point {
  const i = keys.filter((k) => k[0] <= q).length - 1, a = keys[i], b = keys[i + 1] ?? [1, keys[0][1], keys[0][2]], e = smooth((q - a[0]) / (b[0] - a[0]));
  return [mix(a[1], b[1], e), mix(a[2], b[2], e)];
}

// ---- the swing -----------------------------------------------------------------------------------------------------
// It is worked out in depth: x forward, z towards the viewer, h up. The mower turns on the spot and the scythe turns with him
// as one piece, so the blade goes round him in a half circle close to the ground: from beside him, near us, to his far side.
export const TILT = 0.28; // how much of the depth is seen
export const flat = (x: number, z: number, h = 0): Point => [x, z * TILT - h];
const FROM = 1.3, TO = -1.4, REACH = 0.84, SHAFT = 0.8, PITCH = 0.678;
export const PIVOT = 0.02, OUT = REACH + 0.09; // the middle of the circle, and how far out it cuts
const CUT = 0.27; // the part of the cycle the swing takes; the rest is the way back, slower and a little above the ground
function swing(f: number): { turn: number; lift: number } {
  if (f < CUT) return { turn: mix(FROM, TO, smooth(f / CUT)), lift: 0 };
  const e = Math.max(0, Math.min(1, (f - CUT - 0.09) / 0.58));
  return { turn: mix(TO, FROM, smooth(e)), lift: Math.sin(e * Math.PI) * 0.07 };
}
/** When in the cycle the blade passes the place that lies `turn` round from straight ahead. */
export const passes = (turn: number) => CUT * (0.5 - Math.sin(Math.asin(1 - 2 * ((FROM - turn) / (FROM - TO))) / 3));
// ---- the grandfather -----------------------------------------------------------------------------------------------
/** The scythe, turned by `turn` round the mower. The blade is a piece of the very circle it is swung in, its edge inside. */
function scythe(turn: number, heel: [number, number, number], pitch: number): { hold: (k: number) => Point; draw: (g: Pen) => void } {
  const [x, z, h] = heel, cos = Math.cos(turn), sin = Math.sin(turn), run = SHAFT * Math.cos(pitch), rise = SHAFT * Math.sin(pitch);
  const hold = (k: number): Point => flat(x - cos * run * k, z - sin * run * k, h + rise * k); // 0 at the blade, 1 at the upper end
  return {
    hold,
    draw(g) {
      const back: Point[] = [], edge: Point[] = [], ridge: Point[] = [], edgeOn = smooth((turn - 0.75) / 0.4); // close to us it is seen edge-on, and still has to show some steel
      for (let i = 0; i <= 16; i++) {
        const v = i / 16, a = turn + 0.05 - v * 0.66, wide = 0.1 * (1 - v ** 2.4), on = (r: number, up: number) => flat(x + r * Math.cos(a) - REACH * cos, z + r * Math.sin(a) - REACH * sin, h + up);
        const r = REACH + 0.03 - 0.05 * v * v, b = on(r, 0.018), e = on(r - wide, 0);
        e[1] = mix(e[1], Math.min(e[1], b[1] - wide * 0.36), edgeOn);
        back.push(b); edge.unshift(e); ridge.push(mid(b, e, 0.3));
      }
      const steel = g.createLinearGradient(...back[0], ...back[16]);
      steel.addColorStop(0, '#8d979a'); steel.addColorStop(0.35, '#d5dbda'); steel.addColorStop(0.6, '#b3bcbd'); steel.addColorStop(1, '#e6eae8');
      g.beginPath(); for (const q of [...back, ...edge]) g.lineTo(...q);
      g.closePath(); g.fillStyle = steel; g.fill(); g.strokeStyle = '#59605f'; g.lineWidth = 0.006; g.stroke();
      line(g, ridge.slice(1, 14), 0.005, 'rgba(84,94,96,.55)');
      // the shaft: a worn stick, lighter on the side of the sun
      const top = hold(1), end = hold(-0.015), grip = hold(0.76);
      line(g, [grip, [grip[0] + 0.012, grip[1] - 0.04]], 0.024, '#5b3c20'); line(g, [grip, [grip[0] + 0.012, grip[1] - 0.04]], 0.016, '#94673a');
      line(g, [top, end], 0.03, '#5b3c20'); line(g, [top, end], 0.022, '#94673a'); line(g, [[top[0] + 0.003, top[1] - 0.004], [end[0] + 0.003, end[1] - 0.004]], 0.006, '#c39a63');
      line(g, [hold(0.055), hold(-0.01)], 0.032, '#6d7675'); line(g, [hold(0.05), hold(0)], 0.018, '#a4adad');
    },
  };
}
/** `s`: 0 at work, 1 at rest: he stands leaning on the scythe with a pipe. */
export function drawMower(g: Pen, s: number, t: number, way: number) {
  const f = wrap(way / STRIDE), base = g.globalAlpha, { turn, lift } = swing(f), ahead = Math.cos(turn), work = 1 - s;
  const q = t % 8.5, up = (smooth(q / 1.1) - smooth((q - 2.2) / 1.1)) * s, breath = Math.sin(t * 1.6) * 0.01;
  const round = mix(turn, FROM, s), yaw = Math.sin(turn * 0.55) * work; // the shoulders go round with the scythe: at us, then away from us
  const tool = scythe(round, [mix(PIVOT + REACH * ahead, 0.43, s), mix(REACH * Math.sin(turn), 0.12, s), 0.015 + lift * work], mix(PITCH, 1.5, s));
  // the weight goes from the back foot to the front one with the blade; he sinks into the swing and straightens up after it
  const drive = smooth(f / CUT) - smooth((f - 0.42) / 0.5), sink = Math.sin(smooth(f / (CUT + 0.1)) * Math.PI), sway = Math.sin(t * 0.7) * 0.012;
  const hip = mid([-0.075 + 0.055 * drive, -0.45 + 0.022 * sink + Math.cos(f * 4 * Math.PI) * 0.007], [-0.04 + sway, -0.47], s);
  const back = trunk(hip, mix(0.27 + 0.2 * ahead + 0.05 * drive, 0.14 + sway - 0.03 * up, s), mix(0.34 + 0.22 * ahead, 0.2 + breath * 2, s)), on = back.on;
  const near = foot(f + 0.5), far = foot(f), neck = on(-0.005, 0.01);
  const still = (x: number, k: [number, number, number]): [number, number, number] => [mix(k[0], x, s), mix(k[1], 0, s), mix(k[2], 0, s)];
  // calm at work, a light smile during the break; the eyes close when he draws on the pipe
  const lids = Math.max(blink(t, 0.31), smooth(up * 2 - 1)), smile = smooth((s - 0.3) / 0.7);
  const nod = mix(0.2 + 0.12 * ahead + 0.05 * sink + Math.sin(f * 4 * Math.PI + 0.8) * 0.025, 0.02 - 0.08 * up + breath, s) + wander(t, 0.31) * (0.4 + 0.6 * s);
  /** The hand holds the shaft as near to its place as the arm reaches. */
  const held = (k: number, from: Point, step: number) => { let p = tool.hold(k); for (let i = 0; i < 12 && Math.hypot(p[0] - from[0], p[1] - from[1]) > 0.425; i++) p = tool.hold((k += step)); return p; };

  shadow(g);
  if (s < 0.05 && f < CUT + 0.12) { // the track of the blade in the air
    g.fillStyle = '#fffaf0';
    for (let i = 0; i < 9; i++) {
      const a = turn + i * 0.1, b = a + 0.1; if (b > FROM) break;
      g.globalAlpha = base * 0.36 * (1 - i / 9) * (f < CUT ? smooth(f / 0.05) : 1 - (f - CUT) / 0.12);
      g.beginPath(); for (const [c, k] of [[a, 0.03], [b, 0.03], [b, -0.06], [a, -0.06]]) g.lineTo(...flat(PIVOT + (REACH + k) * Math.cos(c), (REACH + k) * Math.sin(c), 0.01)); g.fill();
    }
    g.globalAlpha = base;
  }
  const behind = s < 0.5 && round < 0, farArm = on(0.095, 0.012 + 0.03 * yaw), nearArm = on(0.09, -0.01 - 0.07 * yaw);
  arm(g, 'old', farArm, held(0.96, farArm, -0.02), true, 0.2);
  if (behind) tool.draw(g);
  leg(g, 'old', mid(hip, [hip[0] + 0.02, hip[1]], work), still(0.1, far), true);
  leg(g, 'old', hip, still(-0.07, near), false);
  headOn(g, 'old', neck, nod, [['Blink', lids], ['Smile', smile], ['SmileBlink', smile * lids]]);
  back.wear(g, 'old', 1 + 0.1 * Math.abs(yaw));
  if (!behind) tool.draw(g);

  // the pipe: in the hand, and at the mouth for a puff
  const shown = smooth((s - 0.6) / 0.4), [, , , , nx, ny, mx, my] = PARTS.oldHead, dx = (mx - nx) / SCALE, dy = (my - ny) / SCALE;
  const mouth: Point = [neck[0] + dx * Math.cos(nod) - dy * Math.sin(nod), neck[1] + dx * Math.sin(nod) + dy * Math.cos(nod)];
  const slant = mix(-0.35, 0.06, up), length = bone('pipe').long, hand = mid([0.2 + sway, -0.52 + breath], [mouth[0] + length * Math.cos(slant), mouth[1] + length * Math.sin(slant)], up), tip: Point = [hand[0] - length * Math.cos(slant), hand[1] - length * Math.sin(slant)];
  if (shown) { g.globalAlpha = base * shown; sprite(g, 'pipe', tip, slant); g.globalAlpha = base; }
  arm(g, 'old', nearArm, mid(held(0.74, nearArm, 0.02), hand, s), false, mix(0.3, 0.6, s));
  if (!shown) return;
  const bowl: Point = [tip[0] + 0.245 * Math.cos(slant), tip[1] + 0.245 * Math.sin(slant) - 0.03];
  for (let i = 0; i < 5; i++) {
    const a = wrap(t * 0.22 + i / 5), e = (q - 2.7 - i * 0.2) / 2.6;
    puff(g, bowl[0] + Math.sin(a * 5 + i) * 0.03 + a * 0.05, bowl[1] - a * 0.38, 0.018 + a * 0.06, shown * 0.6 * Math.sin(a * Math.PI));
    if (e > 0 && e < 1) puff(g, mouth[0] + 0.04 + e * 0.26, mouth[1] - e * 0.16, 0.025 + e * 0.09, shown * 0.7 * (1 - e));
  }
}

// ---- the women -----------------------------------------------------------------------------------------------------
export const GATHER = 0.63; // the walk between two armfuls
export const REACHING = 0.2, GRAB = 0.38; // in the round: when the hands get to the ground, and when they leave it with the armful
/** The near hand rakes the stalks together and lifts them; the far one throws the bunch over the shoulder into the basket. */
const NEAR: [number, number, number][] = [[0, 0.15, -0.42], [REACHING, 0.5, -0.11], [GRAB, 0.17, -0.09], [0.54, 0.22, -0.5], [0.64, 0.12, -0.44], [0.82, 0.02, -0.36]];
const FAR: [number, number, number][] = [[0, 0.2, -0.42], [REACHING, 0.46, -0.13], [GRAB, 0.2, -0.1], [0.54, 0.25, -0.52], [0.63, 0.13, -0.86], [0.71, -0.13, -0.93], [0.78, -0.17, -0.82], [0.9, 0.14, -0.55]];
export const gripOf = (q: number) => along(NEAR, wrap(q));
/** `s`: 0 at work, 1 sitting on the ground with a bowl of tea. `turn`: 0 for the first woman, 1 for the second, half a round apart. */
export function drawGatherer(g: Pen, who: 'young' | 'gran', turn: number, s: number, t: number, way: number) {
  const f = wrap(way / STRIDE + 0.3 + turn * 0.37), q = wrap(way / GATHER + turn * 0.5), base = g.globalAlpha, old = who === 'gran' ? 1 : 0, work = 1 - s;
  const low = smooth(q / 0.21) - smooth((q - GRAB) / 0.2), late = smooth((q - 0.04) / 0.2) - smooth((q - GRAB - 0.05) / 0.2); // 1 bent down to the ground; the head and the basket follow a little later
  const toss = Math.sin(smooth((q - 0.54) / 0.28) * Math.PI) * work; // straightens up and leans back for the throw
  const sipAt = (t + 3 + turn * 3.1) % 7, up = (smooth(sipAt / 1.1) - smooth((sipAt - 2.2) / 1.1)) * s, breath = Math.sin(t * 1.6 + turn * 2) * 0.012, sway = Math.sin(t * 0.8 + turn * 2.4) * 0.03;
  const hip = mid([-0.02 - 0.1 * low + 0.02 * toss, -0.452 + 0.075 * low + Math.cos(f * 4 * Math.PI) * 0.008], [-0.14, -0.085], s);
  const back = trunk(hip, mix(mix(0.06 + old * 0.07, 0.98, low) - 0.1 * toss, 0.06 + old * 0.08 + sway, s) + Math.sin(s * Math.PI) * 0.35, mix(mix(0.12 + old * 0.2, 0.85, low) - 0.16 * toss, 0.16 + old * 0.16 + breath * 2, s)), on = back.on;
  // calm at work, the eyes lowered when she bends or drinks; a light smile while walking comes and goes, during the break it stays
  const seed = 0.13 + turn * 0.4, lids = Math.max(blink(t, seed), smooth(late * 2 - 0.6) * work, smooth(up * 2 - 1)), smile = Math.max(smooth((s - 0.3) / 0.7), 0.9 * smooth(Math.sin(t * 0.35 + turn * 2.2) * 2 - 0.6) * (1 - smooth(late * 1.5)));
  const nod = mix(mix(0.03, 0.72, late) + old * 0.05 + 0.1 * toss + Math.sin(f * 4 * Math.PI + 1) * 0.02, 0.03 - 0.06 * up, s) + wander(t, seed) * (1 - low), neck = on(-0.005, 0);
  const [, , , , nx, ny, mx, my] = PARTS[`${who}Head`], dx = (mx - nx) / SCALE, dy = (my - ny) / SCALE, mouth: Point = [neck[0] + dx * Math.cos(nod) - dy * Math.sin(nod), neck[1] + dx * Math.sin(nod) + dy * Math.cos(nod)];
  const swingArm = Math.sin(f * 2 * Math.PI) * 0.05 * (1 - low) * smooth((q - 0.62) / 0.1), one = along(NEAR, q), other = along(FAR, q); one[0] += swingArm;
  const cup: Point = mid([0.16 + sway * 0.3, -0.3 + breath], [mouth[0] + 0.055, mouth[1] + 0.035], up);
  const still = (x: number, k: [number, number, number]): [number, number, number] => [mix(k[0], x, s), mix(k[1], 0, s), mix(k[2], 0, s)];
  // the bunch grows in the near hand, changes over at the chest and sinks into the basket
  const full = s < 0.4 ? smooth((q - REACHING) / (GRAB - REACHING)) * (1 - smooth((q - 0.74) / 0.05)) * (1 - s / 0.4) : 0;
  const bunch = (at: Point, tilt: number) => { if (full <= 0) return; g.globalAlpha = base * Math.min(1, full * 3); sprite(g, 'bunch', at, tilt, 0.45 + 0.4 * full); g.globalAlpha = base; };

  shadow(g, mix(0.03, 0.02, s), mix(0.27, 0.34, s));
  const farArm = on(0.1, 0.03), thrown = q > 0.54;
  if (thrown) bunch(other, mix(0, -2.3, smooth((q - 0.56) / 0.16)));
  arm(g, who, farArm, mid(other, [cup[0] + 0.015, cup[1] + 0.02], s), true, mix(0.35, 0.5, s));
  leg(g, who, mid(hip, [hip[0] + 0.05, hip[1]], s), still(0.29, foot(f)), true);
  // the basket: on her back, on the ground behind her during the break; it swings after her
  sprite(g, 'basket', mid(on(0.12, -0.2), [-0.42, -0.155], s), mix(0.06 + 0.92 * late + Math.sin(f * 4 * Math.PI) * 0.03 - 0.12 * toss, 0, s) - 0.13);
  leg(g, who, mid(hip, [hip[0] + 0.03, hip[1]], s), still(0.2, foot(f + 0.5)), false);
  headOn(g, who, neck, nod, [['Blink', lids], ['Smile', smile], ['SmileBlink', smile * lids]]);
  back.wear(g, who);
  if (s < 0.5) { // the rope of the basket over the shoulder
    const a = on(0.015, -0.045), b = on(0.13, 0.12), c = on(0.27, -0.12);
    for (const [wide, color] of [[0.017, '#6b4c2a'], [0.01, '#b08a55']] as const) { g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...b, ...c); g.strokeStyle = color; g.lineWidth = wide; g.stroke(); }
  }
  if (!thrown) bunch(one, 0.12);
  const shown = smooth((s - 0.7) / 0.3);
  if (shown) { g.globalAlpha = base * shown; sprite(g, 'bowl', [cup[0] + 0.02, cup[1] - 0.012], up * -0.55); g.globalAlpha = base; }
  arm(g, who, on(0.115, -0.012), mid(one, [cup[0] - 0.015, cup[1] + 0.012], s), false, mix(0.35, 0.5, s));
  if (shown) for (let i = 0; i < 3; i++) { const e = wrap(t * 0.32 + i / 3); puff(g, cup[0] + 0.015 + Math.sin(e * 6 + i) * 0.012, cup[1] - 0.05 - e * 0.15, 0.014 + e * 0.028, shown * 0.55 * Math.sin(e * Math.PI) * (1 - up)); }
}
