import type { Cell, Layout } from './layout';
import { hitTest, LEVEL_ZH } from './layout';
import { toneClass, unmark, splitPinyinRun } from '../../lib/pinyin';

export interface DrawState {
  known: Record<string, number>;
  selected: Cell | null;
  levelFilter: number;
  hideKnown: boolean;
  showPinyin: boolean;
  toneTiles: boolean;
  trad: boolean;
  matches: Set<Cell> | null;
}

interface Pulse { c: Cell; t0: number }

const HAN_FONT = '"Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Noto Sans SC", sans-serif';
const UI_FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

/**
 * Text is drawn only at these sizes. A glyph drawn at a size for the first time
 * costs ~0.25 ms (a screen of tiles = a visible freeze); at a size already used it
 * is ~50x cheaper. So sizes snap to this ladder, new sizes are warmed up a few ms a
 * frame on a hidden canvas, and the size in use never changes during a gesture.
 */
const STEPS = [9, 11, 13, 15, 18, 21, 25, 30, 36, 43, 51, 61, 73, 87, 104, 124];
const nearestStep = (fs: number) => {
  let best = 0;
  for (let i = 1; i < STEPS.length; i++) if (Math.abs(STEPS[i] - fs) < Math.abs(STEPS[best] - fs)) best = i;
  return best;
};
/** Hanzi appear once a tile is this many px (radius) on screen. */
const TEXT_PX = 11;
/** Shore bitmap: soft by design, so a small one scales up fine. */
const SHORE_TEX = 1024;

/** Canvas map: camera, drawing, pointer and wheel interaction. */
export class MapView {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  layout: Layout | null = null;
  state: DrawState;
  cx = 0; cy = 0; k = 1;
  w = 0; h = 0; dpr = 1;
  hover: Cell | null = null;
  onSelect: (c: Cell | null) => void = () => {};
  onToggle: (c: Cell) => void = () => {};
  onCamera: () => void = () => {};
  onHover: (c: Cell | null, sx: number, sy: number) => void = () => {};

  private colors: Record<string, string> = {};
  private raf = 0;
  private drawQueued = false;
  private anim: { from: [number, number, number]; to: [number, number, number]; t0: number; dur: number } | null = null;
  private pulses: Pulse[] = [];
  private pointers = new Map<number, { x: number; y: number }>();
  private dragMoved = false;
  private lastPinch = 0;
  private ro: ResizeObserver;
  private gestureAt = 0;
  private settleTimer = 0;
  private shore: { layout: Layout; key: string; canvas: HTMLCanvasElement; scale: number } | null = null;
  /** Text size step in use, per character count (1..4). */
  private textStep: Record<number, number> = {};
  /** Characters already rasterised at a font size. */
  private warm = new Map<number, Set<string>>();
  private warmCtx: CanvasRenderingContext2D;
  private warmQueue: [number, string][] = []; // sizes on screen now
  private idleQueue: [number, string][] = []; // neighbouring sizes, for the next zoom step
  private warmRunning = false;

