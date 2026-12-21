import type { Item, Pos } from '../../lib/data';

export type View = 'rings' | 'blocks' | 'islands';
export interface Cell { item: Item; x: number; y: number; level: number; cls: number }
export interface Label { x: number; y: number; level: number; kind: 'level' | 'class'; text: string; angle?: number; minK: number; maxK: number }
export interface Layout { view: View; cells: Cell[]; labels: Label[]; bounds: { x0: number; y0: number; x1: number; y1: number }; shape: 'hex' | 'square'; size: number; grid: Map<string, Cell[]> }

export const CLASS_ORDER: Pos[] = ['n', 'v', 'a', 'd', 'f', 'o'];
export const LEVEL_ZH = ['', '入门', '基础', '进阶', '中级', '高阶', '精通', '大师'];

const S3 = Math.sqrt(3);

export function levelOf(it: Item, version: 2 | 3) { return version === 3 ? it.l3 : it.l2; }

function groupByLevel(items: Item[], version: 2 | 3) {
  const max = version === 3 ? 7 : 6;
  const levels: Item[][] = Array.from({ length: max + 1 }, () => []);
  for (const it of items) { const l = levelOf(it, version); if (l) levels[l].push(it); }
  return levels;
}

function byClass(list: Item[]): Item[][] {
  return CLASS_ORDER.map((c) => list.filter((it) => it.pos === c).sort((a, b) => a.f - b.f));
}

function buildGrid(cells: Cell[], size: number) {
  const grid = new Map<string, Cell[]>();
  const b = size * 2;
  for (const c of cells) {
    const k = Math.floor(c.x / b) + ',' + Math.floor(c.y / b);
    let arr = grid.get(k);
    if (!arr) { arr = []; grid.set(k, arr); }
    arr.push(c);
  }
  return grid;
}

function bounds(cells: Cell[], pad: number) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of cells) { x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); x1 = Math.max(x1, c.x); y1 = Math.max(y1, c.y); }
  if (!cells.length) { x0 = y0 = -1; x1 = y1 = 1; }
  return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
}

/** Concentric rings: HSK 1 is the core, each next level a ring around it, sectors = word classes. */
function rings(items: Item[], version: 2 | 3, classNames: string[]): Layout {
  const size = 10; // hex radius
  const levels = groupByLevel(items, version);
  const total = items.length;
  // generate enough hex cells (with room for gaps)
  const R = Math.ceil(Math.sqrt(total * 1.9 / 3)) + 8;
  const pts: { x: number; y: number; d: number; a: number }[] = [];
  for (let q = -R; q <= R; q++) {
    for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) {
      const x = size * S3 * (q + r / 2), y = size * 1.5 * r;
      const a = (Math.atan2(y, x) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2); // 0 at top, clockwise
      pts.push({ x, y, d: Math.hypot(x, y), a });
    }
  }
  pts.sort((p, q) => p.d - q.d || p.a - q.a);
  const cells: Cell[] = [];
  const labels: Label[] = [];
  let idx = 0;
  let inner = 0;
  const gap = size * 2.6;
  for (let l = 1; l < levels.length; l++) {
    const list = levels[l];
    if (!list.length) continue;
    const band = pts.slice(idx, idx + list.length);
    idx += list.length;
    const outer = band.length ? band[band.length - 1].d : inner;
    // sectors by angle
    band.sort((p, q) => p.a - q.a);
    const groups = byClass(list);
    let start = 0;
    groups.forEach((g, ci) => {
      if (!g.length) return;
      const sector = band.slice(start, start + g.length).sort((p, q) => p.d - q.d);
      start += g.length;
      sector.forEach((p, i) => cells.push({ item: g[i], x: p.x, y: p.y, level: l, cls: ci }));
      if (sector.length >= 6) {
        const mid = sector.reduce((s, p) => s + p.a, 0) / sector.length;
        const rr = (inner + outer) / 2;
        const ang = mid - Math.PI / 2;
        labels.push({ x: Math.cos(ang) * rr, y: Math.sin(ang) * rr, level: l, kind: 'class', text: classNames[ci], minK: l === 1 ? 2.2 : 0.9, maxK: 4 });
      }
    });
    // level labels sit on their ring, staggered clockwise from the top so they never stack
    const la = -Math.PI / 2 + (l - 2) * (Math.PI / 4.2);
    const lr = l === 1 ? 0 : (inner + outer) / 2;
    labels.push({ x: Math.cos(la) * lr, y: Math.sin(la) * lr, level: l, kind: 'level', text: (version === 3 && l === 7 ? 'HSK 7–9' : 'HSK ' + l), minK: 0, maxK: l === 1 ? 1.6 : 0.9 });
    inner = outer;
    // skip the gap ring
    while (idx < pts.length && pts[idx].d < outer + gap) idx++;
  }
  return { view: 'rings', cells, labels, bounds: bounds(cells, size * 3), shape: 'hex', size, grid: buildGrid(cells, size) };
}

