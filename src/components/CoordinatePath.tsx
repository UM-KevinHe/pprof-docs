'use client';
import { useMemo, useState } from 'react';
import { fixed, path } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

const C: [number, number] = [0.9, 0.85]; // the standardized covariates' correlations with the within-provider outcome
const LAMBDA_MAX = Math.max(Math.abs(C[0]), Math.abs(C[1]));
const soft = (z: number, t: number) => Math.sign(z) * Math.max(0, Math.abs(z) - t);

/** Cyclic coordinate descent on ½β'Gβ − c'β + λ‖β‖₁ with G = [[1, ρ], [ρ, 1]]: every point visited, and the sweeps. */
function descend(rho: number, lambda: number, start: [number, number] = [0, 0]) {
  let b: [number, number] = [...start];
  const pts: [number, number][] = [[...b]];
  let sweeps = 0;
  for (; sweeps < 500; ) {
    sweeps++;
    const b0 = soft(C[0] - rho * b[1], lambda); const change0 = Math.abs(b0 - b[0]); b = [b0, b[1]]; pts.push([...b]);
    const b1 = soft(C[1] - rho * b[0], lambda); const change1 = Math.abs(b1 - b[1]); b = [b[0], b1]; pts.push([...b]);
    if (Math.max(change0, change1) < 1e-7) break;
  }
  return { b, pts, sweeps };
}

