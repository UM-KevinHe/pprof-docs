'use client';
import { useMemo, useState } from 'react';
import { gauss, rng } from '@/lib/draw';
import { path } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

const P = 0.2, BINS = 30;
const toN = (v: number) => Math.round(5 * Math.pow(80, v / 1000));
/** The ratio O/E for 600 simulated facilities of n patients with no true difference, sorted. */
function simulate(n: number): number[] {
  const r = rng(99 + n), E = P * n, out: number[] = [];
  for (let k = 0; k < 600; k++) {
    let o = 0;
    if (n <= 120) { for (let j = 0; j < n; j++) if (r() < P) o++; }
    else o = Math.max(0, Math.round(E + Math.sqrt(n * P * (1 - P)) * gauss(r)));
    out.push(o / E);
  }
  return out.sort((a, b) => a - b);
}
function quantile(a: number[], f: number) { const i = (a.length - 1) * f, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); }

/** A typical facility's chance spread at any size, and where that size sits on the funnel. */
export function SizeSpread() {
  const [v, setV] = useState(525);
  const n = toN(v), E = P * n;
  const ratios = useMemo(() => simulate(n), [n]);
  const lo = quantile(ratios, 0.025), hi = quantile(ratios, 0.975);
  const [histBox, w] = useWidth<HTMLDivElement>(400);
  const [funBox, w2] = useWidth<HTMLDivElement>(400);

  const h = 230, m = { l: 14, r: 10, t: 10, b: 38 };
  const X = (x: number) => m.l + (x / 3) * (w - m.l - m.r);
  const counts = new Array<number>(BINS).fill(0);
  ratios.forEach((x) => { counts[Math.min(BINS - 1, Math.floor((x / 3) * BINS))]++; });
  const top = Math.max(...counts), Yc = (c: number) => h - m.b - (c / top) * (h - m.t - m.b);

  const h2 = 230, m2 = { l: 30, r: 12, t: 10, b: 38 };
  const X2 = (e: number) => m2.l + (Math.log(e) / Math.log(80)) * (w2 - m2.l - m2.r);
  const Y2 = (y: number) => m2.t + (1 - Math.min(Math.max(y, 0), 3) / 3) * (h2 - m2.t - m2.b);
  const up: [number, number][] = [], down: [number, number][] = [];
  for (let e = 1; e <= 80.01; e *= 1.05) { const s = 1.96 * Math.sqrt((1 - P) / e); up.push([X2(e), Y2(1 + s)]); down.push([X2(e), Y2(1 - s)]); }
  const xe = X2(Math.max(1, E));

  return (
    <div>
      <div className="toolbar">
        <div className="slider" style={{ flex: 1, maxWidth: 460 }}>
          <label htmlFor="swing-n">Patients</label>
          <input id="swing-n" type="range" min="0" max="1000" step="1" value={v} aria-valuetext={`${n} patients`} onChange={(e) => setV(+e.target.value)} />
          <output>{n}</output>
        </div>
        <span className="spacer" />
        <div className="readouts">
          <div className="readout"><span className="v">{E < 10 ? E.toFixed(1) : Math.round(E)}</span><span className="k">Expected events</span></div>
          <div className="readout"><span className="v">{lo.toFixed(2)} to {hi.toFixed(2)}</span><span className="k">Middle 95% of ratios</span></div>
        </div>
      </div>
      <div className="swing-grid">
        <div ref={histBox}>
          <svg className="chart" viewBox={`0 0 ${w} ${h}`} style={{ height: h }} role="img" aria-label="Distribution of the ratio for a typical facility of the chosen size">
            <rect x={X(lo)} y={m.t} width={Math.max(1, X(hi) - X(lo))} height={h - m.t - m.b} className="corridor" />
            {counts.map((c, k) => c > 0 && (
              <rect key={k} x={X((k * 3) / BINS) + 1} y={Yc(c)} width={Math.max(1, X(((k + 1) * 3) / BINS) - 1 - (X((k * 3) / BINS) + 1))} height={h - m.b - Yc(c)} rx={1.5} style={{ fill: 'var(--steel)' }} />
            ))}
            <line x1={X(1)} x2={X(1)} y1={m.t} y2={h - m.b} className="ref" />
            {[0, 0.5, 1, 1.5, 2, 2.5, 3].map((t) => <text key={t} x={X(t)} y={h - m.b + 18} textAnchor="middle">{String(t)}</text>)}
            <text x={m.l + (w - m.l - m.r) / 2} y={h - 3} textAnchor="middle" className="axis-title">Observed &divide; expected, 600 typical facilities</text>
          </svg>
        </div>
        <div ref={funBox}>
          <svg className="chart" viewBox={`0 0 ${w2} ${h2}`} style={{ height: h2 }} role="img" aria-label="Where this size sits on the funnel">
            {[0, 1, 2, 3].map((t) => <g key={t}><line x1={m2.l} x2={w2 - m2.r} y1={Y2(t)} y2={Y2(t)} className="grid" /><text x={m2.l - 8} y={Y2(t) + 4} textAnchor="end">{String(t)}</text></g>)}
            <path d={path(up) + [...down].reverse().map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join('') + 'Z'} className="corridor" />
            <path d={path(up)} className="limit" />
            <path d={path(down)} className="limit" />
            <line x1={m2.l} x2={w2 - m2.r} y1={Y2(1)} y2={Y2(1)} className="ref" />
            {[1, 2, 5, 10, 20, 50, 80].map((t) => <text key={t} x={X2(t)} y={h2 - m2.b + 18} textAnchor="middle">{String(t)}</text>)}
            <text x={m2.l + (w2 - m2.l - m2.r) / 2} y={h2 - 3} textAnchor="middle" className="axis-title">Expected events</text>
            <line x1={xe} x2={xe} y1={m2.t} y2={h2 - m2.b} style={{ stroke: 'var(--hl)', strokeWidth: 3 }} />
            <line x1={xe} x2={xe} y1={Y2(hi)} y2={Y2(lo)} style={{ stroke: 'var(--ink)', strokeWidth: 2 }} />
            {[hi, lo].map((q, i) => <line key={i} x1={xe - 6} x2={xe + 6} y1={Y2(q)} y2={Y2(q)} style={{ stroke: 'var(--ink)', strokeWidth: 2 }} />)}
          </svg>
        </div>
      </div>
    </div>
  );
}
