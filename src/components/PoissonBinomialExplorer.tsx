'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { gauss, rng, sci } from '@/lib/draw';
import { upperQuantile, upperTail } from '@/lib/normal';

const MEAN_RISK = 0.2;
const NORMALS = (() => { const r = rng(2025); return Array.from({ length: 200 }, () => gauss(r)); })();
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

/** Patient risks with mean 0.2 and a chosen spread on the log-odds scale. */
function risks(n: number, spread: number): number[] {
  const z = NORMALS.slice(0, n);
  let lo = -10, hi = 10;
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    const mean = z.reduce((s, v) => s + sigmoid(mid + spread * v), 0) / n;
    if (mean < MEAN_RISK) lo = mid; else hi = mid;
  }
  return z.map((v) => sigmoid((lo + hi) / 2 + spread * v));
}
/** The exact distribution of a sum of independent Bernoulli(πⱼ), by the recursion pₖ ← pₖ(1 − π) + pₖ₋₁π. */
function pmfOf(p: number[]): number[] {
  const f = new Array(p.length + 1).fill(0); f[0] = 1;
  p.forEach((q, j) => { for (let k = j + 1; k >= 1; k--) f[k] = f[k] * (1 - q) + f[k - 1] * q; f[0] *= 1 - q; });
  return f;
}
const fmt = (x: number) => (x >= 0.001 ? x.toPrecision(3) : sci(x));

function useWidth<T extends Element>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(300, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/** A facility's exact null distribution next to the normal approximation, with both tails at the observed count. */
export function PoissonBinomialExplorer() {
  const [n, setN] = useState(30);
  const [spread, setSpread] = useState(0.9);
  const [obs, setObs] = useState(11);
  const [box, W] = useWidth<HTMLDivElement>();
  const p = useMemo(() => risks(n, spread), [n, spread]);
  const f = useMemo(() => pmfOf(p), [p]);
  const o = Math.min(obs, n);
  const mu = p.reduce((s, v) => s + v, 0);
  const sd = Math.sqrt(p.reduce((s, v) => s + v * (1 - v), 0));
  const above = f.slice(o + 1).reduce((s, v) => s + v, 0), below = f.slice(0, o).reduce((s, v) => s + v, 0);
  const upper = above + 0.5 * f[o], lower = below + 0.5 * f[o];
  const up = upper <= lower;
  const exact = up ? upper : lower;
  const zExact = up ? upperQuantile(Math.max(upper, 1e-300)) : -upperQuantile(Math.max(lower, 1e-300));
  const zNormal = (o - mu) / sd;
  const approx = up ? upperTail(zNormal) : upperTail(-zNormal);
  const flag = zExact > 1.959964 ? 'Above the reference' : zExact < -1.959964 ? 'Below the reference' : 'Not different from the reference';
  const flagNormal = Math.abs(zNormal) > 1.959964;
  const ratio = approx / exact;

  const lo = Math.max(0, Math.min(o - 2, Math.floor(mu - 4.5 * sd) - 1)), hi = Math.min(n, Math.max(o + 2, Math.ceil(mu + 4.5 * sd) + 1));
  const H = W < 520 ? 230 : 270, M = { l: 44, r: 12, t: 14, b: 38 };
  const span = hi - lo + 1, bw = (W - M.l - M.r) / span;
  const ymax = Math.max(...f.slice(lo, hi + 1)) * 1.12;
  const X = (k: number) => r2(M.l + (k - lo + 0.5) * bw), Y = (v: number) => r2(M.t + (1 - v / ymax) * (H - M.t - M.b));
  let curve = '';
  for (let x = lo - 0.5; x <= hi + 0.5; x += 0.1) {
    const v = Math.exp(-0.5 * ((x - mu) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI));
    curve += `${curve ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(Math.min(v, ymax)).toFixed(1)}`;
  }
  const every = Math.max(1, Math.ceil(span / Math.max(4, Math.floor((W - M.l - M.r) / 30))));
  const ticks = Array.from({ length: span }, (_, i) => lo + i).filter((k) => k % every === 0);

  return (
    <div className="pbx">
      <div className="pbx-controls">
        <div className="slider"><label htmlFor="pb-n">Patients</label><input id="pb-n" type="range" min="5" max="200" step="1" value={n} onChange={(e) => { const v = +e.target.value; setN(v); setObs(Math.min(o, v)); }} /><output>{n}</output></div>
        <div className="slider"><label htmlFor="pb-s">Risk spread</label><input id="pb-s" type="range" min="0" max="2" step="0.05" value={spread} onChange={(e) => setSpread(+e.target.value)} /><output>{spread === 0 ? 'none' : spread.toFixed(2)}</output></div>
        <div className="slider"><label htmlFor="pb-o">Observed</label><input id="pb-o" type="range" min="0" max={n} step="1" value={o} onChange={(e) => setObs(+e.target.value)} /><output>{o}</output></div>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Exact distribution of the count with ${n} patients; observed ${o}; exact tail ${fmt(exact)}, normal approximation ${fmt(approx)}`}>
          {[0, 0.5, 1].map((t) => <line key={t} x1={M.l} x2={W - M.r} y1={Y(t * ymax / 1.12)} y2={Y(t * ymax / 1.12)} className="grid" />)}
          {f.slice(lo, hi + 1).map((v, i) => {
            const k = lo + i, inTail = up ? k > o : k < o;
            const cls = k === o ? 'obs' : inTail ? (up ? 'tail-up' : 'tail-down') : 'body';
            return <rect key={k} x={X(k) - bw * 0.36} width={Math.max(1, bw * 0.72)} y={Y(v)} height={Math.max(0, Y(0) - Y(v))} rx={1.5} className={`pbar ${cls}`} onClick={() => setObs(k)} />;
          })}
          <path d={curve} className="ncurve" />
          <line x1={X(o)} x2={X(o)} y1={M.t - 4} y2={Y(0)} className="omark" />
          <text x={Math.min(W - M.r - 4, X(o) + 6)} y={M.t + 8} className="olabel" textAnchor={X(o) > W - 90 ? 'end' : 'start'}>Observed {o}</text>
          {ticks.map((k) => <text key={k} x={X(k)} y={H - M.b + 18} textAnchor="middle">{k}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">Events at the reference</text>
        </svg>
      </div>
      <div className="pbx-readouts">
        <div className="readout"><span className="v">{mu.toFixed(1)}</span><span className="k">Expected events</span></div>
        <div className="readout"><span className="v">{fmt(exact)}</span><span className="k">Exact {up ? 'upper' : 'lower'} tail, mid-p</span></div>
        <div className="readout"><span className="v">{fmt(approx)}</span><span className="k">Normal approximation</span></div>
        <div className={`readout ${zExact > 1.959964 ? 'above' : zExact < -1.959964 ? 'below' : ''}`}><span className="v">{zExact > 0 ? '+' : ''}{zExact.toFixed(2)}</span><span className="k">z, exact</span></div>
      </div>
      <p className="fig-say pbx-say" aria-live="polite">
        {flag} at the 95% level. The normal approximation {ratio >= 1 ? 'overstates' : 'understates'} this tail by a factor of {(ratio >= 1 ? ratio : 1 / ratio).toFixed(Math.max(ratio, 1 / ratio) < 10 ? 2 : 0)}
        {flagNormal !== (Math.abs(zExact) > 1.959964) ? ', enough to decide the flag differently.' : '.'}
      </p>
    </div>
  );
}
