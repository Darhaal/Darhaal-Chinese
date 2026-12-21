import { useEffect, useMemo, useState } from 'preact/hooks';
import { loadStroke, type StrokeData } from '../lib/data';
import { L } from '../lib/store';
import { Icon } from './kit';

// Stroke data: Make Me a Hanzi (1024 box, y axis up, baseline at 900).
const FLIP = 'scale(1,-1) translate(0,-900)';
let uid = 0;

export function useStrokes(ch: string): StrokeData | null | undefined {
  const [d, setD] = useState<StrokeData | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    setD(undefined);
    if (ch) loadStroke(ch).then((x) => alive && setD(x));
    return () => { alive = false; };
  }, [ch]);
  return d;
}

const polyLen = (m: number[][]) => m.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - m[i - 1][0], p[1] - m[i - 1][1]) : 0), 0);

/** Animated stroke order. */
export function StrokeAnim({ ch, size = 160, speed = 1, grid = true }: { ch: string; size?: number; speed?: number; grid?: boolean }) {
  const d = useStrokes(ch);
  const [run, setRun] = useState(0);
  const id = useMemo(() => 'sa' + uid++, []);
  if (d === undefined) return <div style={`width:${size}px;height:${size}px`} class="stroke-box" />;
  if (!d) return <div style={`width:${size}px;height:${size}px;display:grid;place-items:center;font-size:${size * 0.7}px`} class="stroke-box hz">{ch}</div>;
  let t = 0;
  const parts = d.s.map((path, i) => {
    const len = polyLen(d.m[i]) + 80;
    const dur = Math.max(0.25, len / 900) / speed;
    const delay = t;
    t += dur + 0.12 / speed;
    return { path, m: d.m[i], len, dur, delay };
  });
  return (
    <div class="stroke-box" style={`width:${size}px;height:${size}px;position:relative`}>
      <svg key={run} viewBox="0 0 1024 1024" width={size} height={size}>
        {grid && <GridLines kind="mi" />}
        <g transform={FLIP}>
          <defs>{parts.map((p, i) => <clipPath key={i} id={`${id}c${i}`}><path d={p.path} /></clipPath>)}</defs>
          {parts.map((p, i) => <path key={'b' + i} d={p.path} fill="var(--line-2)" opacity=".55" />)}
          {parts.map((p, i) => (
            <polyline key={'a' + i} points={p.m.map((pt) => pt.join(',')).join(' ')} clip-path={`url(#${id}c${i})`} fill="none" stroke="var(--ink)" stroke-width="140" stroke-linecap="round" stroke-linejoin="round"
              style={`stroke-dasharray:${p.len};stroke-dashoffset:${p.len};animation:stroke-draw ${p.dur}s linear ${p.delay}s forwards`} />
          ))}
        </g>
      </svg>
      <button class="btn sm icon ghost" style="position:absolute;right:2px;bottom:2px" title={L('Повторить', 'Replay')} aria-label={L('Повторить порядок черт', 'Replay stroke order')} onClick={() => setRun(run + 1)}><Icon name="reset" size={14} /></button>
    </div>
  );
}

/** Static character: strokes [0, upto) in ink, stroke upto-1 highlighted, the rest faint or hidden. */
export function StrokeStatic({ d, upto, size, ghost = false, highlightLast = false, color = 'var(--ink)' }: {
  d: StrokeData; upto?: number; size: number; ghost?: boolean; highlightLast?: boolean; color?: string;
}) {
  const n = upto ?? d.s.length;
  return (
    <svg viewBox="0 0 1024 1024" width={size} height={size} style="display:block">
      <g transform={FLIP}>
        {d.s.map((p, i) => {
          if (i < n) return <path key={i} d={p} fill={highlightLast && i === n - 1 ? 'var(--red)' : color} />;
          return ghost ? <path key={i} d={p} fill="var(--line-2)" opacity=".5" /> : null;
        })}
      </g>
    </svg>
  );
}

export type GridKind = 'mi' | 'tian' | 'square' | 'none';
export function GridLines({ kind, color = 'var(--line-2)' }: { kind: GridKind; color?: string }) {
  if (kind === 'none') return null;
  const dash = '28 22';
  return (
    <g stroke={color} stroke-width="6" fill="none">
      <rect x="3" y="3" width="1018" height="1018" stroke-width="10" />
      {(kind === 'tian' || kind === 'mi') && <>
        <line x1="512" y1="0" x2="512" y2="1024" stroke-dasharray={dash} />
        <line x1="0" y1="512" x2="1024" y2="512" stroke-dasharray={dash} />
      </>}
      {kind === 'mi' && <>
        <line x1="0" y1="0" x2="1024" y2="1024" stroke-dasharray={dash} />
        <line x1="1024" y1="0" x2="0" y2="1024" stroke-dasharray={dash} />
      </>}
    </g>
  );
}