  constructor(canvas: HTMLCanvasElement, state: DrawState) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.state = state;
    const wc = document.createElement('canvas');
    wc.width = wc.height = 4;
    this.warmCtx = wc.getContext('2d')!;
    this.readColors();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas.parentElement!);
    this.resize();
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onUp);
    canvas.addEventListener('pointerleave', this.onLeave);
    canvas.addEventListener('dblclick', this.onDbl);
    canvas.addEventListener('contextrestored', () => this.render());
    if (import.meta.env.DEV) (window as unknown as { __map: MapView }).__map = this;
  }

  destroy() {
    this.ro.disconnect();
    cancelAnimationFrame(this.raf);
    clearTimeout(this.settleTimer);
    this.warmQueue = []; this.idleQueue = [];
  }

  readColors() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n: string) => cs.getPropertyValue(n).trim();
    const dark = document.documentElement.dataset.theme === 'dark';
    this.colors = {
      paper: v('--paper'), card: v('--card'), ink: v('--ink'), ink3: v('--ink-3'), red: v('--red'),
      dark: dark ? '1' : '', sea: dark ? '#152229' : '#dfecef', sand: dark ? '#2c2a22' : '#f1e6c9',
    };
    for (let i = 1; i <= 7; i++) this.colors['l' + i] = v('--l' + i);
    for (let i = 1; i <= 5; i++) this.colors['t' + i] = v('--t' + i);
    this.draw();
  }

  resize() {
    const r = this.canvas.parentElement!.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = r.width; this.h = r.height;
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
    this.canvas.style.width = r.width + 'px';
    this.canvas.style.height = r.height + 'px';
    this.render(); // resizing clears the canvas: repaint in the same frame
  }

  setLayout(l: Layout, keepCamera = false) {
    this.layout = l;
    this.hover = null;
    if (!keepCamera) this.fit(false);
    this.draw();
  }

  /** Screen pixels at the top covered by the floating progress card. */
  insetTop = 0;

  /** Zoom and centre that show the world box x0..x1, y0..y1 below the top inset. */
  frameOf(x0: number, y0: number, x1: number, y1: number, fill = 0.94): [number, number, number] {
    const pad = this.layout ? this.layout.size : 0;
    const bw = x1 - x0 + pad * 2, bh = y1 - y0 + pad * 2;
    const k = Math.min(this.w / bw, Math.max(80, this.h - this.insetTop) / bh) * fill;
    return [(x0 + x1) / 2, (y0 + y1) / 2 - this.insetTop / (2 * k), k];
  }

  fitK() {
    const b = this.layout!.bounds;
    return this.frameOf(b.x0, b.y0, b.x1, b.y1)[2];
  }

  fit(animate = true) {
    if (!this.layout) return;
    const b = this.layout.bounds;
    const [x, y, k] = this.frameOf(b.x0, b.y0, b.x1, b.y1);
    this.flyTo(x, y, k, animate);
  }

  /** Fly to a group of cells so it fills the free part of the screen. */
  frameCells(cells: Cell[]) {
    if (!cells.length) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of cells) { x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); x1 = Math.max(x1, c.x); y1 = Math.max(y1, c.y); }
    const [x, y, k] = this.frameOf(x0, y0, x1, y1, 0.96);
    this.flyTo(x, y, this.clampK(k));
  }

  flyTo(x: number, y: number, k: number, animate = true) {
    if (!animate) { this.cx = x; this.cy = y; this.k = k; this.anim = null; this.draw(); this.onCamera(); return; }
    this.anim = { from: [this.cx, this.cy, this.k], to: [x, y, k], t0: performance.now(), dur: 600 };
    this.loop();
  }

  focusCell(c: Cell, minK = 3) { this.flyTo(c.x, c.y, Math.max(this.k, minK)); }

  zoomBy(f: number, sx = this.w / 2, sy = this.h / 2) {
    const [wx, wy] = this.toWorld(sx, sy);
    const k = this.clampK(this.k * f);
    this.cx = wx - (sx - this.w / 2) / k;
    this.cy = wy - (sy - this.h / 2) / k;
    this.k = k;
    this.gesture();
    this.draw();
    this.onCamera();
  }

  clampK(k: number) { return Math.min(12, Math.max(this.layout ? this.fitK() * 0.6 : 0.05, k)); }

  pulse(c: Cell) { this.pulses.push({ c, t0: performance.now() }); this.loop(); }

  toWorld(sx: number, sy: number): [number, number] { return [(sx - this.w / 2) / this.k + this.cx, (sy - this.h / 2) / this.k + this.cy]; }
  toScreen(x: number, y: number): [number, number] { return [(x - this.cx) * this.k + this.w / 2, (y - this.cy) * this.k + this.h / 2]; }

  /** One redraw on the next frame, however many calls come in between. */
  draw() {
    if (this.drawQueued) return;
    this.drawQueued = true;
    requestAnimationFrame(() => { this.drawQueued = false; this.render(); });
  }

  private loop = () => {
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => {
      const now = performance.now();
      if (this.anim) {
        const t = Math.min(1, (now - this.anim.t0) / this.anim.dur);
        const e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const [fx, fy, fk] = this.anim.from, [tx, ty, tk] = this.anim.to;
        this.k = Math.exp(Math.log(fk) + (Math.log(tk) - Math.log(fk)) * e);
        this.cx = fx + (tx - fx) * e; this.cy = fy + (ty - fy) * e;
        this.gesture();
        if (t >= 1) this.anim = null;
        this.onCamera();
      }
      this.pulses = this.pulses.filter((p) => now - p.t0 < 650);
      this.render();
      if (this.anim || this.pulses.length) this.loop();
    });
  };

  /** Marks the camera as moving; one settle render follows when it stops. */
  private gesture() {
    this.gestureAt = performance.now();
    clearTimeout(this.settleTimer);
    this.settleTimer = window.setTimeout(() => this.draw(), 170);
  }
  private get moving() { return !!this.anim || performance.now() - this.gestureAt < 160; }

  // ---------- input ----------
  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const r = this.canvas.getBoundingClientRect();
    const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016));
    this.anim = null;
    if (this.hover) { this.hover = null; this.onHover(null, 0, 0); }
    this.zoomBy(f, e.clientX - r.left, e.clientY - r.top);
  };
  private onDown = (e: PointerEvent) => {
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.dragMoved = false;
    this.anim = null;
    if (this.pointers.size === 2) { const [a, b] = [...this.pointers.values()]; this.lastPinch = Math.hypot(a.x - b.x, a.y - b.y); }
  };
  private onMove = (e: PointerEvent) => {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) {
      if (e.pointerType !== 'mouse' || !this.layout) return;
      const r = this.canvas.getBoundingClientRect();
      const c = hitTest(this.layout, ...this.toWorld(e.clientX - r.left, e.clientY - r.top));
      this.canvas.style.cursor = c ? 'pointer' : 'grab';
      if (c !== this.hover) { this.hover = c; this.draw(); }
      if (c) { const [sx, sy] = this.toScreen(c.x, c.y); this.onHover(c, sx, sy); } else this.onHover(null, 0, 0);
      return;
    }
    const cur = { x: e.clientX, y: e.clientY };
    if (this.pointers.size === 2) {
      this.pointers.set(e.pointerId, cur);
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const r = this.canvas.getBoundingClientRect();
      if (this.lastPinch) this.zoomBy(d / this.lastPinch, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      this.lastPinch = d;
      this.dragMoved = true;
      return;
    }
    const dx = cur.x - prev.x, dy = cur.y - prev.y;
    if (Math.abs(dx) + Math.abs(dy) > 2) this.dragMoved = true;
    this.pointers.set(e.pointerId, cur);
    if (this.dragMoved) {
      if (this.hover) { this.hover = null; this.onHover(null, 0, 0); }
      this.canvas.style.cursor = 'grabbing';
      this.cx -= dx / this.k; this.cy -= dy / this.k;
      this.gesture();
      this.draw();
      this.onCamera();
    }
  };
  private onUp = (e: PointerEvent) => {
    const wasDrag = this.dragMoved;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.lastPinch = 0;
    this.canvas.style.cursor = 'grab';
    if (!wasDrag && e.type === 'pointerup' && this.layout) {
      const r = this.canvas.getBoundingClientRect();
      const c = hitTest(this.layout, ...this.toWorld(e.clientX - r.left, e.clientY - r.top));
      this.onSelect(c);
    }
  };
  private onLeave = () => { if (this.hover) { this.hover = null; this.onHover(null, 0, 0); this.draw(); } };
  private onDbl = (e: MouseEvent) => {
    if (!this.layout) return;
    const r = this.canvas.getBoundingClientRect();
    const c = hitTest(this.layout, ...this.toWorld(e.clientX - r.left, e.clientY - r.top));
    if (c) this.onToggle(c);
  };

  // ---------- drawing ----------
  private textOf(c: Cell) { return this.state.trad && c.item.t ? c.item.t : c.item.h; }
  private isKnown(c: Cell) { return !!this.state.known[c.item.kind + ':' + c.item.h]; }
  /** Tile radius on screen (circle radius on hex maps, half side on block maps). */
  private tileR(px: number) { return px * (this.layout!.shape === 'hex' ? 0.84 : 0.94); }

  render() {
    const { ctx, layout, colors: C } = this;
    if (!ctx) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    const islands = layout?.view === 'islands';
    ctx.fillStyle = islands ? C.sea : C.paper;
    ctx.fillRect(0, 0, this.w, this.h);
    if (!layout) return;
    const st = this.state;
    const px = layout.size * this.k;
    const r = this.tileR(px);
    const hex = layout.shape === 'hex';
    const [x0, y0] = this.toWorld(-px * 3, -px * 3);
    const [x1, y1] = this.toWorld(this.w + px * 3, this.h + px * 3);
    const visible: Cell[] = [];
    for (const c of layout.cells) if (c.x >= x0 && c.x <= x1 && c.y >= y0 && c.y <= y1) visible.push(c);

    if (islands) this.drawShore(layout);

    // tiles, batched by colour: one path and one fill per bucket
    const buckets = new Map<string, Cell[]>();
    for (const c of visible) {
      const isK = this.isKnown(c);
      const dim = st.levelFilter && c.level !== st.levelFilter ? 1 : 0;
      const key = `${c.level}|${isK ? (st.hideKnown ? 'h' : 'k') : 'u' + (c.cls % 2)}|${dim}`;
      let arr = buckets.get(key);
      if (!arr) buckets.set(key, (arr = []));
      arr.push(c);
    }
    const tiny = r < 2.2;
    const corner = Math.min(r * 0.32, 8);
    for (const [key, cells] of buckets) {
      const [lv, kind, dim] = key.split('|');
      const base = dim === '1' ? 0.2 : 1;
      ctx.fillStyle = ctx.strokeStyle = C['l' + lv];
      ctx.globalAlpha = kind === 'k' ? base : kind === 'h' ? base * 0.4 : base * ((C.dark ? 0.26 : 0.17) + (kind === 'u1' ? 0.06 : 0));
      if (tiny) {
        for (const c of cells) { const [sx, sy] = this.toScreen(c.x, c.y); ctx.fillRect(sx - r, sy - r, r * 2, r * 2); }
        continue;
      }
      ctx.beginPath();
      for (const c of cells) {
        const [sx, sy] = this.toScreen(c.x, c.y);
        if (hex) { ctx.moveTo(sx + r, sy); ctx.arc(sx, sy, r, 0, Math.PI * 2); } else this.rr(sx - r, sy - r, r * 2, r * 2, corner);
      }
      if (kind === 'h') { ctx.lineWidth = 1; ctx.stroke(); } else ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (px >= TEXT_PX) this.drawText(visible, r);

    // search matches
    if (st.matches) {
      ctx.strokeStyle = C.red; ctx.lineWidth = 2;
      ctx.beginPath();
      for (const c of st.matches) {
        const [sx, sy] = this.toScreen(c.x, c.y);
        const rr = Math.max(4, r + 2.5);
        if (hex) { ctx.moveTo(sx + rr, sy); ctx.arc(sx, sy, rr, 0, Math.PI * 2); } else this.rr(sx - rr, sy - rr, rr * 2, rr * 2, corner + 2);
      }
      ctx.stroke();
    }

    // pulses (just marked as known)
    const now = performance.now();
    for (const p of this.pulses) {
      const t = Math.min(1, (now - p.t0) / 650);
      const [sx, sy] = this.toScreen(p.c.x, p.c.y);
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = C['l' + p.c.level]; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(6, r) * (1 + t * 1.6), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // hover: the tile lifts with a soft shadow and a level-coloured ring
    const hv = this.hover;
    if (hv && hv !== st.selected) {
      const [sx, sy] = this.toScreen(hv.x, hv.y);
      const hr = Math.max(7, r * 1.22);
      const lc = C['l' + hv.level];
      const isK = this.isKnown(hv);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.22)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 3;
      ctx.beginPath();
      if (hex) ctx.arc(sx, sy, hr, 0, Math.PI * 2); else this.rr(sx - hr, sy - hr, hr * 2, hr * 2, corner * 1.2);
      ctx.fillStyle = isK ? lc : C.card; ctx.fill();
      ctx.restore();
      ctx.lineWidth = 2; ctx.strokeStyle = lc; ctx.stroke();
      if (hr >= 9) {
        const text = this.textOf(hv);
        const fs = STEPS[nearestStep(this.fontFor(hr, [...text].length))];
        ctx.font = `${fs}px ${HAN_FONT}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = isK ? '#fff' : C.ink;
        ctx.fillText(text, sx, sy + fs * 0.05);
      }
    }

    // selection
    if (st.selected) {
      const [sx, sy] = this.toScreen(st.selected.x, st.selected.y);
      const sr = Math.max(6, r + 3.5);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5;
      ctx.beginPath();
      if (hex) ctx.arc(sx, sy, sr, 0, Math.PI * 2); else this.rr(sx - sr, sy - sr, sr * 2, sr * 2, corner + 3);
      ctx.stroke();
    }

    this.drawLabels(layout, px);
  }

  /** Sandy shore and land under the islands: one small bitmap, built once per layout. */
  private drawShore(l: Layout) {
    const C = this.colors;
    const key = C.sand + C.card;
    if (!this.shore || this.shore.layout !== l || this.shore.key !== key) {
      const b = l.bounds, s = l.size;
      const ww = b.x1 - b.x0, wh = b.y1 - b.y0;
      const scale = Math.min(SHORE_TEX / ww, SHORE_TEX / wh);
      const cv = document.createElement('canvas');
      cv.width = Math.ceil(ww * scale); cv.height = Math.ceil(wh * scale);
      const g = cv.getContext('2d')!;
      g.setTransform(scale, 0, 0, scale, -b.x0 * scale, -b.y0 * scale);
      // each circle is its own small fill: one giant overlapping path is very slow
      g.fillStyle = C.sand;
      for (const c of l.cells) { g.beginPath(); g.arc(c.x, c.y, s * 1.75, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = C.card;
      for (const c of l.cells) { g.beginPath(); g.arc(c.x, c.y, s * 1.04, 0, Math.PI * 2); g.fill(); }
      this.shore = { layout: l, key, canvas: cv, scale };
    }
    const sh = this.shore, b = l.bounds;
    const [sx, sy] = this.toScreen(b.x0, b.y0);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.drawImage(sh.canvas, sx, sy, (sh.canvas.width / sh.scale) * this.k, (sh.canvas.height / sh.scale) * this.k);
  }

  /** Ideal hanzi font size for a tile of radius r and n characters. */
  private fontFor(r: number, n: number) { return n <= 1 ? r * 1.08 : Math.min(r * 0.86, (r * 1.72) / n); }

  private drawText(visible: Cell[], r: number) {
    const { ctx, state: st, colors: C } = this;
    const showPy = st.showPinyin && r >= 18;
    const moving = this.moving;
    const groups = new Map<number, Cell[]>();
    for (const c of visible) {
      if (st.hideKnown && this.isKnown(c)) continue;
      const n = Math.min(4, [...this.textOf(c)].length);
      let g = groups.get(n);
      if (!g) groups.set(n, (g = []));
      g.push(c);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const wantWarm: [number, Cell[]][] = [];
    const drawn: Cell[] = [];
    let shown = true; // single-character tiles lead: if they wait for warm-up, all text waits
    for (const n of [...groups.keys()].sort()) {
      const cells = groups.get(n)!;
      let ideal = this.fontFor(r, n);
      if (showPy) ideal *= 0.8;
      const want = nearestStep(ideal);
      let step = this.textStep[n];
      if (step !== want && !moving) {
        if (this.isWarm(STEPS[want], cells)) step = want;
        else wantWarm.push([STEPS[want], cells]);
      }
      // first time at this zoom (wait for the warm-up), or too far off mid-gesture: no text for now
      if (step === undefined || STEPS[step] > ideal * 1.6 || STEPS[step] < ideal * 0.6) { if (n === 1) shown = false; continue; }
      if (!shown) continue;
      const fs = STEPS[step];
      this.textStep[n] = step;
      for (const c of cells) drawn.push(c);
      ctx.font = `${fs}px ${HAN_FONT}`;
      const set = this.warmSet(fs);
      let alpha = -1, fill = '';
      const dy = showPy ? -r * 0.2 : fs * 0.05;
      for (const c of cells) {
        const a = st.levelFilter && c.level !== st.levelFilter ? 0.2 : 1;
        if (a !== alpha) ctx.globalAlpha = alpha = a;
        const text = this.textOf(c);
        const [sx, sy] = this.toScreen(c.x, c.y);
        const isK = this.isKnown(c);
        if (st.toneTiles && !isK) { this.toneText(text, c.item.p, sx, sy + dy); fill = ''; }
        else { const f = isK ? '#fff' : C.ink; if (f !== fill) ctx.fillStyle = fill = f; ctx.fillText(text, sx, sy + dy); }
        for (const ch of text) set.add(ch);
      }
    }
    if (showPy) {
      const fs = STEPS[nearestStep(r * 0.34)];
      ctx.font = `${fs}px ${UI_FONT}`;
      for (const c of drawn) { // pinyin only under tiles whose hanzi are drawn
        const isK = this.isKnown(c);
        ctx.globalAlpha = st.levelFilter && c.level !== st.levelFilter ? 0.2 : 1;
        const [sx, sy] = this.toScreen(c.x, c.y);
        ctx.fillStyle = isK ? 'rgba(255,255,255,.88)' : C.ink3;
        ctx.fillText(c.item.p, sx, sy + r * 0.56, r * 1.7);
      }
    }
    ctx.globalAlpha = 1;
    if (!moving) {
      if (wantWarm.length) this.idleQueue = []; // stale: the zoom moved on
      for (const [fs, cells] of wantWarm) this.queueWarm(fs, cells, true);
      // also the neighbouring sizes, so the next zoom step is ready too
      for (const [n, cells] of groups) {
        const s = this.textStep[n];
        if (s === undefined) continue;
        if (s + 1 < STEPS.length) this.queueWarm(STEPS[s + 1], cells, false);
        if (s > 0) this.queueWarm(STEPS[s - 1], cells, false);
      }
    }
  }

  private warmSet(fs: number) {
    let set = this.warm.get(fs);
    if (!set) this.warm.set(fs, (set = new Set()));
    return set;
  }

  private isWarm(fs: number, cells: Cell[]) {
    const set = this.warm.get(fs);
    if (!set) return false;
    for (const c of cells) for (const ch of this.textOf(c)) if (!set.has(ch)) return false;
    return true;
  }

  /** Rasterise missing characters at a size on a hidden 4x4 canvas, ~5 ms a frame. */
  private queueWarm(fs: number, cells: Cell[], now: boolean) {
    const set = this.warmSet(fs);
    const seen = new Set<string>();
    for (const c of cells) for (const ch of this.textOf(c)) if (!set.has(ch) && !seen.has(ch)) { seen.add(ch); (now ? this.warmQueue : this.idleQueue).push([fs, ch]); }
    if (!seen.size || this.warmRunning) return;
    this.warmRunning = true;
    const g = this.warmCtx;
    let font = '';
    let gained = false;
    const tick = () => {
      if (!this.moving) {
        const t0 = performance.now();
        while ((this.warmQueue.length || this.idleQueue.length) && performance.now() - t0 < 5) {
          const [size, ch] = (this.warmQueue.length ? this.warmQueue : this.idleQueue).shift()!;
          if (!this.warmQueue.length && gained) { gained = false; this.draw(); } // sizes on screen are ready: show them now
          const s = this.warmSet(size);
          if (s.has(ch)) continue;
          const f = `${size}px ${HAN_FONT}`;
          if (f !== font) g.font = font = f;
          g.fillText(ch, 0, 2);
          s.add(ch);
          gained = true;
        }
      }
      if (this.warmQueue.length || this.idleQueue.length) { requestAnimationFrame(tick); return; }
      this.warmRunning = false;
      if (gained) this.draw();
    };
    requestAnimationFrame(tick);
  }

  private drawLabels(layout: Layout, px: number) {
    const { ctx, colors: C, k } = this;
    const s = layout.size;
    const hex = layout.shape === 'hex';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const lb of layout.labels) {
      if (k < lb.minK || k > lb.maxK) continue;
      // class names only while tiles are small; once hanzi show they would cover them
      if (lb.kind === 'class' && px >= TEXT_PX * 1.6) continue;
      const [sx, sy] = this.toScreen(lb.x, lb.y);
      if (sx < -200 || sx > this.w + 200 || sy < -100 || sy > this.h + 100) continue;
      const lc = C['l' + lb.level];
      if (lb.kind === 'level') {
        const big = hex ? Math.min(34, Math.max(16, 24 * Math.sqrt(k / this.fitK()))) : Math.min(30, Math.max(14, s * k * 1.6));
        ctx.textAlign = hex ? 'center' : 'left';
        ctx.font = `800 ${Math.round(big)}px ${UI_FONT}`;
        ctx.strokeStyle = C.paper; ctx.lineWidth = 5;
        ctx.strokeText(lb.text, sx, sy); ctx.fillStyle = lc; ctx.fillText(lb.text, sx, sy);
        const zh = LEVEL_ZH[lb.level] || '';
        if (hex) {
          ctx.font = `${Math.round(big * 0.6)}px ${HAN_FONT}`;
          ctx.strokeText(zh, sx, sy + big * 0.95); ctx.fillStyle = C.ink; ctx.fillText(zh, sx, sy + big * 0.95);
        } else {
          const zx = sx + ctx.measureText(lb.text).width + big * 0.6;
          ctx.font = `${Math.round(big * 0.7)}px ${HAN_FONT}`;
          ctx.strokeText(zh, zx, sy); ctx.fillStyle = C.ink; ctx.fillText(zh, zx, sy);
        }
      } else {
        ctx.textAlign = hex ? 'center' : 'left';
        ctx.font = `600 13px ${UI_FONT}`;
        ctx.strokeStyle = C.paper; ctx.lineWidth = 4;
        ctx.strokeText(lb.text, sx, sy); ctx.fillStyle = C.ink; ctx.fillText(lb.text, sx, sy);
      }
    }
  }

  private toneText(text: string, p: string, x: number, y: number) {
    const ctx = this.ctx;
    const chars = [...text];
    const syl = p.split(/[\s·'-]+/).flatMap((t) => splitPinyinRun(t)).filter(Boolean);
    if (syl.length !== chars.length) { ctx.fillStyle = this.colors.ink; ctx.fillText(text, x, y); return; }
    const w = ctx.measureText(text).width;
    let cx = x - w / 2;
    ctx.textAlign = 'left';
    chars.forEach((ch, i) => {
      ctx.fillStyle = this.colors['t' + toneClass(unmark(syl[i])[1]).slice(4)];
      ctx.fillText(ch, cx, y);
      cx += ctx.measureText(ch).width;
    });
    ctx.textAlign = 'center';
  }

  private rr(x: number, y: number, w: number, h: number, r: number) {
    const ctx = this.ctx;
    if (r <= 0.6) { ctx.rect(x, y, w, h); return; }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