/** Blocks: one block per level, class sections start on a new row; blocks flow left to right. */
function blocks(items: Item[], version: 2 | 3, classNames: string[]): Layout {
  const size = 10; // half side of a square tile
  const step = size * 2.1;
  const levels = groupByLevel(items, version);
  const cells: Cell[] = [];
  const labels: Label[] = [];
  const total = items.length;
  const maxRowW = Math.sqrt(total) * step * 2.1;
  let ox = 0, oy = 0, rowH = 0;
  for (let l = 1; l < levels.length; l++) {
    const list = levels[l];
    if (!list.length) continue;
    const cols = Math.max(12, Math.round(Math.sqrt(list.length * 1.15)));
    const w = cols * step;
    if (ox > 0 && ox + w > maxRowW) { ox = 0; oy += rowH + step * 4; rowH = 0; }
    let r = 0;
    labels.push({ x: ox, y: oy - step * 1.6, level: l, kind: 'level', text: (version === 3 && l === 7 ? 'HSK 7–9' : 'HSK ' + l), minK: 0, maxK: 99 });
    byClass(list).forEach((g, ci) => {
      if (!g.length) return;
      if (g.length >= cols) labels.push({ x: ox, y: oy + r * step - step * 0.15, level: l, kind: 'class', text: classNames[ci], minK: 1.2, maxK: 99 });
      g.forEach((it, i) => {
        const c = i % cols, rr = r + Math.floor(i / cols);
        cells.push({ item: it, x: ox + c * step + size, y: oy + rr * step + size + (g.length >= cols ? step * 0.25 : 0), level: l, cls: ci });
      });
      r += Math.ceil(g.length / cols) + (g.length >= cols ? 0.35 : 0);
    });
    const h = r * step;
    rowH = Math.max(rowH, h);
    ox += w + step * 3;
  }
  return { view: 'blocks', cells, labels, bounds: bounds(cells, step * 3), shape: 'square', size, grid: buildGrid(cells, size) };
}

/** Archipelago: the biggest level is the mainland, the others are islands around it.
 * Coastlines are hex cells picked by a noisy distance, regions on an island are word classes. */
function islands(items: Item[], version: 2 | 3, classNames: string[]): Layout {
  const size = 10;
  const levels = groupByLevel(items, version);
  const cells: Cell[] = [];
  const labels: Label[] = [];
  const order = levels.map((_l, i) => i).filter((i) => i > 0 && levels[i].length).sort((a, b) => levels[b].length - levels[a].length);
  const placed: { x: number; y: number; r: number }[] = [];
  const radiusOf = (n: number) => size * Math.sqrt((n * 2.6) / Math.PI) * 1.18;
  order.forEach((l, oi) => {
    const n = levels[l].length;
    const r = radiusOf(n);
    let cx = 0, cy = 0;
    if (oi > 0) {
      // walk around the mainland, clockwise from the upper left, and take the first free spot
      const base = -2.4 + (l - 1) * 0.92;
      let found = false;
      for (let dist = 0; !found; dist += size * 2) {
        for (let da = 0; da < 6.3 && !found; da += 0.18) {
          for (const sgn of [1, -1]) {
            const a = base + da * sgn;
            const d0 = placed[0].r + r + size * 5 + dist;
            const x = Math.cos(a) * d0, y = Math.sin(a) * d0 * 0.8;
            if (placed.every((p) => Math.hypot(p.x - x, p.y - y) > p.r + r + size * 5)) { cx = x; cy = y; found = true; break; }
          }
        }
      }
    }
    placed.push({ x: cx, y: cy, r });
    // candidate hex cells around the centre with a wobbly coastline
    const R = Math.ceil((r * 1.7) / (size * 1.5));
    const ph = l * 1.7;
    const pts: { x: number; y: number; d: number; a: number }[] = [];
    for (let q = -R; q <= R; q++) {
      for (let rr = Math.max(-R, -q - R); rr <= Math.min(R, -q + R); rr++) {
        const x = size * S3 * (q + rr / 2), y = size * 1.5 * rr;
        const a = Math.atan2(y, x);
        const wob = 1 + 0.16 * Math.sin(3 * a + ph) + 0.1 * Math.sin(5 * a + ph * 2.3) + 0.06 * Math.sin(9 * a + ph * 0.7);
        pts.push({ x: cx + x, y: cy + y, d: Math.hypot(x, y) / wob, a: (a + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2) });
      }
    }
    pts.sort((p, q) => p.d - q.d);
    const land = pts.slice(0, n).sort((p, q) => p.a - q.a);
    let start = 0;
    byClass(levels[l]).forEach((g, ci) => {
      if (!g.length) return;
      const sector = land.slice(start, start + g.length).sort((p, q) => p.d - q.d);
      start += g.length;
      sector.forEach((p, i) => cells.push({ item: g[i], x: p.x, y: p.y, level: l, cls: ci }));
      if (sector.length >= 8) {
        const sx = sector.reduce((s2, p) => s2 + p.x, 0) / sector.length, sy = sector.reduce((s2, p) => s2 + p.y, 0) / sector.length;
        labels.push({ x: sx, y: sy, level: l, kind: 'class', text: classNames[ci], minK: n < 400 ? 1.6 : 0.9, maxK: 4 });
      }
    });
    labels.push({ x: cx, y: cy - r * 0.15, level: l, kind: 'level', text: (version === 3 && l === 7 ? 'HSK 7–9' : 'HSK ' + l), minK: 0, maxK: n < 400 ? 1.5 : 0.85 });
  });
  return { view: 'islands', cells, labels, bounds: bounds(cells, size * 6), shape: 'hex', size, grid: buildGrid(cells, size) };
}

export function computeLayout(items: Item[], version: 2 | 3, view: View, classNames: string[]): Layout {
  if (view === 'islands') return islands(items, version, classNames);
  return view === 'rings' ? rings(items, version, classNames) : blocks(items, version, classNames);
}

export function hitTest(layout: Layout, x: number, y: number): Cell | null {
  const b = layout.size * 2;
  const gx = Math.floor(x / b), gy = Math.floor(y / b);
  let best: Cell | null = null, bd = Infinity;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    for (const c of layout.grid.get(gx + dx + ',' + (gy + dy)) || []) {
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < bd) { bd = d; best = c; }
    }
  }
  return bd <= layout.size * 1.05 ? best : null;
}
