import { loadMedians } from './data';

// Simple stroke-based recogniser over Make Me a Hanzi medians: candidates with a close stroke
// count are compared stroke by stroke after normalising both shapes to a unit box.

type Pt = [number, number];
interface Cand { c: string; strokes: Pt[][] }
let cands: Cand[] | null = null;

const N = 8;
function resample(pts: Pt[], n = N): Pt[] {
  if (pts.length === 1) return Array.from({ length: n }, () => pts[0]);
  const d: number[] = [0];
  for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = d[d.length - 1] || 1;
  const out: Pt[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const t = (total * i) / (n - 1);
    while (j < d.length - 2 && d[j + 1] < t) j++;
    const seg = d[j + 1] - d[j] || 1;
    const f = (t - d[j]) / seg;
    out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f]);
  }
  return out;
}

function normalise(strokes: Pt[][]): Pt[][] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of strokes) for (const [x, y] of s) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const size = Math.max(x1 - x0, y1 - y0) || 1;
  const ox = (size - (x1 - x0)) / 2, oy = (size - (y1 - y0)) / 2;
  return strokes.map((s) => s.map(([x, y]) => [(x - x0 + ox) / size, (y - y0 + oy) / size] as Pt));
}

export async function prepareRecogniser() {
  if (cands) return;
  const med = await loadMedians();
  cands = Object.entries(med).map(([c, list]) => {
    // medians come as flat [x0,y0,...] with y up; flip to screen y down
    const strokes = list.map((flat) => { const pts: Pt[] = []; for (let i = 0; i < flat.length; i += 2) pts.push([flat[i], -flat[i + 1]]); return pts; });
    return { c, strokes: normalise(strokes).map((s) => resample(s)) };
  });
}

/** strokes: screen coordinates (y down). Returns best matching characters. */
export function recognise(strokes: Pt[][], limit = 10): string[] {
  if (!cands || !strokes.length) return [];
  const mine = normalise(strokes).map((s) => resample(s));
  const n = mine.length;
  const scored: [string, number][] = [];
  for (const cd of cands) {
    const m = cd.strokes.length;
    if (Math.abs(m - n) > 2) continue;
    let score = 0;
    const k = Math.min(m, n);
    for (let i = 0; i < k; i++) {
      const a = mine[i], b = cd.strokes[i];
      let d = 0;
      for (let j = 0; j < N; j++) d += Math.hypot(a[j][0] - b[j][0], a[j][1] - b[j][1]);
      score += d / N;
    }
    score = score / k + Math.abs(m - n) * 0.12;
    scored.push([cd.c, score]);
  }
  scored.sort((x, y) => x[1] - y[1]);
  return scored.slice(0, limit).map((x) => x[0]);
}