/** Coordinate descent for a lasso with two correlated risk factors, and its path over λ. */
export function CoordinatePath() {
  const [rho, setRho] = useState(0.8);
  const [frac, setFrac] = useState(0.1);
  const [box1, W1] = useWidth<HTMLDivElement>();
  const [box2, W2] = useWidth<HTMLDivElement>();
  const lambda = frac * LAMBDA_MAX;
  const run = useMemo(() => descend(rho, lambda), [rho, lambda]);
  const ols: [number, number] = [(C[0] - rho * C[1]) / (1 - rho * rho), (C[1] - rho * C[0]) / (1 - rho * rho)];
  const trail = useMemo(() => {
    let warm: [number, number] = [0, 0];
    return Array.from({ length: 201 }, (_, i) => { const f = 1 - i / 200, r = descend(rho, f * LAMBDA_MAX, warm); warm = r.b; return { f, b: r.b }; });
  }, [rho]);

  // panel 1: the coefficient plane
  const lo = Math.min(-0.2, ols[0] - 0.15, ols[1] - 0.15), hi = Math.max(1.1, ols[0] + 0.15, ols[1] + 0.15);
  const S = Math.max(220, Math.min(W1, 420)), M = { l: 34, r: 10, t: 12, b: 36 };
  const PX = (v: number) => M.l + ((v - lo) / (hi - lo)) * (S - M.l - M.r);
  const PY = (v: number) => M.t + ((hi - v) / (hi - lo)) * (S - M.t - M.b);
  const ellipses = [0.01, 0.04, 0.1, 0.2, 0.35].map((level) => path(Array.from({ length: 97 }, (_, k) => {
    const t = (2 * Math.PI * k) / 96, a = Math.sqrt((2 * level) / (1 + rho)), d = Math.sqrt((2 * level) / (1 - rho));
    const u = a * Math.cos(t), v = d * Math.sin(t);
    return [PX(ols[0] + (u + v) / Math.SQRT2), PY(ols[1] + (u - v) / Math.SQRT2)] as [number, number];
  })));
  const ticks = [0, 0.5, 1].filter((v) => v >= lo && v <= hi);

  // panel 2: the path over λ
  const H2 = S, N = { l: 34, r: 12, t: 12, b: 36 };
  const yLo = Math.min(-0.2, ...trail.map((p) => Math.min(p.b[0], p.b[1]))) - 0.05, yHi = Math.max(...trail.map((p) => Math.max(p.b[0], p.b[1]))) + 0.08;
  const QX = (f: number) => N.l + (1 - f) * (W2 - N.l - N.r);
  const QY = (v: number) => N.t + ((yHi - v) / (yHi - yLo)) * (H2 - N.t - N.b);
  const curve = (k: 0 | 1) => path(trail.map((p) => [QX(p.f), QY(p.b[k])] as [number, number]));
  const zeros = run.b.filter((v) => v === 0).length;

  return (
    <div className="cdp">
      <div className="cdp-controls">
        <div className="slider"><label htmlFor="cdp-rho">Correlation</label><input id="cdp-rho" type="range" min="-0.9" max="0.95" step="0.05" value={rho} onChange={(ev) => setRho(+ev.target.value)} /><output htmlFor="cdp-rho">{fixed(rho, 2)}</output></div>
        <div className="slider"><label htmlFor="cdp-l">λ / λ<sub>max</sub></label><input id="cdp-l" type="range" min="0.01" max="1" step="0.01" value={frac} onChange={(ev) => setFrac(+ev.target.value)} /><output htmlFor="cdp-l">{fixed(frac, 2)}</output></div>
      </div>
      <div className="cdp-panels">
        <div ref={box1}>
          <svg className="chart" viewBox={`0 0 ${S} ${S}`} style={{ height: S, maxWidth: S }} role="img"
            aria-label={`Coordinate descent reaches beta = (${fixed(run.b[0], 3)}, ${fixed(run.b[1], 3)}) in ${run.sweeps} sweeps`}>
            {ellipses.map((d, k) => <path key={k} d={d} className="cdp-level" />)}
            <line x1={PX(lo)} x2={PX(hi)} y1={PY(0)} y2={PY(0)} className="cdp-axis" />
            <line x1={PX(0)} x2={PX(0)} y1={PY(lo)} y2={PY(hi)} className="cdp-axis" />
            <path d={path(run.pts.map(([a, b]) => [PX(a), PY(b)] as [number, number]))} className="cdp-steps" />
            <circle cx={PX(ols[0])} cy={PY(ols[1])} r={4.5} className="cdp-ols" />
            <circle cx={PX(run.b[0])} cy={PY(run.b[1])} r={5} className="cdp-sol" />
            {ticks.map((v) => <text key={`x${v}`} x={PX(v)} y={S - M.b + 16} textAnchor="middle">{fixed(v, 1)}</text>)}
            {ticks.map((v) => <text key={`y${v}`} x={M.l - 6} y={PY(v) + 4} textAnchor="end">{fixed(v, 1)}</text>)}
            <text x={M.l + (S - M.l - M.r) / 2} y={S - 4} textAnchor="middle" className="axis-title">β₁ (β₂ up the side)</text>
          </svg>
        </div>
        <div ref={box2}>
          <svg className="chart" viewBox={`0 0 ${W2} ${H2}`} style={{ height: H2 }} role="img" aria-label="The lasso path of both coefficients over lambda">
            <line x1={N.l} x2={W2 - N.r} y1={QY(0)} y2={QY(0)} className="cdp-axis" />
            <path d={curve(0)} className="cdp-b1" />
            <path d={curve(1)} className="cdp-b2" />
            <line x1={QX(frac)} x2={QX(frac)} y1={N.t} y2={H2 - N.b} className="cdp-cursor" />
            {[1, 0.5, 0].map((f) => <text key={f} x={QX(f)} y={H2 - N.b + 16} textAnchor="middle">{fixed(f, 1)}</text>)}
            {[0, 0.5, 1].filter((v) => v > yLo && v < yHi).map((v) => <text key={v} x={N.l - 6} y={QY(v) + 4} textAnchor="end">{fixed(v, 1)}</text>)}
            <text x={N.l + (W2 - N.l - N.r) / 2} y={H2 - 4} textAnchor="middle" className="axis-title">λ / λ<tspan baselineShift="sub" fontSize="70%">max</tspan>, falling to the right</text>
          </svg>
        </div>
      </div>
      <div className="cdp-legend"><span><i className="sw steps" />Coordinate steps from zero</span><span><i className="dot sol" />Lasso solution</span><span><i className="dot ols" />Least squares</span><span><i className="sw b1" />β₁</span><span><i className="sw b2" />β₂</span></div>
      <div className="cdp-readouts">
        <div className="readout"><span className="v">{run.sweeps}</span><span className="k">Sweeps from zero</span></div>
        <div className="readout"><span className="v">{fixed(run.b[0], 3)}</span><span className="k">β₁</span></div>
        <div className="readout"><span className="v">{fixed(run.b[1], 3)}</span><span className="k">β₂</span></div>
      </div>
      <p className="fig-say cdp-say" aria-live="polite">
        Each step moves one coefficient to its best value with the other held fixed, soft-thresholded by λ: a coefficient whose partial correlation with the residual is below λ stays at exactly zero.
        At correlation {fixed(rho, 2)} the steps from zero take {run.sweeps} {run.sweeps === 1 ? 'sweep' : 'sweeps'} to settle{zeros ? `, with ${zeros === 2 ? 'both coefficients' : 'one coefficient'} at zero` : ''};
        started from the solution at the previous λ, as the path is computed, a sweep or two is usually enough.
      </p>
    </div>
  );
}
