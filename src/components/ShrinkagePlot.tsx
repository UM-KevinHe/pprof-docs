'use client';
import { useMemo, useState } from 'react';
import { fixed, path, sigmoid } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

/** Forty simulated facilities, smallest first: patients, readmissions, and the true rates a simulation knows. */
const PATIENTS = [5, 6, 7, 7, 8, 9, 10, 11, 11, 12, 14, 15, 16, 18, 18, 23, 23, 24, 27, 31, 31, 40, 44, 45, 48, 49, 52, 53, 77, 93, 93, 93, 116, 162, 183, 224, 226, 229, 263, 294];
const READMITTED = [1, 1, 2, 3, 1, 3, 1, 2, 1, 1, 2, 3, 5, 7, 1, 4, 4, 3, 1, 9, 6, 6, 6, 8, 11, 7, 6, 15, 11, 30, 34, 17, 20, 31, 23, 30, 76, 24, 77, 57];
const TRUE_RATE = [0.1104, 0.1916, 0.2979, 0.2177, 0.1777, 0.2159, 0.2041, 0.1554, 0.2168, 0.202, 0.1639, 0.297, 0.2467, 0.2533, 0.1477, 0.2622, 0.1445, 0.1633, 0.1715, 0.2072, 0.1632, 0.1483, 0.2472, 0.1717, 0.2145, 0.1874, 0.165, 0.226, 0.1477, 0.2251, 0.4399, 0.1764, 0.1768, 0.1994, 0.1309, 0.1573, 0.3384, 0.1521, 0.2921, 0.18];
/** The maximum-likelihood fit (Laplace): lme4's glmer, which R pprof's fit_logistic_re wraps; pprof_py agrees to four decimals. */
const MU = -1.452566, SIGMA_HAT = 0.414612;
const S_MIN = 0.02, S_MAX = 3, RATE_MAX = 0.5, MIDDLE = sigmoid(MU);
const toSigma = (v: number) => S_MIN * Math.pow(S_MAX / S_MIN, v / 1000);
const toSlider = (s: number) => Math.round((1000 * Math.log(s / S_MIN)) / Math.log(S_MAX / S_MIN));
const OWN = PATIENTS.map((n, i) => READMITTED[i] / n);

/** A facility's random-effects log-odds: the mode of its likelihood times the N(μ, σ²) density, by bisection. */
function mode(n: number, y: number, sigma: number): number {
  let lo = -40, hi = 40;
  for (let k = 0; k < 100; k++) {
    const g = (lo + hi) / 2;
    if (y - n * sigmoid(g) - (g - MU) / (sigma * sigma) > 0) lo = g; else hi = g;
  }
  return (lo + hi) / 2;
}
const rates = (sigma: number) => PATIENTS.map((n, i) => sigmoid(mode(n, READMITTED[i], sigma)));
const rmse = (est: number[]) => Math.sqrt(est.reduce((a, v, i) => a + (v - TRUE_RATE[i]) ** 2, 0) / est.length);
/** The share of its own difference from the middle that a facility of n patients keeps: σ²V / (1 + σ²V). */
const kept = (n: number, sigma: number) => { const v = sigma * sigma * n * MIDDLE * (1 - MIDDLE); return v / (1 + v); };
const ERR_OWN = rmse(OWN), ERR_MIDDLE = rmse(PATIENTS.map(() => MIDDLE));
const CURVE = Array.from({ length: 81 }, (_, k) => { const s = toSigma((1000 * k) / 80); return [s, rmse(rates(s))] as [number, number]; });

/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Each facility's own rate against its random-effects rate, and how far both are from the truth, as σ changes. */
export function ShrinkagePlot() {
  const [v, setV] = useState(toSlider(SIGMA_HAT));
  const sigma = toSigma(v);
  const re = useMemo(() => rates(sigma), [sigma]);
  const errRe = rmse(re);
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 520;

  // the two rows
  const H = narrow ? 216 : 206, M = { l: 14, r: 14, t: 22, b: 36 };
  const X = (r: number) => r2(M.l + (Math.min(r, RATE_MAX) / RATE_MAX) * (W - M.l - M.r));
  const yTop = M.t + 16, yBottom = H - M.b - 8;
  const radius = (n: number) => 1.6 + Math.sqrt(n) / 3.4;
  const order = PATIENTS.map((_, i) => i).sort((a, b) => PATIENTS[b] - PATIENTS[a]);

  // the error curve
  const H2 = 132, N2 = { l: 30, r: 14, t: 14, b: 34 };
  const top = Math.ceil(100 * Math.max(ERR_OWN, ...CURVE.map((c) => c[1])) + 0.5);
  const X2 = (s: number) => r2(N2.l + (Math.log(s / S_MIN) / Math.log(S_MAX / S_MIN)) * (W - N2.l - N2.r));
  const Y2 = (e: number) => r2(N2.t + (1 - (100 * e) / top) * (H2 - N2.t - N2.b));
  const sTicks = [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2].filter((t) => !narrow || [0.02, 0.1, 0.5, 2].includes(t));
  const pts = (e: number) => fixed(100 * e, 1);

  return (
    <div className="sh">
      <div className="sh-controls">
        <div className="slider"><label htmlFor="sh-sigma">σ, how much facilities differ</label><input id="sh-sigma" type="range" min="0" max="1000" step="1" value={v} aria-valuetext={`sigma ${fixed(sigma, 2)}`} onChange={(ev) => setV(+ev.target.value)} /><output>{fixed(sigma, 2)}</output></div>
        <button type="button" className="btn secondary sh-reset" onClick={() => setV(toSlider(SIGMA_HAT))} disabled={Math.abs(sigma - SIGMA_HAT) < 0.005}>Back to the fitted value</button>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Forty facilities' own rates and their random-effects rates at sigma ${fixed(sigma, 2)}`}>
          <text x={M.l} y={yTop - 12} className="sh-row">Each facility on its own</text>
          <text x={M.l} y={yBottom + 18} className="sh-row">Borrowing strength: random effects</text>
          <line x1={M.l} x2={W - M.r} y1={yTop} y2={yTop} className="sh-rule" />
          <line x1={M.l} x2={W - M.r} y1={yBottom} y2={yBottom} className="sh-rule" />
          <line x1={X(MIDDLE)} x2={X(MIDDLE)} y1={yTop - 6} y2={yBottom + 6} className="ref" />
          <text x={X(MIDDLE) + 5} y={(yTop + yBottom) / 2 + 4} className="sh-note">middle {Math.round(100 * MIDDLE)}%</text>
          {order.map((i) => <line key={`l${i}`} x1={X(OWN[i])} x2={X(re[i])} y1={yTop} y2={yBottom} className="sh-link" />)}
          {order.map((i) => <circle key={`a${i}`} cx={X(OWN[i])} cy={yTop} r={radius(PATIENTS[i])} className="sh-dot" />)}
          {order.map((i) => <circle key={`b${i}`} cx={X(re[i])} cy={yBottom} r={radius(PATIENTS[i])} className="sh-dot" />)}
          {[0, 0.1, 0.2, 0.3, 0.4, 0.5].map((t) => <text key={t} x={X(t)} y={H - 6} textAnchor="middle">{Math.round(100 * t)}%</text>)}
        </svg>
        <svg className="chart" viewBox={`0 0 ${W} ${H2}`} style={{ height: H2 }} role="img"
          aria-label={`Error against the true rates: ${pts(errRe)} points with random effects, ${pts(ERR_OWN)} on their own`}>
          {[0, top / 2, top].map((t) => <g key={t}><line x1={N2.l} x2={W - N2.r} y1={Y2(t / 100)} y2={Y2(t / 100)} className="grid" /><text x={N2.l - 7} y={Y2(t / 100) + 4} textAnchor="end">{fixed(t, t % 1 ? 1 : 0)}</text></g>)}
          <line x1={N2.l} x2={W - N2.r} y1={Y2(ERR_OWN)} y2={Y2(ERR_OWN)} className="sh-own" />
          <text x={W - N2.r} y={Y2(ERR_OWN) - 5} textAnchor="end" className="sh-note">each on its own</text>
          <line x1={N2.l} x2={W - N2.r} y1={Y2(ERR_MIDDLE)} y2={Y2(ERR_MIDDLE)} className="sh-mid" />
          <text x={N2.l + 4} y={Y2(ERR_MIDDLE) + 13} className="sh-note">all at the middle</text>
          <path d={path(CURVE.map(([s, e]) => [X2(s), Y2(e)] as [number, number]))} className="sh-curve" />
          <line x1={X2(SIGMA_HAT)} x2={X2(SIGMA_HAT)} y1={H2 - N2.b} y2={H2 - N2.b + 5} className="sh-tick" />
          <line x1={X2(sigma)} x2={X2(sigma)} y1={N2.t} y2={H2 - N2.b} className="sh-cursor" />
          <circle cx={X2(sigma)} cy={Y2(errRe)} r={4.5} className="sh-knob" />
          {sTicks.map((t) => <text key={t} x={X2(t)} y={H2 - N2.b + 18} textAnchor="middle">{t}</text>)}
          <text x={N2.l + (W - N2.l - N2.r) / 2} y={H2 - 3} textAnchor="middle" className="axis-title">σ, log scale; the error is in percentage points</text>
        </svg>
      </div>
      <div className="sh-readouts">
        <div className="readout"><span className="v">{pts(ERR_OWN)}</span><span className="k">Error, each on its own</span></div>
        <div className="readout"><span className="v">{pts(errRe)}</span><span className="k">Error, random effects</span></div>
        <div className="readout"><span className="v">{fixed(SIGMA_HAT, 2)}</span><span className="k">Fitted σ</span></div>
      </div>
      <p className="fig-say sh-say" aria-live="polite">
        At σ = {fixed(sigma, 2)}, a facility of {PATIENTS[0]} patients keeps {Math.round(100 * kept(PATIENTS[0], sigma))}% of its own difference from the middle,
        and one of {PATIENTS[PATIENTS.length - 1]} keeps {Math.round(100 * kept(PATIENTS[PATIENTS.length - 1], sigma))}%. Against the true rates,
        random effects are off by {pts(errRe)} percentage points (root mean square) and each facility on its own by {pts(ERR_OWN)}.
      </p>
    </div>
  );
}
